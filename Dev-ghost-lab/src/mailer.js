const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

async function sendMail({ name, email, message }) {
  await transporter.sendMail({
    from: `"Ghost Lab" <${process.env.EMAIL_USER}>`,
    to: process.env.EMAIL_USER,
    subject: `Ghost Lab Contact: ${name}`,
    html: `<p><b>Name:</b> ${name}</p>
           <p><b>Email:</b> ${email}</p>
           <p><b>Message:</b> ${message}</p>`
  });
}

module.exports = { sendMail };