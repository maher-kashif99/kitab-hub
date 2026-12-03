// Email service: Nodemailer with SMTP from env. If SMTP is not configured,
// events are written to email_logs with status 'logged' (development mode).
const nodemailer = require('nodemailer');
const db = require('../config/db');
const configured = !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
const transporter = configured ? nodemailer.createTransport({
  host: process.env.SMTP_HOST, port: +(process.env.SMTP_PORT || 587),
  secure: false, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
}) : null;
async function sendEmail(to, subject, body) {
  if (!transporter) { await db.query('INSERT INTO email_logs (recipient, subject, body, status) VALUES (?,?,?,?)', [to, subject, body, 'logged']); return { delivered: false, mode: 'logged' }; }
  try { await transporter.sendMail({ from: process.env.SMTP_FROM || 'Kitab Hub <no-reply@example.com>', to, subject, text: body, html: `<div style="font-family:Inter,Arial,sans-serif"><h2 style="color:#07332a">Kitab Hub</h2><p>${body}</p></div>` }); await db.query('INSERT INTO email_logs (recipient, subject, body, status) VALUES (?,?,?,?)', [to, subject, body, 'sent']); return { delivered: true }; }
  catch (e) { await db.query('INSERT INTO email_logs (recipient, subject, body, status) VALUES (?,?,?,?)', [to, subject, body, 'failed']); return { delivered: false, mode: 'failed' }; }
}
module.exports = { sendEmail };
