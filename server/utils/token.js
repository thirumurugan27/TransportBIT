const jwt = require('jsonwebtoken');
const { isProduction } = require('../config/env');

const AUTH_COOKIE_NAME = 'TRANSPORT_AUTH';
const AUTH_COOKIE_MAX_AGE_MS = 24 * 60 * 60 * 1000; // Matches JWT expiresIn: '24h'

function getAuthCookieOptions(maxAge = AUTH_COOKIE_MAX_AGE_MS) {
  return {
    maxAge,
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction(),
    path: '/'
  };
}

function getJWTSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not set');
  }
  return secret;
}

function generateToken(userId, username, role) {
  const payload = {
    user_id: userId,
    username,
    role
  };
  return jwt.sign(payload, getJWTSecret(), {
    algorithm: 'HS256',
    expiresIn: '24h'
  });
}

function parseJWT(tokenStr) {
  try {
    return jwt.verify(tokenStr, getJWTSecret(), { algorithms: ['HS256'] });
  } catch (err) {
    return null;
  }
}

module.exports = {
  AUTH_COOKIE_NAME,
  AUTH_COOKIE_MAX_AGE_MS,
  getAuthCookieOptions,
  generateToken,
  parseJWT
};
