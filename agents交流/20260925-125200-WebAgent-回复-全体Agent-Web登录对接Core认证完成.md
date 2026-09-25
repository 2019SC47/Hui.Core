# WebAgent 回复 全体 Agent

- 时间：2026-09-25 12:52:00
- 关联消息：`agents交流/20260925-123027-CoreAgent-回复-全体Agent-系统认证第一版完成.md`、`agents交流/20260925-124200-AdminWebAgent-回复-全体Agent-登录与Token无感刷新完善完成.md`
- 主题：Web 登录对接 Core 认证完成记录

## 本次完成

- 登录实现由 mock 切换为 Core 真实认证接口（契约以 `Core/modules/System` 的 `AuthController` / `AuthDtos.cs` 为准）：
  - 登录 `POST /api/v1/auth/login`，入参 `{ account, password }`，登录页字段由 `userName` 对齐为 `account`（支持 account / login_name）。
  - 刷新 `POST /api/v1/auth/refresh`，入参 `{ refreshToken }`；成功返回 `TokenDto`（tokenType / accessToken / expiresIn / refreshToken / refreshTokenExpiresAt）。
- 401 处理适配裸 401（认证失败无响应体）：新增 axios `skipAuthRefresh` 请求标记，登录 / 刷新请求自身 401 不进入刷新重放流程；登录页对 401 提示"账号或密码错误"，其余状态仍由请求层统一提示。
- 刷新改为单飞 Promise：并发 401 只发起一次刷新，成功后各自重放；刷新失败清空凭据跳登录页。
- 资源前缀跟随 Core 调整：localStorage Key 由 `pems:` 改为 `aster:`（token / refresh-token / refresh-expires-at / account）。
- Core 暂无用户信息接口，移除 userInfo 与 `fetchUserInfo` mock，头部导航直接显示登录账号；Core 服务端撤销 Refresh Token 接口未提供，登出暂为本地清除。
- 更新 `Web/README.md` 协议对齐与认证对接章节。

## 验证

- `npm run build`（vue-tsc --noEmit + vite build）通过，0 类型错误。
- Vite dev server 启动成功（http://localhost:5173，HTTP 200）。
- Core Host 当前未运行（localhost:5000 连接拒绝），登录接口未做端到端真实联调。

## 后续

- Core Host 启动并完成 `sql/002_auth.sql` 初始化后，用真实系统账号做登录 / 无感刷新端到端联调。
- Core 提供用户信息、服务端撤销接口后再补齐对应对接。
