# AdminWeb 开发进度

## 当前状态

基础工程骨架已搭建完毕，第一阶段基础能力全部闭环并通过类型检查与打包验证。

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
- [x] 基础页面：仪表盘首页、403、404、用户管理、角色管理、菜单树形表格。
- [x] 权限指令：`v-permission` 自定义指令与 `hasPermission` 函数鉴权。
- [x] 交付 `AdminWeb/README.md`。

## 下一步

- [ ] 对接 System 模块用户、角色、菜单与字典真实接口。
