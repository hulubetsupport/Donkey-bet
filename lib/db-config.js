'use strict';
const fs = require('node:fs');

function parsePemValue(raw) {
  const txt = String(raw || '').trim();
  if (!txt) return '';
  if (txt.includes('-----BEGIN')) return txt.replace(/\\n/g, '\n');
  if (/^[A-Za-z0-9+/=\s]+$/.test(txt) && txt.length > 64) {
    try {
      const dec = Buffer.from(txt.replace(/\s+/g, ''), 'base64').toString('utf8');
      if (dec.includes('-----BEGIN')) return dec;
    } catch (_) {}
  }
  return txt;
}

function buildPgPoolConfig(env = process.env) {
  const rawUrl = String(env.DATABASE_URL || '').trim();
  if (!rawUrl) return null;

  let cleanedUrl = rawUrl;
  let caPem = parsePemValue(env.DB_CA_CERT || env.DATABASE_CA_CERT || '');
  if (!caPem && env.PGSSLROOTCERT) {
    try { caPem = fs.readFileSync(String(env.PGSSLROOTCERT).trim(), 'utf8'); } catch (_) {}
  }

  let sslModeFromUrl = '';
  try {
    const u = new URL(rawUrl);
    sslModeFromUrl = String(u.searchParams.get('sslmode') || '').toLowerCase();
    u.searchParams.delete('channel_binding');
    if (sslModeFromUrl) u.searchParams.delete('sslmode');
    cleanedUrl = u.toString();
  } catch (_) {
    const m = rawUrl.match(/[?&]sslmode=([^&]+)/i);
    if (m) sslModeFromUrl = String(m[1] || '').toLowerCase();
    cleanedUrl = rawUrl
      .replace(/([?&])channel_binding=[^&]*(&|$)/g, '$1')
      .replace(/([?&])sslmode=[^&]*(&|$)/g, '$1')
      .replace(/[?&]$/, '');
  }

  const sslDisable = String(env.DB_SSL || '').toLowerCase() === 'disable' || sslModeFromUrl === 'disable';
  let ssl;
  if (sslDisable) {
    ssl = false;
  } else if (caPem) {
    ssl = { ca: caPem, rejectUnauthorized: true };
  } else if (String(env.DB_SSL_REJECT_UNAUTHORIZED || '') === '1') {
    ssl = { rejectUnauthorized: true };
  } else {
    ssl = { rejectUnauthorized: false };
  }

  const maxRaw = parseInt(env.DB_POOL_MAX || '7', 10);
  const max = Number.isFinite(maxRaw) ? Math.max(2, Math.min(20, maxRaw)) : 7;

  return {
    connectionString: cleanedUrl,
    ssl,
    max,
    idleTimeoutMillis: 20000,
    connectionTimeoutMillis: 10000,
    statement_timeout: 15000
  };
}

module.exports = { buildPgPoolConfig, parsePemValue };
