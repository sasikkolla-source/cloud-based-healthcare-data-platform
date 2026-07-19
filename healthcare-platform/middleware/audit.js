// middleware/audit.js
const db = require('../db/database');

function logAction(userId, action, entity, entityId) {
  try {
    db.prepare(
      `INSERT INTO audit_log (user_id, action, entity, entity_id) VALUES (?, ?, ?, ?)`
    ).run(userId || null, action, entity || null, entityId || null);
  } catch (err) {
    console.error('Audit log failed:', err.message);
  }
}

module.exports = { logAction };
