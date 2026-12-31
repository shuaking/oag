# OAG 管理后台（Admin Console）

管理后台用于在浏览器里直接维护资产仓库中的 `agent` / `subagent` / `skill` / `mcp` / `prompt` 资产：查看、按字段新增、删除。它有两种运行方式：**本地模式（`npm run admin`，推荐）**直接读写本机仓库并 `git commit` + `git push`，浏览器不访问 GitHub；**静态模式（GitHub Pages）**则用 PAT 在浏览器里直接调用 GitHub API 提交。

- 页面：`pages/admin.html`（构建后随展示站一起发布，路径为 `/admin.html`）
- 代码：`pages/admin.js`、`pages/admin.css`、`pages/admin-config.js`
- 后台服务：`scripts/admin-server.js`（`npm run admin`，默认 `http://127.0.0.1:4180/admin.html`）

## 1. 登录方式

后台用 GitHub 进入，支持两种方式：

### 1.1 个人访问令牌（PAT）—— 任意环境可用

1. 在 GitHub → Settings → Developer settings → Personal access tokens 创建一个令牌。
   - **本地模式**：令牌只用于服务端校验身份，任意有效令牌即可（推送使用本机 git 凭据）。
   - **静态模式**：需细粒度令牌授权本仓库 **Contents: Read and write**，或经典令牌勾选 `repo`。
2. 打开后台页面，在左侧「GitHub 登录」里粘贴令牌，点击「用令牌登录」。
   - 令牌框为空时点「用令牌登录」，或点「在本机浏览器打开 GitHub 创建令牌」，后台会在**本机默认浏览器**打开 GitHub 令牌页（`npm run admin` 通过 `/api/open-external` 唤起本机浏览器；纯静态站点则退化为新标签页）。

令牌默认只保存在当前标签页的 `sessionStorage`，关闭标签页即失效；勾选「记住登录（30 天，本浏览器自动登录）」后会存到同源 `localStorage`（键 `oag-admin-remember`，30 天过期），下次打开自动登录，点「退出」也会清掉。不会写入仓库或提交历史。

### 1.2 GitHub OAuth 设备码登录 —— 需要后台服务

浏览器直连 GitHub 的 OAuth 端点会被 CORS 拦截，因此设备码登录需要一个同源的后台服务做代理。`scripts/admin-server.js` 提供了这个代理（只代理设备码请求，不保存任何密钥或令牌）。

1. 在 GitHub → Settings → Developer settings → OAuth Apps → New OAuth App 创建一个应用：
   - Homepage URL 可填你的站点地址；
   - 在应用设置里勾选 **Enable Device Flow**；
   - 记下 **Client ID**（设备码流程不需要 Client Secret）。
2. 启动后台服务并注入 Client ID：

   ```bash
   # Windows PowerShell
   $env:OAG_GITHUB_CLIENT_ID="你的 Client ID"
   npm run admin
   # 默认打开 http://127.0.0.1:4180/admin.html
   ```

   ```bash
   # macOS / Linux
   OAG_GITHUB_CLIENT_ID=你的ClientID npm run admin
   ```

3. 页面右上角会显示「服务端模式 · OAuth 可用」，点击「使用 GitHub 登录」，按提示在 `https://github.com/login/device` 输入一次性代码即可。

> 部署在 GitHub Pages 上的纯静态站点没有后台服务，因此只能使用 PAT 登录；设备码登录适用于你自行运行/托管后台服务的场景。

## 2. 功能

「资产列表」按类型展示仓库现有资产，并可删除；「新增资产」按类型生成字段表单：

| 类型 | 目录 | 主文件 | 说明 |
| --- | --- | --- | --- |
| `agent` | `agents/` | `AGENT.md` | 智能体系统提示 |
| `subagent` | `subagents/` | `agent.md` | 含 name/description front matter |
| `skill` | `skills/` | `SKILL.md` | 可附加 `references/` 等文件 |
| `mcp` | `mcp/` | `mcp.json` | 必须是合法 JSON |
| `prompt` | `prompts/` | `PROMPT.md` | 可复用提示词 |

新增表单的字段：

