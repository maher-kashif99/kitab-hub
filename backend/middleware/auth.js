// JWT verification + role-based authorization middleware.
const jwt = require('jsonwebtoken');
function requireAuth(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try { req.user = jwt.verify(token, process.env.JWT_SECRET); next(); }
  catch (e) { return res.status(401).json({ error: 'Invalid or expired token' }); }
}
function requireRole(role) {
  return (req, res, next) => (req.user && req.user.role === role) ? next()
    : res.status(403).json({ error: 'Insufficient permissions' });
}
module.exports = { requireAuth, requireRole };
