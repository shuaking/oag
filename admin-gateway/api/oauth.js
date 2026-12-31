'use strict';

/*
 * Start the GitHub OAuth authorization-code flow for the OAG admin console.
 * Open this URL in a popup (window.open) from the admin page. GitHub will
 * redirect back to /api/oauth/callback.
 *
 * Env:
 *   GITHUB_OAUTH_CLIENT_ID     GitHub OAuth App client id (required)
 *   GITHUB_OAUTH_CALLBACK_URL  optional; defaults to https://<host>/api/oauth/callback
 *   ADMIN_ORIGIN               allowed page origin(s), comma separated；
 *                              default https://shuaking.github.io
 */

const crypto = require('crypto');

function allowedOrigins() {
  return (process.env.ADMIN_ORIGIN || 'https://shuaking.github.io')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function chooseOrigin(req) {
  const requested = typeof req.query?.origin === 'string' ? req.query.origin : '';
  const list = allowedOrigins();
  if (requested && list.includes(requested)) return requested;
  return list[0] || 'https://shuaking.github.io';
}

module.exports = async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  const clientId = (process.env.GITHUB_OAUTH_CLIENT_ID || '').trim();
  if (!clientId) {
    res.statusCode = 500;
    res.setHeader('content-type', 'text/plain; charset=utf-8');
    res.end('GITHUB_OAUTH_CLIENT_ID is not configured on this Vercel project.');
    return;
  }

  const origin = chooseOrigin(req);
  const state = crypto.randomBytes(16).toString('hex');
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const redirectUri = process.env.GITHUB_OAUTH_CALLBACK_URL || `https://${host}/api/oauth/callback`;

  res.setHeader('Set-Cookie', [
    `oag_oauth_state=${state}; HttpOnly; Path=/; SameSite=Lax; Max-Age=600`,
    `oag_oauth_origin=${encodeURIComponent(origin)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=600`,
  ]);

  const url = new URL('https://github.com/login/oauth/authorize');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('scope', 'repo read:user');
  url.searchParams.set('state', state);

  res.statusCode = 302;
  res.setHeader('Location', url.toString());
  res.end();
};
