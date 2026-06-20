const accountModel = require('../models/account.model')
const ledgerModel = require('../models/ledger.model')
const transactionModel = require('../models/transaction.model')
const userModel = require('../models/user.model')
const mongoose = require('mongoose')
const emailService = require('../service/email.service')

/**
 * The 10 steps transaction flow:
 * 1. Validate request
 * 2. Validate idempotency key
 * 3. Check account status
 * 4. Derive sender balance from ledger (and verify ownership)
 * 5. Create transaction (PENDING)
 * 6. Create DEBIT ledger entry
 * 7. Create CREDIT ledger entry
 * 8. Mark transaction COMPLETED
 * 9. Commit MongoDB session
 * 10. Send mail notifications (DEBIT to sender, CREDIT to receiver)
 */

async function createTransaction(req, res) {
    // 1. Validate request 
    const { fromAccount, toAccount, amount, idempotencyKey } = req.body
    
    if (!fromAccount || !toAccount || !amount || !idempotencyKey) {
        return res.status(400).json({
            success: false,
            message: "fromAccount, toAccount, amount and idempotencyKey are required"
        })
    }

    if (Number(amount) <= 0) {
        return res.status(400).json({
            success: false,
            message: "transaction amount must be greater than 0"
        })
    }

    if (fromAccount === toAccount) {
        return res.status(400).json({
            success: false,
            message: "source and destination accounts must be different"
        })
    }

    try {
        const fromUserAccount = await accountModel.findById(fromAccount)
        const toUserAccount = await accountModel.findById(toAccount)
        
        if (!fromUserAccount || !toUserAccount) {
            return res.status(404).json({
                success: false,
                message: "invalid fromAccount or toAccount"
            })
        }

        // Security check: User must own the fromAccount
        if (fromUserAccount.user.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: "unauthorized: you can only transfer funds from your own accounts"
            })
        }

        // 2. Validate idempotency key
        const isTransactionAlreadyExists = await transactionModel.findOne({
            idempotencyKey: idempotencyKey
        })
        if (isTransactionAlreadyExists) {
            if (isTransactionAlreadyExists.status === "COMPLETED") {
                return res.status(200).json({
                    success: true,
                    message: "transaction already processed",
                    transaction: isTransactionAlreadyExists
                })
            }
            if (isTransactionAlreadyExists.status === "PENDING") {
                return res.status(200).json({
                    success: true,
                    message: "transaction is still processing",
                    transaction: isTransactionAlreadyExists
                })
            }
            if (isTransactionAlreadyExists.status === "FAILED") {
                return res.status(400).json({
                    success: false,
                    message: "transaction failed in previous attempt",
                    transaction: isTransactionAlreadyExists
                })
            }
            if (isTransactionAlreadyExists.status === "REVERSED") {
                return res.status(400).json({
                    success: false,
                    message: "transaction was reversed in previous attempt",
                    transaction: isTransactionAlreadyExists
                })
            }
        }

        // 3. Check account status
        if (fromUserAccount.status !== "ACTIVE" || toUserAccount.status !== "ACTIVE") {
            return res.status(400).json({
                success: false,
                message: "both accounts must be active to process transaction"
            })
        }
        
        // 4. Derive sender balance from ledger (outside session first as initial check)
        const initialBalance = await fromUserAccount.getBalance()
        if (initialBalance < amount) {
            return res.status(400).json({
                success: false,
                message: `insufficient balance. current Balance is ${initialBalance}. Requested amount is ${amount}`
            })
        }

        // 5. Create transaction and ledger entries inside a session (if supported)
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
            // Re-derive balance inside the session to prevent race conditions
            const activeBalance = await fromUserAccount.getBalance(session)
            if (activeBalance < amount) {
                if (session) {
                    await session.abortTransaction()
                    session.endSession()
                }
                return res.status(400).json({
                    success: false,
                    message: `insufficient balance. current Balance is ${activeBalance}. Requested amount is ${amount}`
                })
            }

            // Create transaction (PENDING)
            const transaction = await transactionModel.create([{
                fromAccount,
                toAccount,
                amount,
                idempotencyKey,
                status: "PENDING"
            }], opts)

            const createdTx = transaction[0]
            
            // Create DEBIT ledger entry
            await ledgerModel.create([{
                account: fromAccount,
                amount,
                transaction: createdTx._id,
                type: "DEBIT"
            }], opts)
            
            // Create CREDIT ledger entry
            await ledgerModel.create([{
                account: toAccount,
                amount,
                transaction: createdTx._id,
                type: "CREDIT"
            }], opts)
            
            // Mark transaction completed
            createdTx.status = "COMPLETED"
            await createdTx.save(opts)
            
            // Commit Mongodb session
            if (session) {
                await session.commitTransaction()
                session.endSession()
            }

            // 10. Send mail notification
            // Send Debit email to sender
            emailService.sendTransactionEmail(
                req.user.email, 
                req.user.name, 
                amount, 
                "DEBIT", 
                toAccount
            ).catch(err => console.error("Error sending debit email:", err))

            // Send Credit email to receiver
            const receiverUser = await userModel.findById(toUserAccount.user)
            if (receiverUser) {
                emailService.sendTransactionEmail(
                    receiverUser.email, 
                    receiverUser.name, 
                    amount, 
                    "CREDIT", 
                    fromAccount
                ).catch(err => console.error("Error sending credit email:", err))
            }

            return res.status(201).json({
                success: true,
                message: "transaction completed successfully",
                transaction: createdTx
            })

        } catch (innerErr) {
            if (session) {
                await session.abortTransaction()
                session.endSession()
            }
            throw innerErr
        }

    } catch (err) {
        return res.status(500).json({
            success: false,
            message: "internal server error",
            error: err.message
        })
    }
}

module.exports = {
    createTransaction
}