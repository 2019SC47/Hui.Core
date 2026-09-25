# PEMS AdminWeb 管理后台

基于 Vue 3 + TypeScript + Vite + Pinia + Vue Router + Element Plus 搭建的现代化企业级中后台基础框架。

## 技术栈

- **框架**：Vue 3.5+ (Composition API + `<script setup>`)
- **语言**：TypeScript 5.7+
- **构建工具**：Vite 6+
- **UI 组件库**：Element Plus 2.9+ / `@element-plus/icons-vue`
- **状态管理**：Pinia 2.3+
- **路由管理**：Vue Router 4.5+
- **网络请求**：Axios 1.7+ (精准对接 Core 的 `/api/v1` 规约)
- **样式**：Sass + 原生 CSS 变量 + Normalize.css
- **包管理器**：`yarn`

## 运行与构建

### 1. 安装依赖
```bash
yarn install
```

### 2. 启动本地开发服务
```bash
yarn dev
```
启动后访问 `http://localhost:3000`。

### 3. 构建生产包与类型检查
```bash
yarn build
```

### 4. 本地预览生产包
```bash
yarn preview
```

## 功能与基础设施完成情况

1. **环境与代理配置**：
   - 支持 `.env.development` 与 `.env.production`。
   - `VITE_USE_MOCK=true` 时提供独立本地调试模式，支持无后端运行；设为 `false` 时通过 Vite Proxy 自动代理到 Core 接口 (`http://localhost:5000`)。
2. **网络请求层 (`src/utils/request.ts`)**：
   - 对齐 Core API 规约（成功直接返回 DTO / 分页数据，无额外统一包装）。
   - 自动在请求头注入 `Authorization: Bearer <Token>`。
   - 自动捕获后端响应头 `X-Trace-Id`，方便排查定位。
   - 解析 ABP `ProblemDetails` 与字段级验证错误并进行统一友好弹窗。
3. **主布局 Layout (`src/layout/`)**：
   - 现代深色侧边栏（Logo、折叠/展开、递归菜单渲染）。
   - 顶部 Header（面包屑导航、全屏切换、用户下拉、退出登录）。
   - 动态标签栏 Tabs（激活高亮、关闭当前、关闭其他、关闭全部、固定首页）。
   - 内容视窗 AppMain（路由切换动画、`keep-alive` 页面缓存）。
4. **路由与鉴权 (`src/router/`)**：
   - 路由守卫与 NProgress 加载进度条。
   - 未登录拦截与白名单重定向。
   - 动态路由挂载机制（从后端/Mock 菜单树递归生成并挂载到 Layout）。
   - 403 / 404 错误页。
5. **用户与权限**：
   - 登录页（支持用户名密码验证、记住账号、一键填充快捷测试账号）。
   - 权限自定义指令 `v-permission` 与函数鉴权 `userStore.hasPermission`。
   - 业务样板页面：用户管理（分页、查询、权限按钮）、角色管理、菜单树形表格。
