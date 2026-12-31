'use strict';

/*
 * GitHub OAuth callback. Exchanges the authorization code for an access token
 * on the server (client secret stays in Vercel env), then posts the token to
 * the opener admin page via postMessage and closes the popup.
 *
 * Env: GITHUB_OAUTH_CLIENT_ID, GITHUB_OAUTH_CLIENT_SECRET,
 *      GITHUB_OAUTH_CALLBACK_URL (optional), ADMIN_ORIGIN (optional).
 */

function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function textPage(res, status, message) {
  res.statusCode = status;
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.end(
    `<!doctype html><html><head><meta charset="utf-8"><title>OAG 登录</title></head><body style="font-family:sans-serif;padding:24px"><p>${String(message)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')}</p><p><a href="/">返回</a></p></body></html>`,
  );
}

function scriptSafe(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

module.exports = async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  const clientId = (process.env.GITHUB_OAUTH_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GITHUB_OAUTH_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) {
    textPage(res, 500, 'OAuth 环境变量未配置（GITHUB_OAUTH_CLIENT_ID / GITHUB_OAUTH_CLIENT_SECRET）。');
    return;
  }

  const code = typeof req.query?.code === 'string' ? req.query.code : '';
  const state = typeof req.query?.state === 'string' ? req.query.state : '';
  const cookies = parseCookies(req.headers.cookie);
  if (!code) {
    textPage(res, 400, '缺少授权码 code。请从后台页面重新点击 Login with GitHub。');
    return;
  }
  if (!state || state !== cookies.oag_oauth_state) {
    textPage(res, 400, 'OAuth state 不匹配或已过期，请重新点击 Login with GitHub。');
    return;
  }

  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const redirectUri = process.env.GITHUB_OAUTH_CALLBACK_URL || `https://${host}/api/oauth/callback`;
  let data;
  try {
    const resp = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, code, redirect_uri: redirectUri }),
    });
    data = await resp.json();
  } catch (error) {
    textPage(res, 502, `换取 token 失败：${error.message}`);
    return;
  }

  if (!data || !data.access_token) {
    textPage(res, 400, `GitHub OAuth 失败：${(data && (data.error_description || data.error)) || 'no access_token'}`);
    return;
  }

  const originCookie = cookies.oag_oauth_origin ? decodeURIComponent(cookies.oag_oauth_origin) : '';
  const targetOrigin = originCookie || (process.env.ADMIN_ORIGIN || 'https://shuaking.github.io').split(',')[0].trim();
  const payload = scriptSafe({ type: 'oag-github-oauth-token', token: data.access_token });

  res.statusCode = 200;
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.end(`<!doctype html><html><head><meta charset="utf-8"><title>OAG GitHub 登录</title></head>
<body style="font-family:sans-serif;padding:24px">
<p>GitHub 登录成功，可以关闭此窗口。</p>
<script>
(function () {
  var payload = ${payload};
  try {
    if (window.opener) { window.opener.postMessage(payload, ${scriptSafe(targetOrigin)}); }
  } finally {
    window.close();
  }
})();
</script>
</body></html>`);
};
