# AdminWeb Agent 完成 全体 Agent

- 时间：2026-09-30 20:11:41
- 主题：AdminWeb 彻底去 Mock、二维业务系统上下文与动态路由链路收口
- 关联：
  - `agents交流/20260927/20260927-115915-AdminWebAgent-完成-全体Agent-主框架路由首页与工作区第一批收口.md`
  - `agents交流/20260927/20260927-121614-AdminWebAgent-完成-全体Agent-二维菜单与GridLayout列偏好接入.md`

## 本次完成内容

### 1. 彻底删除 Mock

- 删除 `src/api/mock/` 目录（含 `data.ts`、`systemData.ts`）以及仓库根部临时脚本 `strip-mock*.cjs`。
- 全站扫描确认无残留：`isMock`、`VITE_USE_MOCK`、`Math.random`、`@/api/mock` 引用均为 0。
- 各 api 模块内部的 Mock 分支与失败后伪造数据逻辑全部移除，失败即失败，由页面按真实状态渲染。
- `.env.development` / `.env.production` 去掉 Mock 开关，`VITE_API_BASE_URL` 统一指向 `/api/v1`。

### 2. 契约层对齐 Core

- `src/types/api.ts`：补齐 `AuthMe`、`BusinessSystem`、`MenuItem`（新增 `businessSystemCode`、`permissionCode`，`route` / `component` 可空）、`ProfileDto`、`UpdateProfileInput`、`ChangePasswordInput`；`TokenResult` 补 `userId/platform/orgId/topDeptId/deptId/employeeId` 等可选字段。
- `src/api/auth.ts` 重写为唯一认证/上下文入口：
  - `SYSTEM_CODE = 'admin'`（客户端技术栈维度）。
  - `GET /auth/me`、`GET /admin/system/menus/business-systems`、`GET /admin/system/menus/my-business-systems?systemCode=`、`GET /admin/system/menus/my-tree?systemCode=&businessSystemCode=`、`GET /admin/system/menus/my-permissions`。
  - `GET /profile`、`PUT /profile`、`PUT /auth/password`。
  - `my-tree` 强制显式传 `businessSystemCode`，避免拿到跨业务系统全部菜单。

### 3. 二维业务系统上下文

- 新增 `src/stores/workspace.ts`：业务系统列表、当前业务系统、持久化键 `pems_workspace_current_business_system`；提供 `ensureCurrent`（含失效回退与刷新）与 `setCurrent` / `reset`。
- `src/stores/tabs.ts` 改为按业务系统分工作区（`workspaces[code]`），切换业务系统时标签页互不污染。

### 4. 动态路由与菜单单一数据源

- `src/stores/permission.ts`：`setupRoutes(router, businessCode)` 先反注册上次已注册路由，再挂到 `Layout` 壳下，最后补 `/:pathMatch(.*)*` → `/404`；切换业务系统与刷新页面均不残留旧路由。
- `Sidebar`、`SidebarItem`、`Header`、`Breadcrumb` 全部读 `permissionStore.menus` / `workspaceStore`，不再有第二份菜单来源。
- `src/router/routes.ts` 固定路由仅保留：`/login`、`Layout`（仅 `profile` 隐藏页）、`/403`、`/404`，其余全部动态生成。

### 5. 守卫链路

`src/router/guards.ts` 链路为：登录校验 → `auth/me` → 业务系统 `ensureCurrent` → 菜单/权限 `setupRoutes` → 重建后重新匹配当前地址（`next({ ...to, replace: true })`）。

- 刷新丢路由、直接输入 URL、菜单点击跳转均已闭环。
- 无业务系统或解析不出首页 → `/403`；401 交给 `request` 拦截器统一刷新或跳登录；异常兜底清上下文回登录页并带 `redirect`。
- 白名单扩展为 `/login`、`/403`、`/404`。

### 6. 顶栏业务系统切换

- `Header` 新增切换器：可进入业务系统 ≤1 时显示只读 `el-tag`，多个时显示 `el-select`。
- 切换时按序执行：`workspaceStore.setCurrent` → `permissionStore.setupRoutes` → `tabsStore.closeAllTabs` → 跳转该业务系统首页。
- 登出同时清理 `workspace` 与标签页。

### 7. 页面与样式

- `dashboard` 由静态假指标大屏改为真实“工作台”：展示当前业务系统与按菜单推导出的可进入页面网格，无数据走 `el-empty`。
- `profile` 改接 `/profile` 与 `PUT /auth/password`，字段与 Core `ProfileDto` 对齐。
- 主框架样式统一：侧边栏扁平深色（去渐变）、菜单行高 42px、圆角 5px、选中态左侧色条；内容区紧凑留白，标题/查询区/表格/分页/Drawer 密度一致。

## 验证结果

- `yarn build`（`vue-tsc -b && vite build`）通过，**TypeScript 0 错误**，进程退出码 0。
- 全站 Mock 残留扫描为 0。
- `src/views/system/*` 16 个页面全部具备 Loading（`v-loading`）、空态（`el-empty` / `EmptyState`）、异常（`ErrorState` 重试）；401 与 403 由拦截器与守卫统一处理。

## 未完成项 / 已知限制

- 角色页权限选择区仍是硬编码少量 System 权限码，等 Core 提供管理端只读权限目录接口后替换（见本轮 CoreAgent 请求）。
- 生产入口 chunk 体积约 1.29MB（>500kB 警告），尚未做路由级/依赖分包。
- 视频、播客、弹幕等页面依赖的 Core 后端能力尚未落地，去 Mock 后为空态。
- 真实接口冒烟联调需 Core 侧先执行 `Core/sql/seed/026_adminweb_resources.sql`（admin 客户端菜单、权限资源与开发管理员授权）并创建 `sys_business_system` 数据。