- **名称**：kebab-case（小写字母、数字、`-` `.` `_`），同时作为资产目录名。
- **描述**：可选，写入 `asset.json` 的 `description`。
- **适用工具**：`claude` / `codex` / `opencode` 多选，留空表示不限制。
- **主文件内容**：该类型的主文件正文；`mcp` 需填写合法 JSON。
- **附加文件**：可选，逐条添加相对路径（如 `references/notes.md`）与内容。

系统会自动生成 `asset.json`（可在页面中实时预览），并把资产目录下的所有文件通过 Git Data API 合并为**一次提交**。删除时同样会一次性删除该资产目录下的全部文件。

## 3. 字段与校验

- `asset.json` 结构：`{ name, type, description?, tools?, files: [{ source }] }`
- `files[].source` 必须位于资产目录内，禁止 `..` 或绝对路径。
- `mcp` 的主文件必须是合法 JSON（例如 `{ "mcpServers": { ... } }`）。
- 若同类型同名资产已存在，新增会被拒绝，请先删除。
- `prompt` / `subagent` 这类扁平安装类型在 `oag` 中要求资产**只包含一个文件**（主文件）。

## 4. 安全说明

- PAT / OAuth 令牌只存在于浏览器会话（`sessionStorage`），不会提交到仓库。
- 后台不包含任何服务端密钥；`admin-server.js` 仅读取 `OAG_GITHUB_CLIENT_ID` 并转发设备码请求。
- 通过 `npm run admin` 运行时是**本地模式**：浏览器只与本地后台通信，后台直接读写本机仓库并 `git commit` + `git push`（使用本机已配置的 git 凭据），浏览器**完全不访问 api.github.com**，因此不受 CORS/网络限制影响；登录令牌只在服务端用于校验 GitHub 身份，不落盘。
- 建议使用**细粒度、仅限本仓库、Contents 读写**的令牌，最小化权限。
- 所有写入都可追溯：每次新增/删除都是一次独立提交，可在 GitHub 提交历史中审计。
- 本仓库同时是 skills-manager 的备份仓库：本地模式的提交会自动追加 `Skills-Manager-Protocol: 2` 尾注，避免被 skills-manager 判为旧客户端写入；本仓库已设 `pull.ff only`，不要用普通 `git merge`（会产生被 skills-manager 拦截的 line-level merge 提交）。

## 5. 故障排查

### 读取失败：Failed to fetch

浏览器直连 `https://api.github.com` 失败（CORS/代理拦截、隐私插件、内嵌浏览器限制等）。处理方式：

1. **改用本地模式后台**（推荐）：`npm run admin`，然后访问它打印的 `http://127.0.0.1:4180/admin.html`。
   - 本地模式下浏览器只和本地后台通信，后台直接读写本机仓库并 `git push`，完全不需要浏览器访问 api.github.com。
2. 确认 `npm run admin` 确实启动了（控制台会打印 `OAuth device flow` / `GitHub API proxy` 行，且端口 4180 在监听）。
3. 端口被占用时用 `PORT=4181 npm run admin` 换端口。
4. **GitHub Pages 纯静态站可加 Vercel 网关**：`admin-gateway/` 提供 `/api/github-proxy`（CORS 代理，修 Failed to fetch）和 `/api/oauth` + `/api/oauth/callback`（Login with GitHub 一键登录）。部署后在 `pages/admin-config.js` 填 `apiProxyUrl` / `oauthStartUrl`。详见 [admin-gateway/README.md](../admin-gateway/README.md)。

### 浏览器拦截弹窗 / 打不开 GitHub 令牌页

- 左侧常驻「GitHub 令牌创建页 ↗」链接与「复制链接」按钮，可手动打开。
- 用 `npm run admin` 运行时，点「打开 GitHub 创建令牌」会由后台唤起系统默认浏览器。

## 6. 环境变量

| 变量 | 用途 | 默认值 |
| --- | --- | --- |
| `OAG_GITHUB_CLIENT_ID` | 启用 OAuth 设备码登录 | 空（仅 PAT） |
| `PORT` | 后台服务端口 | `4180` |
| `HOST` | 后台服务监听地址 | `127.0.0.1` |
| `OAG_NO_OPEN` | 设为 `1` 时启动后台不自动打开浏览器 | 空（自动打开） |
| `OAG_REPO_ROOT` | 指定后台读写的仓库目录（本地模式） | 当前项目根目录 |
