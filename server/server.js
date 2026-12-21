const { loadEnv, isProduction, validateEnv } = require('./config/env');
loadEnv();

const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const cron = require('node-cron');

const { UPLOADS_DIR, DOCUMENTS_DIR, ensureStorageDirs } = require('./config/storage');
const db = require('./config/db');
const { apiRouter, googleAuth } = require('./routes/index');
const { autoCompleteExpiredVehicleReplacements } = require('./controllers/admin/vehicleReplacement.controller');
const { syncAllVehicleStatuses } = require('./services/vehicleSync.service');

validateEnv();
ensureStorageDirs();

const app = express();

// Trust Render / reverse proxy for accurate protocol & client IP
app.set('trust proxy', 1);

// Static file serving
app.use('/uploads', express.static(UPLOADS_DIR));
app.use('/documents', express.static(DOCUMENTS_DIR));
app.use('/Documents', express.static(DOCUMENTS_DIR));

// CORS Setup
const defaultDevOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173'];
const configuredOrigins = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean)
  : defaultDevOrigins;

const allowedOrigins = configuredOrigins.filter((o) => o !== '*');

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no Origin header (e.g. curl, server-to-server, health checks)
    if (!origin) return callback(null, true);

    const normalizedOrigin = origin.replace(/\/+$/, '');
    if (allowedOrigins.includes(normalizedOrigin)) {
      return callback(null, true);
    }

    // Allow any localhost/127.0.0.1 port in local development only
    if (!isProduction() && (
      /^http:\/\/localhost:\d+$/.test(normalizedOrigin) ||
      /^http:\/\/127\.0\.0\.1:\d+$/.test(normalizedOrigin)
    )) {
      return callback(null, true);
    }

    return callback(new Error(`CORS origin not allowed: ${origin}`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Origin', 'Content-Type', 'Authorization', 'X-Tunnel-Skip-Efficiency-Check'],
  exposedHeaders: ['Content-Length', 'Content-Disposition', 'Content-Type']
}));

// Body parsing & cookie middleware
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));
app.use(cookieParser());

// Cross-Origin headers for OAuth
app.use((req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
});

// Health check endpoint for Render / uptime monitors
app.get('/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    return res.status(200).json({
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    return res.status(503).json({
      status: 'error',
      database: 'disconnected',
      timestamp: new Date().toISOString()
    });
  }
});

// Google OAuth routes (outside /api)
app.get('/auth/google/login', googleAuth.login);
app.get('/auth/google/callback', googleAuth.callback);

// Mount API router
app.use('/api', apiRouter);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err);
  if (res.headersSent) {
    return next(err);
  }
  const status = err.message && err.message.startsWith('CORS origin not allowed')
    ? 403
    : (err.status || 500);
  return res.status(status).json({
    error: err.message || 'Internal Server Error'
  });
});

// Prevent overlapping cron/startup maintenance runs within this process
let isMaintenanceRunning = false;

async function runVehicleMaintenance(sourceLabel) {
  if (isMaintenanceRunning) {
    console.log(`[${sourceLabel}] Skipping maintenance run: previous execution still in progress`);
    return;
  }
  isMaintenanceRunning = true;
  try {
    await autoCompleteExpiredVehicleReplacements();
    await syncAllVehicleStatuses();
  } finally {
    isMaintenanceRunning = false;
  }
}

// Cron Jobs (run every day at midnight: '0 0 * * *')
cron.schedule('0 0 * * *', async () => {
  console.log('[CRON] Running daily midnight tasks...');
  try {
    await runVehicleMaintenance('CRON');
    console.log('[CRON] Midnight tasks finished successfully');
  } catch (err) {
    console.error('[CRON] Midnight task error:', err);
  }
});

const host = process.env.HOST || '0.0.0.0';
const port = parseInt(process.env.PORT || '8080', 10);

async function startServer() {
  const dbOk = await db.testConnection();
  if (!dbOk) {
    console.error('[STARTUP] Database connectivity check failed. Exiting so unhealthy instance is not marked ready.');
    process.exit(1);
  }

  app.listen(port, host, () => {
    console.log(`Server running on http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
  });

  try {
    console.log('[STARTUP] Reconciling vehicle statuses and checking expired replacements...');
    await runVehicleMaintenance('STARTUP');
    console.log('[STARTUP] Vehicle statuses reconciled');
  } catch (err) {
    console.error('[STARTUP] Error during initial sync:', err);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = app;
