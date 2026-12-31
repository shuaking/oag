# OAG Admin Gateway（Vercel serverless）

`shuaking.github.io/oag/admin` 是 GitHub Pages 纯静态页面。浏览器直接从该页 `fetch('https://api.github.com')` 会被 CORS/网络拦（报 `Failed to fetch`）。这个目录是给 OAG 管理后台用的一个 **Vercel Serverless 网关**：

- `POST /api/github-proxy` — GitHub API 的 CORS 代理（页面把 `{path, method, body, accept}` + `x-gh-token` 发过来，函数转发到 `api.github.com` 并返回 `{status, body}`）
- `GET /api/oauth` — 开始 GitHub OAuth 授权（跳转到 GitHub 的 authorize 页）
- `GET /api/oauth/callback` — 用 code 换 access token（client secret 只在 Vercel 环境变量里），然后 `postMessage` 回打开的 admin 页面

## 部署（一次性）

1. 在 GitHub → Settings → Developer settings → **OAuth Apps** → New OAuth App：
   - Homepage URL：`https://shuaking.github.io/oag/admin.html`
   - Authorization callback URL：`https://<你的 vercel 域名>/api/oauth/callback`
   - 记下 **Client ID** 和 **Client Secret**
2. 在本目录部署（Vercel CLI 已装在本机）：

   ```bash
   cd admin-gateway
   npx vercel login
   npx vercel --prod
   ```

   记下 Vercel 输出的域名，例如 `https://oag-admin-gateway.vercel.app`。
3. 在 Vercel 项目 Settings → Environment Variables 添加：

   | 变量 | 值 |
   | --- | --- |
   | `GITHUB_OAUTH_CLIENT_ID` | 第 1 步的 Client ID |
   | `GITHUB_OAUTH_CLIENT_SECRET` | 第 1 步的 Client Secret |
   | `ADMIN_ORIGIN` | `https://shuaking.github.io` |

   （可选）`GITHUB_OAUTH_CALLBACK_URL` 如果不用默认的 `https://<vercel域名>/api/oauth/callback`。
   保存后 redeploy。
4. 打开 `pages/admin-config.js`，在对象里加上（用你的 Vercel 域名）：

   ```js
   apiProxyUrl: 'https://<你的 vercel 域名>/api/github-proxy',
   oauthStartUrl: 'https://<你的 vercel 域名>/api/oauth',
   ```

   提交 `pages/admin-config.js` 并 push 到 `main` → GitHub Pages workflow 重新部署后，后台出现 **Login with GitHub** 按钮。
5. 只想修 `Failed to fetch`、继续用 PAT：只填 `apiProxyUrl` 即可（不需要 OAuth App）。填了 `apiProxyUrl` 后，所有 GitHub API 请求都经网关转，页面不再直连 `api.github.com`。

## 说明 / 安全

- `GITHUB_OAUTH_CLIENT_SECRET` 只在 Vercel 环境变量里，页面/仓库里没有它。
- 网关不持久化 token；`/api/github-proxy` 的 token 通过 `x-gh-token` 请求头逐次转发。
- `ADMIN_ORIGIN` 决定 CORS 允许哪些页面来源（默认 `https://shuaking.github.io`）；localhost 的前端调试放行。
