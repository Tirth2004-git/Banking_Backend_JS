const accountModel = require('../models/account.model')
const userModel = require('../models/user.model')
const ledgerModel = require('../models/ledger.model')
const transactionModel = require('../models/transaction.model')
const mongoose = require('mongoose')
const emailService = require('../service/email.service')

// Helper to get or create the System Vault Account
async function getOrCreateVaultAccount(session) {
    const opts = session ? { session } : {}
    
    let systemUserQuery = userModel.findOne({ email: 'system@bank.com' })
    if (session) systemUserQuery = systemUserQuery.session(session)
    let systemUser = await systemUserQuery

    if (!systemUser) {
        systemUser = new userModel({
            name: 'System Vault',
            email: 'system@bank.com',
            password: 'SystemVaultPassword123!' // hashed automatically by pre-save
        })
        await systemUser.save(opts)
    }

    let vaultAccountQuery = accountModel.findOne({ user: systemUser._id })
    if (session) vaultAccountQuery = vaultAccountQuery.session(session)
    let vaultAccount = await vaultAccountQuery

    if (!vaultAccount) {
        vaultAccount = new accountModel({
            user: systemUser._id,
            currency: 'INR',
            status: 'ACTIVE'
        })
        await vaultAccount.save(opts)
        
        // Initialize Vault account with a large supply of funds (e.g. 1 billion INR)
        const initTx = new transactionModel({
            fromAccount: vaultAccount._id,
            toAccount: vaultAccount._id,
            amount: 1000000000,
            status: 'COMPLETED',
            idempotencyKey: 'system-vault-init-key-' + Date.now()
        })
        await initTx.save(opts)
        
        const initLedger = new ledgerModel({
            account: vaultAccount._id,
            amount: 1000000000,
            transaction: initTx._id,
            type: 'CREDIT'
        })
        await initLedger.save(opts)
    }
    return vaultAccount
}

// create a new account
// POST : api/account/
async function createAccountController(req, res) {
    const user = req.user
    const { currency, initialBalance } = req.body

    const isStandalone = mongoose.connection.client?.topology?.description?.type === 'Single'
    let session = null
    if (!isStandalone) {
        try {
            session = await mongoose.startSession()
            session.startTransaction()
        } catch (e) {
            session = null
        }
    }
    
    const opts = session ? { session } : {}

    try {
        const account = await accountModel.create([{
            user: user._id,
            currency: currency || "INR",
            status: "ACTIVE"
        }], opts)

        const createdAccount = account[0]
        let balance = 0

        if (initialBalance && Number(initialBalance) > 0) {
            const amount = Number(initialBalance)
            const vault = await getOrCreateVaultAccount(session)

            const transaction = await transactionModel.create([{
                fromAccount: vault._id,
                toAccount: createdAccount._id,
                amount,
                idempotencyKey: `init-deposit-${createdAccount._id}-${Date.now()}`,
                status: "COMPLETED"
            }], opts)

            await ledgerModel.create([{
                account: vault._id,
                amount,
                transaction: transaction[0]._id,
                type: "DEBIT"
            }], opts)

            await ledgerModel.create([{
                account: createdAccount._id,
                amount,
                transaction: transaction[0]._id,
                type: "CREDIT"
            }], opts)

            balance = amount
        }

        if (session) {
            await session.commitTransaction()
            session.endSession()
        }

        return res.status(201).json({
            success: true,
            message: "account created successfully",
            account: {
                _id: createdAccount._id,
                user: createdAccount.user,
                status: createdAccount.status,
                currency: createdAccount.currency,
                createdAt: createdAccount.createdAt,
                updatedAt: createdAccount.updatedAt,
                balance
            }
        })
    } catch (err) {
        if (session) {
            await session.abortTransaction()
            session.endSession()
        }
        return res.status(500).json({
            success: false,
            message: "internal server error",
            error: err.message
        })
    }
}

// Get user accounts
// GET : api/account/
async function getAccountsController(req, res) {
    try {
        const user = req.user
        const accounts = await accountModel.find({ user: user._id })

        const accountsWithBalance = await Promise.all(
            accounts.map(async (acc) => {
                const balance = await acc.getBalance()
                return {
                    _id: acc._id,
                    user: acc.user,
                    status: acc.status,
                    currency: acc.currency,
                    createdAt: acc.createdAt,
                    updatedAt: acc.updatedAt,
                    balance
                }
            })
        )

        return res.status(200).json({
            success: true,
            accounts: accountsWithBalance
        })
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: "internal server error",
            error: err.message
        })
    }
}

// Deposit money
// POST : api/account/deposit
async function depositController(req, res) {
    const { accountId, amount } = req.body

    if (!accountId || !amount || Number(amount) <= 0) {
        return res.status(400).json({
            success: false,
            message: "accountId and positive amount are required"
        })
    }

    const isStandalone = mongoose.connection.client?.topology?.description?.type === 'Single'
    let session = null
    if (!isStandalone) {
        try {
            session = await mongoose.startSession()
            session.startTransaction()
        } catch (e) {
            session = null
        }
    }

    const opts = session ? { session } : {}

    try {
        let userAccountQuery = accountModel.findOne({ _id: accountId, user: req.user._id })
        if (session) userAccountQuery = userAccountQuery.session(session)
        const userAccount = await userAccountQuery

        if (!userAccount) {
            if (session) {
                await session.abortTransaction()
                session.endSession()
            }
            return res.status(404).json({
                success: false,
                message: "account not found or does not belong to user"
            })
        }

        if (userAccount.status !== "ACTIVE") {
            if (session) {
                await session.abortTransaction()
                session.endSession()
            }
            return res.status(400).json({
                success: false,
                message: "account is not active"
            })
        }

        const vault = await getOrCreateVaultAccount(session)
        const depositAmount = Number(amount)

        const transaction = await transactionModel.create([{
            fromAccount: vault._id,
            toAccount: userAccount._id,
            amount: depositAmount,
            idempotencyKey: `deposit-${accountId}-${Date.now()}`,
            status: "COMPLETED"
        }], opts)

        await ledgerModel.create([{
            account: vault._id,
            amount: depositAmount,
            transaction: transaction[0]._id,
            type: "DEBIT"
        }], opts)

        await ledgerModel.create([{
            account: userAccount._id,
            amount: depositAmount,
            transaction: transaction[0]._id,
            type: "CREDIT"
        }], opts)

        if (session) {
            await session.commitTransaction()
            session.endSession()
        }

        // Get new balance
        const balance = await userAccount.getBalance()

        // Send email notification (do not await so response is fast)
        emailService.sendTransactionEmail(
            req.user.email,
            req.user.name,
            depositAmount,
            "CREDIT",
            "System Vault"
        ).catch(err => console.error("Error sending deposit email:", err))

        return res.status(200).json({
            success: true,
            message: "deposit successful",
            balance
        })
    } catch (err) {
        if (session) {
            await session.abortTransaction()
            session.endSession()
        }
        return res.status(500).json({
            success: false,
            message: "internal server error",
            error: err.message
        })
    }
}

module.exports = {
    createAccountController,
    getAccountsController,
    depositController,
    getOrCreateVaultAccount
}