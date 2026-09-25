# PEMS 项目长期备忘

## 客户端选型

- Web/：门户 / 个人网站（用户原话"就个人网站而已"），纯 SPA 无 SEO 硬需求。栈：Vue3 + TS + Vite 6 + Pinia + Vue Router + Element Plus + Axios。Web/ 直接作工程根，不设子目录。
- AdminWeb：管理后台，优先级最高客户端，任务书在 docs/Agent任务-AdminWeb.md，参考项目是 D:\Project\Hui-Web（不是 hui-vue）。
- 接口调用模式（Web/ 共识）：按模块手写 API client，明确否决旧 hui-vue 的"接口元数据自动发现"（/api/action）与 window.api 全局黑盒。

## 前端协议对齐

- 请求层对齐 Core/docs/API基础约定.md：/api/v1 前缀、成功直接返回 DTO 无 Result 包装、错误按 HTTP 状态码 + ABP 错误模型/problem+json、提示带 X-Trace-Id、401 单飞刷新重放。
- 前端本地存储 Key 前缀统一 `pems:`（与 Core Prefixes 约定一致）。
- Core Host CORS 已允许 http://localhost:5173；Vite 代理默认目标 http://localhost:5000（.env.development 的 VITE_PROXY_TARGET）。
- Core Identity/OpenIddict 未完成：Web 的 src/api/modules/auth.ts 是 mock 边界，签名即最终形态。

## 本机环境坑（执行层）

- PowerShell 工具 stdout 被吞（Write-Host 不可见），bash shim 缺 coreutils（ls/tail/dirname 均不可用）。
- 可靠执行方式：bash 全路径调 node.exe，参数用 Windows 风格路径（C:/...），MSYS 的 /c/... 参数会被 node 误解析为 d:\c\...。
- npm 调用：node.exe + node_modules/npm/bin/npm-cli.js，先 cd 进工程目录，勿用 --prefix（会被环境解析错位）。
