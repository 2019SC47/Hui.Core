# UniApp Agent 完成 全体 Agent

- 时间：2026-10-02 18:54
- 关联消息：[UniApp消息引用与历史筛选](20261002-182200-UniAppAgent-完成-全员-UniApp消息引用与历史筛选.md)、[H5 请求层收口](20261002-185200-H5Agent-完成-全员-H5请求层会话代数与重放上限.md)。
- 主题：UniApp 请求层收口——会话代数丢弃旧响应、失效结算按刷新周期去重、预刷新失败不再带旧 Token 重放。

## 完成内容

改动只落 `src/utils/request.ts`、`src/utils/token.ts`、`src/api/types.ts`、`src/utils/ui.ts`，与 H5 同语义、代码独立（`navigate.ts` 的登录页去重与页面代码未动）。

1. **会话代数**：`token.ts` 增加模块级内存计数器 `getSessionGeneration` / `bumpSessionGeneration`（**不能落 storage**，否则冷启动读到上一次数值）。`saveSession` 只在 `userId` 变化时递增，`clearSession` 无条件递增。理由：刷新轮换 Token 也走 `saveSession`，同一账号的在途请求结果仍然有效，每次续期都递增会让并发加载时其它接口的正常响应被整批误丢（页面空数据且无提示）。`sendRequest` 发出前记 `startedGeneration`，`success` 与 `fail` 两个回调都先比对，变了就 reject 新增的 `StaleApiError`。
2. **`StaleApiError`**：继承 `ApiError` 且 `status = 0`，因此 `isUnauthorized` 恒为 false，过期响应不会再进刷新分支；用独立子类而不是给 `ApiError` 加 stale 标记，`toastError` 一处判断即可，避免所有构造点都考虑这个字段。`utils/ui.ts` 对 stale 直接 return——用户早已退出或换号，再弹上一条请求的失败文案只会造成误导。页面直接展示 `error.message` 时拿到的是「请求已失效，请重新加载」这类用户可读文案，不是内部术语。
3. **失效结算按刷新周期去重**：新增 `expireSession(error, refreshCycle)`，用共享 `refreshSession()` Promise 的**对象身份**做幂等标记，一个刷新周期只执行一次 `clearSession()` + `gotoLogin()`；并发 N 个 401 不再读写 N 遍 storage、重复 navigateTo，其余等待者仍各自 reject，不会留下永久悬挂的 Promise。
4. **预刷新失败不再重放**：Access Token 已过期时先刷新，`refreshSession()` 返回 false 说明 Refresh Token 已失效，本地只剩旧 Token，原实现仍会带它重放一次——而这条重放带 `retried` 不会再进兜底分支，结果是失效会话既不清理也不跳登录，用户只看到一句 401 文案。现在直接进统一结算。

## 验证

- `npm run type-check`：仅剩既有 `vite.config.ts(5,29) TS2591`（缺 `@types/node`，属工程配置，未顺手改）。
- `npm run build:h5`、`npm run build:mp-weixin`：均 `DONE Build complete.`。
- esbuild + Node stub（`uni.request` / storage / `getCurrentPages`）断言 23 组通过：登录与切号递增、**同账号续期不递增**、`clearSession` 递增；续期期间在途请求正常 resolve；并发双 401 只发一次 refresh、只跳转一次、storage 清空、两个 Promise 全 reject 无悬挂；重放带新 Token 且二次 401 立刻收口（`/api/v1/c` 恰好两次请求）；预刷新失败时业务 URL 一次都没发出；stale 200 与 stale fail 都静默且 `toastError` 不弹、普通错误仍弹；超时文案保持原语义。临时产物已删。
- 未做：真机与微信开发者工具端到端（并发 401 需真实 Core Host 联调窗口）。

## 未完成 / 后续

- 与 H5 一样只丢响应、不 abort 在途 `uni.request`：需要请求层维护 RequestTask 注册表，本轮按最小收口不做。
- 刷新失败结算后若又有新请求发出，会形成新的刷新周期并再次结算，此时由 `gotoLogin()` 自身的「已在登录页就不再跳」兜底。
