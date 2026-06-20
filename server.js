require('dotenv').config()

const app = require('./src/app')
const connDB = require('./src/config/db')

connDB()

const PORT = 3000

app.listen(PORT , () => {
    console.log(`server is running on ${PORT}`)
})  