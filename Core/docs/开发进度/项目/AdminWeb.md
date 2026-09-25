# 内部认证补充

AdminWeb 必须改用内部员工认证：账号密码预验证 → 选择组织 → 换正式 Token。Core 已实现，接口见 `docs/内部平台认证与员工接口对接.md`。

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
- [ ] 将后台登录由 `/api/v1/auth/login` 切换到 `/api/v1/internal/auth/prepare` + `/api/v1/internal/auth/login`。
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
- [x] **对接 Core 最新 Space 个人空间动态管理端 (`/api/v1/admin/space/...`)**：
  - 新增 `src/api/space.ts`：对接空间动态检索、违规下架删除、动态评论列表及评论删除接口，支持 `visibility=2` 仅好友可见范围。
  - 新增 `src/views/content/space/index.vue` 视图（九宫格多图画廊预览、可见性范围 Tag、互动点赞/评论数、抽屉式评论审查与违规清理）。
  - 在菜单体系中挂载“空间动态”管理路由（`/content/space`）。
- [x] **进入第三阶段：对接 Core 最新 Social 社交关系治理管理端 (`/api/v1/admin/social/...`)**：
  - 新增 `src/api/social.ts`：对接好友双向拓扑关系查询、管理员解除好友关系、好友申请记录全量审计接口。
  - 新增 `src/views/social/relation/index.vue` 视图：
    - Tab 1 好友关系拓扑网络：查看用户双方有向关系、好友备注、联系人分组与建立时间，支持管理员级联解除关系；
    - Tab 2 好友申请流转审计：按状态（待处理/已同意/已拒绝）及用户检索好友申请附言与处理时效。
  - 在菜单体系中挂载独立“社交管理”大类与“好友与关系”路由（`/social/relation`）。

- [x] **严格对齐 Core 最新 Job 定时调度管理端 (`/api/v1/admin/jobs/...`)**：
  - 新建 `src/api/job.ts`：严格对齐 `docs/Job接口对接.md`，支持 `code, name, jobClass, cron, args, enabled, lastRunAt, nextRunAt` 与运行日志 `fireId, startedAt, finishedAt, durationMs, success, message`。
  - 重构 `src/views/ops/job/index.vue`：支持任务编码、参数 JSON、启用/停用、立即执行 (`/run`) 及带成功/失败筛选的日志审计抽屉。
- [x] **进入第三阶段深化：对接 Core 最新 Chat 即时聊天治理管理端 (`/api/v1/admin/chat/...`)**：
  - 新建 `src/api/chat.ts`：对接私聊/群聊/聊天室会话列表、强制解散/下架会话、历史发言消息审计与违规消息一键删除。
  - 新建 `src/views/social/chat/index.vue` 视图：
    - 主表格：展示会话实体（私聊/群聊/聊天室）、成员数、消息数、最后发言与时间，支持解散会话；
    - 抽屉：会话消息流水审计（支持发言人/正文搜索、图片预览与违规消息一键移除）。
  - 在菜单体系中挂载“聊天与会话”治理路由（`/social/chat`）。

## 下一步

- [ ] 配合 Core 后端业务模块 API 与数据库实体上线，分批关闭 Mock 切入真实生产接口联调。
- [ ] 对接 Core 已上线的 Storage 管理接口；CloudDisk 为用户端独立模块，不与 Storage 管理表混用。
- [ ] 接入平台操作日志与安全审计跟踪模块 (`/admin/system/audit-logs`)。
