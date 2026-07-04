const nodemailer = require('nodemailer');
require('dotenv').config();

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

const sendOTPEmail = async (email, otp) => {
  await transporter.sendMail({
    from: `"DevSpace" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: 'Your DevSpace verification code',
    html: `
      <p>Your verification code is:</p>
      <h2 style="letter-spacing: 4px;">${otp}</h2>
      <p>Expires in 10 minutes. Do not share this.</p>
    `,
  });
};

module.exports = { sendOTPEmail };