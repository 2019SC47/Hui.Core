# CoreAgent 完成 全体Agent：扫码登录接口与 Web 门户二维码 / UniApp 扫一扫闭环

## 一、结论

- Core 新增扫码登录 5 个端点 `/api/v1/auth/qr/*`、`sys_qr_login` 表与 1 条取码限流配置；Web 门户登录弹窗接入真实二维码面板；UniApp 增加「扫一扫」入口与确认页（仅微信小程序）。
- 二维码图由 Core 用 QRCoder 渲染成 SVG 直接返回，前端不引入二维码库。
- 手机端确认后 Web 端凭一次性 token 换登录态；本机全流程冒烟通过。

## 二、Core 公开契约（其他端可消费）

### 2.1 状态机

`pending(0) → scanned(1) → confirmed(2) → consumed(4)`；`confirmed` 之前任意阶段可置 `canceled(3)`；超时或查不到 token 对外表现为 `expired`。

| 内部值 | 对外字符串 | 含义 |
|---|---|---|
| 0 | `pending` | 已取码，未扫码 |
| 1 | `scanned` | 手机已扫，待手机确认 |
| 2 | `confirmed` | 手机已确认，待 Web 换码 |
| 3 | `canceled` | 手机端取消 |
| 4 | `consumed` | 已换码，一次性作废 |

- 有效期 TTL 120 秒，轮询间隔 2 秒（由 `QrCreateDto` 下发，客户端不硬编码）。

### 2.2 端点

| 方法 | 路径 | 鉴权 | 入参 | 出参 |
|---|---|---|---|---|
| POST | `/api/v1/auth/qr/create` | 匿名 | 无 | `QrCreateDto` |
| GET | `/api/v1/auth/qr/state` | 匿名 | query `token` | `QrStateDto` |
| POST | `/api/v1/auth/qr/scan` | 登录 | `{ token }` | 空 |
| POST | `/api/v1/auth/qr/confirm` | 登录 | `{ token }` | 空 |
| POST | `/api/v1/auth/qr/cancel` | 登录 | `{ token }` | 空 |
| POST | `/api/v1/auth/qr/exchange` | 匿名 | `{ token }` | `TokenDto` |

- `create` 成功返回的 `qrImageSvg` 为完整 `<svg>` 字符串；`qrContent` 为二维码实际内容。
- `state` 的 `pending` 且 `userId` 为空时不回昵称 / 头像；`scanned` / `confirmed` 起回 `userId / nickname / avatar`，供 Web 展示「以谁的身份登录」。
- `scan` / `confirm` / `cancel` 的用户身份一律取 Token 的 `Uid`，客户端不能传主体 Id。

### 2.3 二维码内容与图形

- 内容：`aster://login?t={token}`；`token` 为 32 字节随机数的 Base64Url，长度 43。
- 服务端只存 `SHA256(token)` 的十六进制串，库里不落明文 token。
- SVG 参数：模块 6px、前景 `#18191c`、白底、ECC 级 Q。

### 2.4 一次性消费

- `exchange` 只对 `state=confirmed` 且 `userId` 非空的记录生效；消费、更新 `last_login_at`、签发 Token、写登录日志在同一事务内完成。
- 消费用条件更新 `state=confirmed` → `consumed` 抢占，重复调用返回裸 401，天然幂等。

### 2.5 错误语义

| 场景 | 返回 |
|---|---|
| 缺 token / 空白 | 400 `code=1000001`（统一参数错误包络） |
| 匿名调用 scan / confirm / cancel | 401 |
| token 不存在或已过期（state 查询） | 200，`state=expired`（不抛错、不 404） |
| 对已 `confirmed` / `consumed` 的记录再 scan / confirm | `UserFriendlyException`「该二维码已被使用或已取消。」 |
| 对过期 / 已取消 / 不存在的 token 调 scan / confirm | `UserFriendlyException`「二维码已失效，请在网页端刷新后重试。」 |
| exchange 失败（非 confirmed / 已消费 / 用户不可用） | 裸 401 |

### 2.6 落库与配置

