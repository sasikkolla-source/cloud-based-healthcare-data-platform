// server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const rateLimit = require('express-rate-limit');

const authRoutes = require('./routes/auth');
const patientRoutes = require('./routes/patients');

const app = express();
const PORT = process.env.PORT || 3000;

// ---- Security & core middleware ----
app.use(helmet());
app.use(cors());
app.use(express.json());

// Basic rate limiting to reduce brute-force / abuse risk
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300,
  standardHeaders: true,
  legacyHeaders: false
});
app.use('/api', apiLimiter);

// ---- Static frontend ----
app.use(express.static(path.join(__dirname, 'public')));

// ---- API routes ----
app.use('/api/auth', authRoutes);
app.use('/api/patients', patientRoutes);

// Health check endpoint (useful for cloud load balancers / uptime checks)
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Fallback 404 for unknown API routes
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

app.listen(PORT, () => {
  console.log(`Healthcare Data Platform API running on http://localhost:${PORT}`);
});
