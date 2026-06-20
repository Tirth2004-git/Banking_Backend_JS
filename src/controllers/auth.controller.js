const userModel = require('../models/user.model')
const jwt = require('jsonwebtoken')
const emailService = require('../service/email.service')
// user register controller
// POST : api/auth/register
async function userRegisterController(req, res) {
    try {
        const { email, password, name } = req.body
        const isExists = await userModel.findOne({
            email: email
        })
        if (isExists) {
            return res.status(400).json({
                success: false,
                message: "email already exists"
            })
        }
        const user = await userModel.create
        ({
            email,
            password,
            name
        })

        const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
            expiresIn: "3d"
        })

        res.cookie("token", token)

        res.status(201).json({
            success: true,
            message: "user registered successfully",
            token,
            user: {
                name: user.name,
                email: user.email,
                id: user._id
            }
        })

        await emailService.sendRegistrationEmail(user.email , user.name)
        
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: "internal server error",
            error: err.message
        })
    }
}

// user login controller
// POST : api/auth/login
async function userLoginController(req, res) {
    const { email, password } = req.body

    const user = await userModel.findOne({
        email
    })
    if (!user) {
        return res.status(400).json({
            success: false,
            message: "invalid credentials"
        })
    }
    const isMatch = await user.comparePassword(password)

    if (!isMatch) {
        return res.status(400).json({
            success: false,
            message: "invalid credentials"
        })
    }
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
        expiresIn: "3d"
    })
    res.cookie("token", token)
    return res.status(200).json({
        success: true,
        message: "user logged in successfully",
        token,
        user: {
            name: user.name,
            email: user.email,
            id: user._id
        }
    })


}
module.exports = {
    userRegisterController,
    userLoginController
}