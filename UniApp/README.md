# UniApp

Hui 的 UniApp 客户端。微信小程序优先，保留 H5 构建。

技术栈：UniApp（Vue 3）+ TypeScript + Vite + Pinia。

开发任务见 `../docs/Agent任务-UniApp.md`。

## 环境要求

- Node 18 以上（Vite 5 限制）。本机通过 `nvm use 22.14.0` 切换。
- 微信小程序调试需要微信开发者工具，导入 `dist/dev/mp-weixin` 或 `dist/build/mp-weixin`。

```bash
npm install
```

## 命令

| 命令 | 说明 |
|---|---|
| `npm run dev:mp-weixin` | 微信小程序开发构建，产物在 `dist/dev/mp-weixin` |
| `npm run dev:h5` | H5 开发服务，默认 `http://localhost:5173` |
| `npm run build:mp-weixin` | 微信小程序生产构建（读取 `.env.production`） |
| `npm run build:mp-weixin:test` | 微信小程序测试构建（读取 `.env.test`） |
| `npm run build:h5` | H5 生产构建 |
| `npm run type-check` | `vue-tsc` 类型检查 |

## 环境配置

API 地址通过 Vite 环境变量注入，只有 `VITE_` 前缀会进入客户端代码。

| 文件 | 用途 |
|---|---|
| `.env.example` | 模板，只有假值 |
| `.env.development` | `dev:*` 默认使用 |
| `.env.test` | `build --mode test` 使用 |
| `.env.production` | `build` 默认使用 |
| `.env.local` | 本地私有覆盖，已忽略 |

仓库根 `.gitignore` 全局忽略 `.env` 与 `.env.*`，`UniApp/.gitignore` 单独放行上面四个非敏感的构建环境文件。

实测 uni-app 的加载顺序是「模式文件优先」：`.env.development` 会覆盖 `.env.local` 同名变量。本地临时改地址，直接改 `.env.development` 或只保留 `.env.local`（删掉模式文件）才生效。

- 本地 Core Host 默认地址为 `http://127.0.0.1:5000`，`.env.development` 已按此配置。
- H5 调试需在 Core 的 `Cors:Origins` 中加入 `http://localhost:5173`。
- 真机调试小程序时，需把 `VITE_API_BASE_URL` 改成局域网 IP，并在开发者工具中关闭域名校验（`manifest.json` 的 `mp-weixin.setting.urlCheck` 已设为 `false`）。
- `manifest.json` 的 `mp-weixin.appid` 留空，由本地填写，不提交真实 AppID。

## 目录

```text
src
├─ api/          接口定义与协议类型
├─ components/   easycom 组件，state-block 提供 loading / empty / error 三态
├─ config/       环境变量、存储键、API 路径
├─ pages/        index（探活）/ mine（会话与 Token）/ login
├─ platform/     平台差异入口
├─ realtime/     SignalR 边界占位
├─ stores/       Pinia，auth 管会话
└─ utils/        request / token（会话存储与过期）/ storage / upload / navigate / ui
```

## 与 Core 的协议约定

- 接口统一 `/api/v1` 前缀，路径集中在 `src/config/index.ts` 的 `API_PATHS`。
- 成功响应直接是 DTO，没有 `Result<T>` 包装，`request` 直接把数据返回给业务层。
- 错误按 HTTP 状态码处理，兼容 `application/problem+json` 与 ABP 的 `error.message` / `error.details`，统一转成 `ApiError`（含 `status`、`code`、`traceId`）。
- 每个响应的 `X-Trace-Id` 会被读取，出错时落到控制台，便于对服务端日志。
- 分页字段与 Core 对齐：请求 `pageIndex` / `pageSize`，返回 `items` / `totalCount` / `pageIndex` / `pageSize`，类型在 `src/api/types.ts`。

## 登录与 Token

- `POST /api/v1/auth/login`，入参 `account` / `password`；`account` 支持 `sys_user.account` 与 `sys_user.login_name`。
- 返回 `TokenDto`：`tokenType` / `accessToken` / `expiresIn`（秒）/ `refreshToken` / `refreshTokenExpiresAt`（UTC）。
- `POST /api/v1/auth/refresh`，入参 `refreshToken`；服务端刷新后立即轮换，旧 Refresh Token 作废。
- 会话落在本地存储，键前缀 `aster:`（对齐 Core 的 `Prefixes` 约定），由 `src/utils/token.ts` 统一读写；`src/stores/auth.ts` 只是运行时视图。
- 请求发送前若 Access Token 已到期（提前 60 秒），先刷新再发；`401` 再兜底刷新并重放一次。
- 同一时刻只允许一次刷新，其余请求等待同一个结果，避免并发刷新把新 Token 顶掉。
- 刷新失败即清理会话并跳转登录页；冷启动 `App.onLaunch` 会调用 `authStore.restore()`，Refresh Token 仍有效时自动续期。
- 登录失败时 Core 对账号不存在、密码错误、账号停用统一返回 `401`，客户端不区分具体原因。

## 尚未对接的部分

- 注销：Core 暂未提供登出 / 撤销 Refresh Token 接口，`logout()` 只清理本地会话。
- 用户资料：Core 的用户、角色、菜单 CRUD 未实现，「我的」页面只展示登录账号与 Token 有效期，不伪造用户信息接口。
- 微信登录：Core 未提供「code 换 Token」接口，客户端暂不放按钮；接口就绪后在 `src/platform` 补 `uni.login` 取 `code` 的入口。
- 文件上传：Core Storage 模块未实现，`API_PATHS.upload` 与 `uploadFile` 返回结构待定。
- 实时：`src/realtime/index.ts` 只保留接口，不引入 SignalR 依赖。
- TabBar 当前为纯文字，图标资源确定后在 `src/pages.json` 的 `tabBar.list` 补 `iconPath` / `selectedIconPath`，图标放 `src/static`。
