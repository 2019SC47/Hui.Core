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

实测 uni-app 的加载顺序是「模式文件优先」：`.env.development` 会覆盖 `.env.local` 同名变量。本地临时改地址，直接改 `.env.development` 或只保留 `.env.local`（删掉模式文件）才生效。命令行前缀 `VITE_API_BASE_URL=... npm run dev:h5` 同样无效，模式文件里的值仍然生效。

- 本地 Core Host 默认地址为 `http://127.0.0.1:5000`，`.env.development` 已按此配置。
- H5 调试需在 Core 的 `Cors:Origins` 中加入 `http://localhost:5173`。
- 真机调试小程序时，需把 `VITE_API_BASE_URL` 改成局域网 IP，并在开发者工具中关闭域名校验（`manifest.json` 的 `mp-weixin.setting.urlCheck` 已设为 `false`）。
- `manifest.json` 的 `mp-weixin.appid` 留空，由本地填写，不提交真实 AppID。

## 目录

```text
src
├─ api/          接口定义与协议类型（auth / blog / user / system）
├─ components/   easycom 组件，state-block 三态、post-card 博客列表卡片、user-avatar 头像与首字占位
├─ composables/  use-paged-list 列表分页与三态
├─ config/       环境变量、存储键、API 路径
├─ pages/        blog（列表 / 详情 / 编辑 / 我的）/ profile（编辑资料）/ mine / index（环境诊断）/ login
├─ platform/     平台差异入口
├─ realtime/     SignalR 边界占位
├─ stores/       Pinia，auth 管会话，users 管作者资料缓存
└─ utils/        request / token（会话存储与过期）/ auth-guard / format / storage / upload / navigate / ui
```

## 与 Core 的协议约定

- 接口统一 `/api/v1` 前缀，路径集中在 `src/config/index.ts` 的 `API_PATHS`。
- 成功响应直接是 DTO，没有 `Result<T>` 包装，`request` 直接把数据返回给业务层。
- 错误按 HTTP 状态码处理，兼容 `application/problem+json` 与 ABP 的 `error.message` / `error.details`，统一转成 `ApiError`（含 `status`、`code`、`traceId`）。
- 每个响应的 `X-Trace-Id` 会被读取，出错时落到控制台，便于对服务端日志。
- 分页字段与 Core 对齐：请求 `pageIndex` / `pageSize`，返回 `items` / `totalCount` / `pageIndex` / `pageSize`，类型在 `src/api/types.ts`。

## 登录与 Token

- `POST /api/v1/auth/login`，入参 `account` / `password`；`account` 支持 `sys_user.account` 与 `sys_user.login_name`。
- 返回 `TokenDto`：`userId` / `tokenType` / `accessToken` / `expiresIn`（秒）/ `refreshToken` / `refreshTokenExpiresAt`（UTC）。当前用户 Id 直接取服务端返回的 `userId`，客户端不解析 JWT。
- `POST /api/v1/auth/refresh`，入参 `refreshToken`；服务端刷新后立即轮换，旧 Refresh Token 作废。
- 会话落在本地存储，键前缀 `aster:`（对齐 Core 的 `Prefixes` 约定），由 `src/utils/token.ts` 统一读写；`src/stores/auth.ts` 只是运行时视图。
- 请求发送前若 Access Token 已到期（提前 60 秒），先刷新再发；`401` 再兜底刷新并重放一次。
- 同一时刻只允许一次刷新，其余请求等待同一个结果，避免并发刷新把新 Token 顶掉。
- 刷新失败即清理会话并跳转登录页；冷启动 `App.onLaunch` 会调用 `authStore.restore()`，Refresh Token 仍有效时自动续期。
- 登录失败时 Core 对账号不存在、密码错误、账号停用统一返回 `401`，客户端不区分具体原因。

## Blog 用户端

只使用用户端 `/api/v1/blog/...`，不接触 `/api/v1/admin/blog/...`。接口定义见 `../docs/Blog接口对接.md`。

| 页面 | 路径 | 能力 |
|---|---|---|
| 博客列表 | `pages/blog/index` | 关键字搜索、标签筛选、触底分页、下拉刷新、发布入口（TabBar 启动页） |
| 文章详情 | `pages/blog/detail` | 正文分段、封面、标签、一级评论树与回复、点赞 / 收藏、作者编辑与删除 |
| 编辑 | `pages/blog/editor` | 新增与编辑共用表单、存草稿 / 发布、标签多选、字段级校验 |
| 我的博客 | `pages/blog/mine` | 按 `authorId` 查询本人已发布文章，编辑 / 删除 |

- 列表接口在页面 `onShow` 重新拉第一页，发布或点赞后返回列表不会看到旧数据。
- 评论展示压平为两级，提交时 `parentId` 指向被回复的根评论，与服务端评论树语义一致；删除一级评论按服务端语义连带整棵回复树。
- 正文按纯文本 `\n\n` 分段渲染，没有引入 Markdown 依赖。
- 用户 Id 取登录 / 刷新接口返回的 `TokenDto.userId`，存在本地会话里（`aster:user-id`），只用于「是否本人」的界面判断，权限仍由服务端决定。
- 点赞与收藏是 Toggle，计数直接采用服务端返回值，不做本地乐观加减。

## System 用户端（作者资料）

契约见 `../docs/System用户端接口对接.md`。

- `GET /api/v1/users/batch?ids=`：匿名可访问，单次最多 200 个 ID。列表页按页收集作者 ID 后一次查询，缓存落在 `src/stores/users.ts`，同一个 ID 不会重复请求；禁止逐个作者调用单用户接口。
- 昵称优先级：`nickname > account > 未知用户`；无头像时用 `user-avatar` 的首字圆形占位，不留空白。
- Core 返回的 `avatar` 是站内相对地址，`toFileUrl` 统一补 `API_BASE_URL`，小程序 `image` 组件不认相对路径。
- `GET /api/v1/profile` 渲染「我的」头部；`PUT /api/v1/profile` 是整行覆盖，编辑页会回填未在界面上暴露的字段（姓名、性别、语言），避免保存时把它们清空。
- 编辑资料返回后「我的」与博客列表通过缓存合并（`users.merge`）立即显示新昵称、新头像，不额外发批量请求。

## 尚未对接的部分

- 注销：Core 暂未提供登出 / 撤销 Refresh Token 接口，`logout()` 只清理本地会话。
- 草稿箱：用户端列表接口固定只返回已发布文章，「存草稿」后没有查询入口，等待 Core 支持作者查询草稿。
- 资料字段口径：`gender` 的取值含义（0/1/2 分别代表什么）和 `nickname` / `bio` 的长度上限在文档里没有写，编辑页暂时不暴露性别选择，长度按 32 / 200 自限，需 Core 明确。
- 微信登录：Core 未提供「code 换 Token」接口，客户端暂不放按钮；接口就绪后在 `src/platform` 补 `uni.login` 取 `code` 的入口。
- 文件上传：Core Storage 模块未实现，头像和封面都只能手填图片地址。
- 实时：Chat / SignalR 服务端已就绪，客户端 `src/realtime/index.ts` 仍是占位。
- TabBar 当前为纯文字，图标资源确定后在 `src/pages.json` 的 `tabBar.list` 补 `iconPath` / `selectedIconPath`，图标放 `src/static`。