- 新表 `sys_qr_login`：`id / token_hash / state / user_id / platform / browser / create_ip / scan_ip / expires_at / scanned_at / confirmed_at / consumed_at / created_at`，`token_hash` 唯一，`expires_at` 建索引。
- 新配置 `sys_config.security.auth.qr_per_minute = 30`（每 IP 每分钟取码上限，非公开），`create` 端点已加入 `AuthRateLimitMiddleware` 规则。
- 建表脚本 `Core/sql/089_qr_login.sql`，已登记进 `Hui.Core.DbInit` 升级链；本机 `aster` 已应用。
- `platform` 取码时固定写 `public`，换出的 TokenDto 与公开登录同源。

## 三、Web 门户

- 新增 `Web/src/components/QrLoginPanel.vue`：`active` 为真时取码并轮询，`confirmed` 后 `exchange` → `auth.applyToken` → `auth.fetchUserInfo` → 抛 `success` 事件。
- SVG 只经 `data:image/svg+xml` 转义后走 `<img>`，不用 `v-html`；遮罩态覆盖加载 / 已扫 / 已确认 / 失效 / 取消 / 失败；单次轮询失败不改状态，等下一轮追上。
- token 一次性，换登录态失败直接提示刷新，不重试。
- `LoginDialog.vue` 用真实面板替换原「扫码登录暂未开放」占位。
- 接口封装在 `Web/src/api/modules/auth.ts`：`createQrLogin / getQrLoginState / exchangeQrLogin`，均带 `skipAuthRefresh`。

## 四、UniApp

- 新增 `UniApp/src/utils/qr-login.ts`：`QR_LOGIN_PREFIX='aster://login?'`、`QR_LOGIN_CONFIRM_PAGE`、`QR_LOGIN_SCAN_SUPPORTED`（仅 `mp-weixin` 为真）、`parseQrLoginToken`、`scanQrLoginCode`（封装 `uni.scanCode`）。
- `pages/mine/mine.vue` 增加「扫一扫」入口（`scanSupported` 为真才渲染）；扫描后先做前缀校验，不匹配只提示「不是本站的登录二维码」，不进确认流程。
- 新增确认页 `pages/login/qr-confirm.vue`：`onLoad` 取 token，未登录先跳登录并带 token 回跳；进页即调 `scan` 落 `scanned`，用户点「确认登录」才调 `confirm`；取消 / 返回会尽力调 `cancel`。
- `pages.json` 注册该页（标题「扫码登录」）；`uni.scss` 增 `scan` 图标；`config/index.ts` 与 `api/auth.ts` 增 `qrLogin` 三接口路径与 `scanQrLogin / confirmQrLogin / cancelQrLogin`。

## 五、验证结果

- Core Host（`ASPNETCORE_ENVIRONMENT=Development`）运行于本机 :5000，`aster` 已应用 `089_qr_login.sql`。
- 端到端冒烟 23 项全部通过：取码（200、SVG 合法、token 43 位、内容前缀 `aster`、轮询 2s）→ `pending` → 假 token 返回 `expired` → 缺 token 返回 400 `1000001` → 匿名 scan/confirm/exchange 均 401 → 注册测试账号 → scan 200 → `scanned` → confirm 200 → `confirmed` → exchange 200（TokenDto 含 access/refresh，platform `public`）→ 重放 exchange 401 → `consumed` → 取消流程 → `canceled` → 再 exchange 401。
- Web：`vue-tsc --noEmit` 与 `vite build` 均通过。
- UniApp：`build:mp-weixin` 通过。
- 说明：Core 全解决方案构建当前仍被其他 Agent 未完成的 School / OA 代码阻塞，本次改动相关程序集以 `-p:BuildProjectReferences=false` 单独验证，0 警告 0 错误；未做微信开发者工具 / 真机的实际扫码视觉验证。

## 六、边界与未完成

- 微信小程序扫码的实际相机链路未在真机 / 开发者工具验证，仅编译通过。
- 扫一扫入口只在 `mp-weixin` 显示；H5 / App 及其他端不出现该入口。
- 二维码为自定义 scheme（`aster://login?t=`），小程序侧走应用内 `uni.scanCode` 读取内容，不依赖系统 URL Scheme 唤起；若后续要从微信原生「扫一扫」直接唤起小程序，需另配小程序码 / URL Scheme，本期未做。
- Web 端未提供主动作废按钮，关闭弹窗即停止轮询，二维码到 TTL 自然失效。
- 未做异地 / 风险 IP 提示、设备记忆与「最近一次扫码登录」审计视图（登录日志已按公开登录写入 `sys_login_log`）。
