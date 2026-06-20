const mongoose = require("mongoose")

const transactionSchema = new mongoose.Schema({
    fromAccount: {
        type: mongoose.Types.ObjectId,
        ref: "account",
        required: [true, "transaction must have a source account"],
        index: true
    },
    toAccount: {
        type: mongoose.Types.ObjectId,
        ref: "account",
        required: [true, "transaction must have a destination account"],
        index: true
    },
    status: {
        type: String,
        enum: {
            values: ["PENDING", 'COMPLETED', 'FAILED', 'REVERSED'],
            message: "status can be either PENDING COMPLETED FAILED or REVERSED",
        },
        default: "PENDING"
    },
    amount: {
        type: Number,
        required: [true, "transaction must have an amount"],
        min: [0.01, "transaction amount must be greater than 0"]
    },
    idempotencyKey: {
        type: String,
        required: [true, "idempotency key is required for creating a transaction"],
        unique: [true, "transaction with this idempotency key already exists"],
        index: true
    }
}, {
    timestamps: true
})

const transactionModel = mongoose.model("transaction", transactionSchema)

module.exports = transactionModel