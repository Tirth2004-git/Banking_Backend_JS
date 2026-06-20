require('dotenv').config();
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        type: 'OAuth2',
        user: process.env.EMAIL_USER,
        clientId: process.env.CLIENT_ID,
        clientSecret: process.env.CLIENT_SECRET,
        refreshToken: process.env.REFRESH_TOKEN,
    },
});

let useConsoleFallback = false;

// Verify the connection configuration
transporter.verify((error, success) => {
    if (error) {
        console.warn('\n⚠️  Email server connection failed (using console fallback for emails):', error.message || error);
        useConsoleFallback = true;
    } else {
        console.log('✅ Email server is ready to send messages');
    }
});

// Function to send email
const sendEmail = async (to, subject, text, html) => {
    if (useConsoleFallback) {
        console.log('\n--- 📧 [MOCK EMAIL LOGGER] ---');
        console.log(`To:      ${to}`);
        console.log(`Subject: ${subject}`);
        console.log('------------------------------\n');
        return;
    }
    try {
        const info = await transporter.sendMail({
            from: `"Backend Ledger" <${process.env.EMAIL_USER}>`, // sender address
            to, // list of receivers
            subject, // Subject line
            text, // plain text body
            html, // html body
        });

        console.log('Message sent: %s', info.messageId);
        console.log('Preview URL: %s', nodemailer.getTestMessageUrl(info));
    } catch (error) {
        console.error('Error sending email:', error);
    }
};




async function sendRegistrationEmail(userEmail, name) {

    const subject = 'Welcome to Backend Ledger 🚀';

    const text = `
        Hello ${name},
            
        Thank you for registering with Backend Ledger.
            
        We're excited to have you onboard 🎉
            
        Your account has been successfully created.
            
        Best Regards,
        Backend Ledger Team
                            `;
    const html = `
        <!DOCTYPE html>
        <html>
            
        <head>
            <meta charset="UTF-8">
            <title>Welcome Email</title>
        </head>
            
        <body style="
            margin:0;
            padding:0;
            background-color:#f4f7fb;
            font-family:Arial, Helvetica, sans-serif;
        ">
            
            <table width="100%" cellspacing="0" cellpadding="0" style="padding:40px 0;">
                <tr>
                    <td align="center">
            
                        <table width="600" cellspacing="0" cellpadding="0" style="
                            background:#ffffff;
                            border-radius:16px;
                            overflow:hidden;
                            box-shadow:0 4px 20px rgba(0,0,0,0.08);
                        ">
            
                            <!-- HEADER -->
                            <tr>
                                <td align="center" style="
                                    background:linear-gradient(135deg,#4f46e5,#7c3aed);
                                    padding:40px 20px;
                                    color:white;
                                ">
                                    <h1 style="
                                        margin:0;
                                        font-size:32px;
                                        font-weight:bold;
                                    ">
                                        Backend Ledger 🚀
                                    </h1>
            
                                    <p style="
                                        margin-top:10px;
                                        font-size:16px;
                                        opacity:0.9;
                                    ">
                                        Secure Modern Banking Backend
                                    </p>
                                </td>
                            </tr>
            
                            <!-- CONTENT -->
                            <tr>
                                <td style="padding:40px 35px; color:#333;">
            
                                    <h2 style="
                                        margin-top:0;
                                        font-size:26px;
                                        color:#111827;
                                    ">
                                        Welcome, ${name} 👋
                                    </h2>
            
                                    <p style="
                                        font-size:16px;
                                        line-height:1.7;
                                        color:#4b5563;
                                    ">
                                        Thank you for registering with
                                        <strong>Backend Ledger</strong>.
                                    </p>
            
                                    <p style="
                                        font-size:16px;
                                        line-height:1.7;
                                        color:#4b5563;
                                    ">
                                        Your account has been successfully created and
                                        you're now ready to explore our secure platform.
                                    </p>
            
                                    <!-- BUTTON -->
                                    <table cellspacing="0" cellpadding="0" style="margin:30px 0;">
                                        <tr>
                                            <td align="center" style="
                                                border-radius:8px;
                                                background:#4f46e5;
                                            ">
                                                <a href="#"
                                                    style="
                                                        display:inline-block;
                                                        padding:14px 28px;
                                                        color:white;
                                                        text-decoration:none;
                                                        font-size:16px;
                                                        font-weight:bold;
                                                    ">
                                                    Explore Dashboard
                                                </a>
                                            </td>
                                        </tr>
                                    </table>
            
                                    <!-- INFO BOX -->
                                    <div style="
                                        background:#f9fafb;
                                        border:1px solid #e5e7eb;
                                        border-radius:10px;
                                        padding:20px;
                                        margin-top:20px;
                                    ">
            
                                        <h3 style="
                                            margin-top:0;
                                            color:#111827;
                                        ">
                                            Security Tips 🔐
                                        </h3>
            
                                        <ul style="
                                            padding-left:20px;
                                            color:#4b5563;
                                            line-height:1.8;
                                            margin-bottom:0;
                                        ">
                                            <li>Never share your password.</li>
                                            <li>Enable two-factor authentication.</li>
                                            <li>Use strong passwords.</li>
                                        </ul>
            
                                    </div>
            
                                </td>
                            </tr>
            
                            <!-- FOOTER -->
                            <tr>
                                <td align="center" style="
                                    background:#f3f4f6;
                                    padding:25px;
                                    font-size:14px;
                                    color:#6b7280;
                                ">
            
                                    <p style="margin:0;">
                                        © 2026 Backend Ledger. All rights reserved.
                                    </p>
            
                                    <p style="margin-top:8px;">
                                        Built with ❤️ using Node.js & MongoDB
                                    </p>
            
                                </td>
                            </tr>
            
                        </table>
            
                    </td>
                </tr>
            </table>
            
        </body>
        </html>
        `;
    await sendEmail(userEmail, subject, text, html);
}

async function sendTransactionEmail(
    userEmail,
    name,
    amount,
    transactionType,
    otherAccount
) {
    const subject = `Transaction ${transactionType}`;

    const html = `
        <h2>Hello ${name}</h2>

        <p>Your transaction has been completed successfully.</p>

        <table border="1" cellpadding="10">
            <tr>
                <td>Type</td>
                <td>${transactionType}</td>
            </tr>
            <tr>
                <td>Amount</td>
                <td>₹${amount}</td>
            </tr>
            <tr>
                <td>Account</td>
                <td>${otherAccount}</td>
            </tr>
        </table>

        <p>Backend Ledger Team</p>
    `;

    await sendEmail(userEmail, subject, "", html);
}

module.exports = {
    sendRegistrationEmail , 
    sendTransactionEmail ,
}