const express = require('express')
const authMiddleware = require('../middleware/auth.middleware')
const transactionController = require('../controllers/transaction.controller')

const transactionRoutes = express.Router();

// Protect all transaction routes
transactionRoutes.use(authMiddleware.authMiddleware)

/**
 * -POST : api/transaction/
 * -Create a new transaction
*/
transactionRoutes.post('/' , transactionController.createTransaction)

module.exports = transactionRoutes