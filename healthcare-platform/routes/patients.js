// routes/patients.js
const express = require('express');
const db = require('../db/database');
const { authenticate, authorize } = require('../middleware/auth');
const { logAction } = require('../middleware/audit');

const router = express.Router();

// All patient routes require a valid login
router.use(authenticate);

// GET /api/patients - list all patients
router.get('/', (req, res) => {
  const patients = db.prepare('SELECT * FROM patients ORDER BY created_at DESC').all();
  res.json({ count: patients.length, patients });
});

// GET /api/patients/:id - get one patient with their medical records
router.get('/:id', (req, res) => {
  const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(req.params.id);
  if (!patient) return res.status(404).json({ error: 'Patient not found' });

  const records = db
    .prepare('SELECT * FROM medical_records WHERE patient_id = ? ORDER BY visit_date DESC')
    .all(req.params.id);

  res.json({ patient, medical_records: records });
});

// POST /api/patients - create a new patient (doctor/admin/nurse)
router.post('/', (req, res) => {
  const { full_name, date_of_birth, gender, contact_number, address, blood_group } = req.body;

  if (!full_name || !date_of_birth) {
    return res.status(400).json({ error: 'full_name and date_of_birth are required' });
  }

  const result = db
    .prepare(
      `INSERT INTO patients (full_name, date_of_birth, gender, contact_number, address, blood_group, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(full_name, date_of_birth, gender || null, contact_number || null, address || null, blood_group || null, req.user.id);

  logAction(req.user.id, 'CREATE', 'patient', result.lastInsertRowid);

  const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ message: 'Patient created', patient });
});

// PUT /api/patients/:id - update patient info
router.put('/:id', (req, res) => {
  const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(req.params.id);
  if (!patient) return res.status(404).json({ error: 'Patient not found' });

  const fields = ['full_name', 'date_of_birth', 'gender', 'contact_number', 'address', 'blood_group'];
  const updates = {};
  fields.forEach((f) => {
    if (req.body[f] !== undefined) updates[f] = req.body[f];
  });

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: 'No valid fields provided to update' });
  }

  const setClause = Object.keys(updates).map((k) => `${k} = @${k}`).join(', ');
  db.prepare(`UPDATE patients SET ${setClause}, updated_at = datetime('now') WHERE id = @id`)
    .run({ ...updates, id: req.params.id });

  logAction(req.user.id, 'UPDATE', 'patient', req.params.id);

  const updated = db.prepare('SELECT * FROM patients WHERE id = ?').get(req.params.id);
  res.json({ message: 'Patient updated', patient: updated });
});

// DELETE /api/patients/:id - remove patient (admin only)
router.delete('/:id', authorize('admin'), (req, res) => {
  const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(req.params.id);
  if (!patient) return res.status(404).json({ error: 'Patient not found' });

  db.prepare('DELETE FROM patients WHERE id = ?').run(req.params.id);
  logAction(req.user.id, 'DELETE', 'patient', req.params.id);

  res.json({ message: 'Patient deleted' });
});

// POST /api/patients/:id/records - add a medical record/visit
router.post('/:id/records', (req, res) => {
  const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(req.params.id);
  if (!patient) return res.status(404).json({ error: 'Patient not found' });

  const { diagnosis, prescription, notes } = req.body;
  const result = db
    .prepare(
      `INSERT INTO medical_records (patient_id, diagnosis, prescription, notes, recorded_by)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(req.params.id, diagnosis || null, prescription || null, notes || null, req.user.id);

  logAction(req.user.id, 'CREATE', 'medical_record', result.lastInsertRowid);

  const record = db.prepare('SELECT * FROM medical_records WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ message: 'Medical record added', record });
});

module.exports = router;
