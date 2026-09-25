# AdminWeb 开发进度

## 当前状态

现代中后台基础工程与核心管理能力已全面落地。
已完成对老版本 `Hui-Web` 的深度业务功能比对提炼，全面对齐 Core 管理端统一接口收口规范（`/api/v1/admin/...`），并完成个人资料中心、用户重置密码、Quartz 执行历史日志追踪以及 Blog/Forum 契约化演进。

详细开发路线规划参见：[`docs/开发路线-AdminWeb.md`](file:///d:/Project/PEMS/docs/开发路线-AdminWeb.md)。

## 第一阶段完成项

- [x] 基于 Yarn 建立 Vue 3.5 + TypeScript + Vite 6 + Pinia + Vue Router + Element Plus 初始工程。
- [x] 配置环境变量与 Vite 代理，支持独立 Mock 模式与真实 Core API 代理切换。
- [x] 封装 Axios 请求层：对齐 Core `/api/v1` 规约、无冗余 Result 包装、捕获 `X-Trace-Id`、解析 ABP 异常、Token 注入与 401 路由拦截。
- [x] 建立 Pinia 状态管理：`auth`、`user`、`app`、`tabs`、`permission`。
- [x] 建立路由与守卫：白名单、NProgress 进度条、登录校验、从菜单树递归解析并动态挂载路由。
- [x] 建立主 Layout：左侧深色折叠菜单、顶部面包屑、全屏切换、用户下拉操作、多标签页 Tabs 与 KeepAlive 视图缓存。
- [x] 登录页面：现代质感渐变背景、表单验证、记住账号、快速填充测试账号。
- [x] 对齐 Core 最新认证规范（LoginInput / TokenDto，对接 `/api/v1/auth/login` 与 `/api/v1/auth/refresh`）。
- [x] 实现双 Token 无感自动刷新机制（Silent Refresh Token）与并发重放队列。
- [x] 落地 `docs/UI设计规范.md` 规范：高信息密度、克制层级、无卡片墙、状态完备。
- [x] 对齐 `docs/AdminWeb-System接口对接.md` 契约，完成 System 模块全套前端开发与 Mock 闭环。
- [x] **适配多系统菜单架构 (`systemCode`)**：
  - 接口对接 `GET /api/v1/admin/system/menus/systems`、`/admin/system/menus/my-tree?systemCode=Admin` 与 `/admin/system/menus/tree`。
  - 菜单管理视图支持按系统切换维护（AdminWeb / ExtJS / H5 / UniApp 菜单独立树形管理）。
- [x] **对齐 Core 最新管理端统一前缀规范 (`/api/v1/admin/...`)**：
  - System 模块路径全面切至 `/admin/system/*`。
  - Ops 模块路径全面切至 `/admin/ops/*`。
  - Content 模块路径全面切至 `/admin/blog/*`。
- [x] **老版 Hui-Web 业务功能提炼与现代化重构落地**：
  - **用户密码管理闭环**：
    - 管理员端：用户列表新增“重置密码”弹窗对话框（支持自定义新密码或一键重置为默认强密码）。
    - 个人安全端：新增独立个人资料中心与改密视图（`/profile`），Header 用户下拉菜单一键直达，支持个人基本信息维护与旧密校验改密。
  - **Quartz 调度作业深度增强**：
    - 增加累计运行次数展示 (`totalRunCount`)。
    - 增加抽屉式“执行历史日志 (`Job Logs`)”，实时查看作业执行耗时 (ms)、触发模式（Cron/Manual）、执行结果状态及异常堆栈详情。
  - **博客与论坛管理接口对齐**：
    - 新增独立 `src/api/blog.ts`（严格对齐 `docs/Blog接口对接.md` 管理端）。
    - 新增独立 `src/api/forum.ts`（严格对齐 `docs/Forum接口对接.md` 管理端）。

## 下一步

- [ ] 配合 Core 后端业务模块 API 与数据库实体上线，分批关闭 Mock 切入真实生产接口联调。
- [ ] 接入平台操作日志与安全审计跟踪模块 (`/admin/system/audit-logs`)。
