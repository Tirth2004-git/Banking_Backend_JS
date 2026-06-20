const express  = require('express')
const router = express.Router()
const authMiddleware = require('../middleware/auth.middleware')
const accountController = require('../controllers/account.controller')

// Protect all account routes
router.use(authMiddleware.authMiddleware)

// POST : api/account/
// Create a new account
router.post('/' , accountController.createAccountController)

// GET : api/account/
// Get all user accounts
router.get('/' , accountController.getAccountsController)

// POST : api/account/deposit
// Deposit money
router.post('/deposit' , accountController.depositController)

module.exports = router