# Web

PEMS 门户 / 个人网站前端。纯 SPA，无 SEO 硬需求。

## 技术栈

- Vue 3 + TypeScript + Vite
- Pinia + Vue Router
- Element Plus
- Axios

## 启动

```bash
npm install
npm run dev      # 开发，端口 5173
npm run build    # 类型检查 + 构建
npm run preview
```

Node 版本要求 22+。

## 环境与代理

- `.env.development`：`VITE_API_BASE=/api`，`VITE_PROXY_TARGET` 指向 Core 主 Host 地址（默认 `http://localhost:5000`，按实际启动端口调整）。
- 开发环境 `/api` 由 Vite 代理转发到 Core Host，避免跨域；Core 的 CORS 已允许 `http://localhost:5173`。
- 生产环境由 Nginx 反向代理 `/api`。

## 目录

```
src/
  api/        # axios 实例与拦截器（http.ts）+ 按模块 client（modules/）
  stores/     # pinia：auth
  router/     # 路由表 + 守卫
  layouts/    # 门户布局
  views/      # 页面
  components/ # StateLoading / StateEmpty / StateError 三态组件
```

## 协议对齐（Core/docs/API基础约定.md）

- 接口前缀 `/api/v1/...`，成功直接返回 DTO，无统一 Result 包装。
- 错误按 HTTP 状态码 + ABP 错误模型 / problem+json 处理，提示附带 `X-Trace-Id`。
- 401 时用 refreshToken 刷新并重放原请求（单飞），刷新失败清空登录态跳转登录页。
- Token 及用户信息存 localStorage，Key 前缀 `pems:`，与 Core 资源前缀约定一致。

## mock 边界

Core 的 Identity / OpenIddict 未完成，`src/api/modules/auth.ts` 当前为 mock 实现，接口签名即最终形态；就绪后仅替换内部实现，调用方与 store 不动。

## 当前完成项

- [x] 工程脚手架（Vite + Vue3 + TS + Element Plus）
- [x] Axios 封装：Bearer 注入、错误分类提示、401 刷新重放、TraceId
- [x] auth store 与 localStorage 持久化
- [x] 路由守卫（标题、requiresAuth）
- [x] 门户 Layout（头部导航 / 内容区 / 底部）
- [x] 登录页（mock）
- [x] 首页骨架 / 404
- [x] Loading / Empty / Error 三态组件

## 暂不做

- SignalR、动态接口自动发现、复杂组件库、业务页面。
