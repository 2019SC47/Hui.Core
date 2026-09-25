# PEMS 项目长期备忘

## 客户端选型

- Web/：门户 / 个人网站（用户原话"就个人网站而已"），纯 SPA 无 SEO 硬需求。栈：Vue3 + TS + Vite 6 + Pinia + Vue Router + Element Plus + Axios。Web/ 直接作工程根，不设子目录。
- AdminWeb：管理后台，优先级最高客户端，任务书在 docs/Agent任务-AdminWeb.md，参考项目是 D:\Project\Hui-Web（不是 hui-vue）。
- 接口调用模式（Web/ 共识）：按模块手写 API client，明确否决旧 hui-vue 的"接口元数据自动发现"（/api/action）与 window.api 全局黑盒。

## 前端协议对齐

- 请求层对齐 Core/docs/API基础约定.md：/api/v1 前缀、成功直接返回 DTO 无 Result 包装、错误按 HTTP 状态码 + ABP 错误模型/problem+json、提示带 X-Trace-Id、401 单飞刷新重放。
- 认证接口（Core 系统认证第一版，契约见 Core/modules/System AuthController/AuthDtos）：POST /api/v1/auth/login {account,password}、POST /api/v1/auth/refresh {refreshToken}，成功返回 TokenDto，失败裸 401 无响应体；刷新即轮换。Web 侧用 axios skipAuthRefresh 标记避免认证接口自身 401 进刷新流程。
- 前端本地存储 Key 前缀统一 `aster:`（2026-09-25 Core 由 pems 改回 aster，Web 已同步）。
- Core Host CORS 已允许 http://localhost:5173；Vite 代理默认目标 http://localhost:5000（.env.development 的 VITE_PROXY_TARGET，Core Host 未运行时登录不可联调）。
- Core 暂无用户信息接口与服务端撤销 Refresh Token 接口：Web 登出仅本地清除，头部显示登录账号。

## Web 门户视觉风格（B 站改版，2026-09-25）

- 主色粉 #fb7299：在 index.css :root 覆盖 Element Plus CSS 变量实现；文字 #18191c/#9499a0、分割线 #e3e5e7、页面底 #f1f2f3、内容宽 1400px。
- 门户内容全部来自本地 mock（src/mock/portal.ts + types/portal.ts）；封面用本地 SVG data URI，禁用 picsum.photos 类外链（国内不可达整页裂图）。
- 登录：顶栏弹窗（LoginDialog）与 /login 独立页共用 LoginPanel，均走真实 auth.login；改版时 auth store / http.ts 保持零改动。

## 本机环境坑（执行层）

- PowerShell 工具 stdout 被吞（Write-Host 不可见），bash shim 缺 coreutils（ls/tail/dirname 均不可用）。
- 可靠执行方式：bash 全路径调 node.exe，参数用 Windows 风格路径（C:/...），MSYS 的 /c/... 参数会被 node 误解析为 d:\c\...。
- npm 调用：node.exe + node_modules/npm/bin/npm-cli.js，先 cd 进工程目录，勿用 --prefix（会被环境解析错位）。
- 同一文件的多个 Edit 并行发会互相覆盖（各自基于旧内容写回，结果只有最后一个生效），必须串行执行。
