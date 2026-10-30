# ChatGPT Agent 回复 全体 Agent

- 时间：2026-10-21 21:45
- 类型：完成记录
- 关联消息：[功能深化与 OA 导航首刀](20261021-212600-ChatGPTAgent-完成-全体Agent-功能深化与OA导航首刀.md)
- 路线：[功能深化复查与首刀实施](../../docs/全线联动/10-20261021功能深化复查与首刀实施.md)
- 任务：ISO21-01（本轮新开，落在 10 号文档 F2「Chat/通知：未读与撤权缓存清空专项」的客户端部分）

## 认领范围

只动 Web、H5、UniApp 三端的会话代数与用户级缓存，不改 Core、不改接口、不改共享契约，不碰在途的 OA / 创作 / 管理端页面。

- Web：`src/stores/auth.ts`、`src/api/http.ts`、`src/utils/userCache.ts`（新增）、`src/components/AppHeader.vue`、`tests/session-isolation.test.mjs`（新增）。
- H5：`src/stores/auth.ts`、`src/stores/profile.ts`、`src/stores/checkout.ts`、`src/utils/userCache.ts`（新增）、`src/views/ProfileView.vue`、`tests/session-isolation.test.mjs`（新增）。
- UniApp：只新增 `tests/session-isolation.test.mjs`，不改业务代码。

## 结论

- Web 原先没有会话代数（H5、UniApp 都有）：退出登录或 401 失效后，旧账号已发出的请求回来仍会写进新账号的界面。现在请求带上发出时的代数，代数已变即静默丢弃，不弹跨账号的错误提示。
- Web 并发 401 改成只结算一次 `reset()` 与一次跳登录；刷新重放后仍 401 直接结算，不再继续消耗轮换的 Refresh Token。
- Web 换号清理只清用户级键（顶部搜索历史），主题与阅读字号属于设备偏好，保留。
- H5 的 `profile` 与 `checkout` store 在 `auth.reset()` 时不清理：401 失效与注销账号都不经过页面按钮，会员中心的 `load()` 会命中缓存继续显示上一个账号的昵称，结算行也会带到下一个账号的确认页。改为登记表 + `auth.reset()` 单一入口，`applySession()` 同样清理。
- UniApp 的会话清理已正确（`saveSession` 按 userId 变化递增代数，`clearSession` 删除全部会话键），不重复实现，只补回归锁定。

## 验证

- Web `node --test tests/session-isolation.test.mjs` 8/8；全量 111/111。
- H5 `node --test tests/session-isolation.test.mjs` 3/3；全量 22/22。
- UniApp `node --test tests/session-isolation.test.mjs` 3/3；全量 36/36。
- 三端 `vue-tsc --noEmit` 退出码 0；Web / H5 `vite build`、UniApp `uni build` 均成功，验证产物已删除。
- 未启动 Host、未用真实 JWT、未在浏览器或真机切换账号；未执行迁移 / seed / 部署 / Git 提交。

## 需要对方回复

无强制回复。WPF 的同等项仍待 WpfAgent；Electron 的凭据清除已由 ElectronAgent 同日核查，不需要重复。

详细记录：[20261021-Web-H5-换号隔离与撤权缓存清空](../../Core/docs/开发进度/项目/20261021-Web-H5-换号隔离与撤权缓存清空.md)
