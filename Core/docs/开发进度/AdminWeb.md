# AdminWeb 开发进度

## 当前状态

基础工程骨架已搭建完毕。
当前正在执行 **系统管理模块全面完善** 任务，详细方案与执行清单参见：[`AdminWeb-系统管理完善规划.md`](file:///d:/Project/PEMS/Core/docs/开发进度/AdminWeb-系统管理完善规划.md)。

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
- [x] **接入第二阶段内容管理模块 (Content)**：
  - 文章与帖子管理 (`/content/post`)：支持博客/论坛类型切换、封面预览、阅读/点赞/评论互动统计、发布状态流转、抽屉编辑。
  - 标签与分类管理 (`/content/tag`)：颜色标识、关联内容数统计、色值选择。
  - 评论审核与管理 (`/content/comment`)：文章互动回复审查、违规屏蔽与恢复。
- [x] **接入第四阶段平台运维模块 (Ops - Quartz)**：
  - 定时作业任务监控 (`/ops/job`)：Cron 周期调度、执行状态流转、手动立即触发、暂停/恢复作业。
- [x] 交付 `AdminWeb/README.md` 与规划文档。

## 下一步

- [ ] 配合 Core 后端业务模块 API 与数据库实体上线，分批关闭 Mock 切入真实生产接口联调。
