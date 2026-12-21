const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

function loadEnv() {
  const serverRoot = path.join(__dirname, '..');
  const nodeEnv = process.env.NODE_ENV || 'development';

  // Load .env first (local overrides/secrets), then .env.<NODE_ENV> for env-specific defaults.
  // dotenv never overwrites variables already set in process.env (e.g. Render dashboard vars).
  const envFiles = [
    path.join(serverRoot, '.env'),
    path.join(serverRoot, `.env.${nodeEnv}`)
  ];

  for (const filePath of envFiles) {
    if (fs.existsSync(filePath)) {
      dotenv.config({ path: filePath });
    }
  }
}

function isProduction() {
  return process.env.NODE_ENV === 'production' || process.env.ENV === 'production';
}

function validateEnv() {
  const required = ['DB_HOST', 'DB_USER', 'DB_NAME', 'JWT_SECRET'];
  const missing = required.filter((key) => !process.env[key] || !String(process.env[key]).trim());

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  if (isProduction()) {
    const prodRecommended = ['FRONTEND_URL', 'CORS_ORIGINS'];
    const missingProd = prodRecommended.filter((key) => !process.env[key] || !String(process.env[key]).trim());
    if (missingProd.length > 0) {
      console.warn(`[ENV] Warning: Missing recommended production variables: ${missingProd.join(', ')}`);
    }
  }

  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    console.warn('[ENV] Warning: GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET not set. Google OAuth login will be unavailable.');
  }
}

module.exports = {
  loadEnv,
  isProduction,
  validateEnv
};
