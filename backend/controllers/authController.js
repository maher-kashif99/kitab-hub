// Registration & login with bcrypt hashing and JWT issuance.
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { sendEmail } = require('../services/email');
exports.register = async (req, res, next) => {
  try {
    const { full_name, email, password, member_type, department, registration_no } = req.body;
    const [exists] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    if (exists.length) return res.status(409).json({ error: 'An account with this email already exists' });
    const hash = await bcrypt.hash(password, 12);
    const [role] = await db.query('SELECT id FROM roles WHERE name = ?', ['member']);
    const [u] = await db.query('INSERT INTO users (role_id, email, password_hash, full_name) VALUES (?,?,?,?)', [role[0].id, email, hash, full_name]);
    await db.query('INSERT INTO members (user_id, registration_no, department, member_type) VALUES (?,?,?,?)', [u.insertId, registration_no || null, department || null, member_type || 'Student']);
    await sendEmail(email, 'Welcome to Kitab Hub', `Hello ${full_name}, your member account has been created.`);
    res.status(201).json({ id: u.insertId, email, role: 'member' });
  } catch (e) { next(e); }
};
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const [rows] = await db.query('SELECT u.*, r.name AS role FROM users u JOIN roles r ON r.id = u.role_id WHERE u.email = ?', [email]);
    if (!rows.length || rows[0].status !== 'active') return res.status(401).json({ error: 'Invalid credentials' });
    if (!await bcrypt.compare(password, rows[0].password_hash)) return res.status(401).json({ error: 'Invalid credentials' });
    const token = jwt.sign({ id: rows[0].id, email, role: rows[0].role }, process.env.JWT_SECRET, { expiresIn: '12h' });
    res.json({ token, user: { id: rows[0].id, email, full_name: rows[0].full_name, role: rows[0].role } });
  } catch (e) { next(e); }
};
