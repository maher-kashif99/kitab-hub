// Kitab Hub API — Express entry point.
// Auth: bcrypt password hashing + JWT. Authorization: role middleware.
// Email: Nodemailer via SMTP env vars; without them, notifications are
// logged to email_logs with status 'logged' (development mode, never faked).
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/auth', require('./routes/auth'));
app.use('/api/books', require('./routes/books'));
app.use('/api/members', require('./routes/members'));
app.use('/api/transactions', require('./routes/transactions'));
app.use('/api/fines', require('./routes/fines'));
app.use('/api/requests', require('./routes/requests'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/settings', require('./routes/settings'));

app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'kitab-hub-api' }));
app.use((err, req, res, next) => { console.error(err); res.status(err.status || 500).json({ error: err.message || 'Internal server error' }); });

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Kitab Hub API listening on :${PORT}`));
