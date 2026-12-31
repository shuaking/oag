'use strict';

/*
 * GitHub API CORS proxy for the GitHub Pages-hosted OAG admin console.
 *
 * The browser posts { path, method, body, accept } with header x-gh-token.
 * We forward the request to https://api.github.com from the serverless runtime
 * and return { status, body } so the page can read it cross-origin.
 *
 * Env: ADMIN_ORIGIN (comma separated allowed origins), default
 * https://shuaking.github.io . localhost origins are always allowed for dev.
 */

function allowedOrigins() {
  return (process.env.ADMIN_ORIGIN || 'https://shuaking.github.io')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function applyCors(req, res) {
  const origin = req.headers.origin || '';
  const isAllowed =
    !origin ||
    allowedOrigins().includes(origin) ||
    origin.startsWith('http://localhost:') ||
    origin.startsWith('http://127.0.0.1:');
  if (isAllowed && origin) res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'content-type, x-gh-token');
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return {};
}

module.exports = async function handler(req, res) {
  applyCors(req, res);
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'method_not_allowed' });
    return;
  }

  const body = readBody(req);
  const apiPath = typeof body.path === 'string' ? body.path.trim() : '';
  if (!apiPath.startsWith('/')) {
    sendJson(res, 400, { error: 'invalid_path', error_description: 'path must start with /' });
    return;
  }

  const method = String(body.method || 'GET').toUpperCase();
  const accept = typeof body.accept === 'string' && body.accept ? body.accept : 'application/vnd.github+json';
  const headers = {
    accept,
    'x-github-api-version': '2022-11-28',
    'user-agent': 'oag-admin-gateway',
  };
  const token = String(req.headers['x-gh-token'] || '').trim();
  if (token) headers.authorization = `Bearer ${token}`;

  let payload;
  if (body.body !== undefined && body.body !== null) {
    headers['content-type'] = 'application/json';
    payload = JSON.stringify(body.body);
  }

  try {
    const upstream = await fetch(`https://api.github.com${apiPath}`, { method, headers, body: payload });
    const text = await upstream.text();
    sendJson(res, 200, { status: upstream.status, body: text });
  } catch (error) {
    sendJson(res, 502, { error: 'upstream_failed', error_description: error.message });
  }
};
