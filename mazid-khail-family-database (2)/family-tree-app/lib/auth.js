// lib/auth.js
const crypto = require('crypto');
const Store = require('./store');

const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const sessions = new Map(); // token -> { username, expires }

function hashPassword(password, saltHex) {
  const dk = crypto.pbkdf2Sync(password, Buffer.from(saltHex, 'hex'), 100000, 32, 'sha256');
  return dk.toString('hex');
}

function verifyLogin(username, password) {
  const cfg = Store.getConfig();
  if (!cfg.adminUsername || username !== cfg.adminUsername) return false;
  const hash = hashPassword(password, cfg.salt);
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(cfg.passwordHash, 'hex'));
}

function createSession(username) {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { username, expires: Date.now() + SESSION_TTL_MS });
  return token;
}

function destroySession(token) {
  sessions.delete(token);
}

function getSession(token) {
  if (!token) return null;
  const s = sessions.get(token);
  if (!s) return null;
  if (Date.now() > s.expires) {
    sessions.delete(token);
    return null;
  }
  return s;
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  });
  return out;
}

module.exports = { hashPassword, verifyLogin, createSession, destroySession, getSession, parseCookies };
