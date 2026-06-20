const express = require('express')
const authRouter = require('./routes/auth.routes')
const accountRouter = require('./routes/account.routes')
const transactionRouter = require('./routes/transaction.route')
const cookieParser = require('cookie-parser')

const app = express()

app.use(express.json())
app.use(express.urlencoded({extended : true}))
app.use(cookieParser())
app.use(express.static('public'))

//routes
app.use('/api/auth' , authRouter)
app.use('/api/account' , accountRouter)
app.use('/api/transaction' , transactionRouter)

app.use((err, req, res, next) => {
	if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
		return res.status(400).json({
			success: false,
			message: 'Invalid JSON in request body'
		})
	}

	next(err)
})

module.exports = app 
