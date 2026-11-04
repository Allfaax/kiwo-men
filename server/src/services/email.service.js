const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: true,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});


async function sendVerificationOtp(email, otp) {
  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: "Verify your kiwo.men account",
    text: `Your kiwo.men verification code is ${otp}.

This code expires in 5 minutes.

If you didn't create an account, you can ignore this email.`,
  });
}



async function sendPasswordResetOtp(email, otp) {
  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: "Reset your kiwo.men password",
    text: `We received a request to reset your kiwo.men password.

Your password reset code is ${otp}.

This code expires in 5 minutes.

If you did not request a password reset, you can safely ignore this email.`,
  });
}


async function sendEmailChangeOtp(email, otp) {
  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: "Confirm your new email - kiwo.men",
    text: `We received a request to change your kiwo.men account email.

Your email change verification code is ${otp}.

This code expires in 5 minutes.

If you did not request this change, please secure your account.`,
  });
}


module.exports = {sendVerificationOtp , sendPasswordResetOtp , sendEmailChangeOtp};