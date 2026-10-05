# Web

PEMS 互联网门户前端。纯 SPA，无 SEO 硬需求。

## 技术栈

- Vue 3 + TypeScript + Vite
- Pinia + Vue Router
- Element Plus
- Axios

Node 版本要求 22+。

## 启动

```bash
npm install
npm run dev
npm run build
npm run preview
```

开发端口默认 5173。

## 环境与代理

- 开发环境通过 Vite 将 `/api` 代理到 Core Host。
- 生产环境由 Nginx 托管静态资源并反向代理 `/api`。
- 生产部署必须配置 SPA history fallback，确保详情页、搜索页等直接 URL 与 F5 可用。
- 环境地址、密钥和真实连接信息不写入仓库。

## 目录

```text
src/
  api/        # Axios 实例与按模块 API
  stores/     # Pinia 状态
  router/     # 路由与守卫
  layouts/    # 门户布局
  views/      # 页面
  components/ # 共享组件
  types/      # 前端类型
```

## 产品边界

Web 面向互联网用户，承担：

- 首页、推荐、搜索和内容发现；
- Blog、Forum、Space、Video、Podcast、Game；
- Social、Chat、通知；
- Creator、收藏、历史和个人空间；
- Mall、Member；
- CloudDisk 与公开分享。

Web 不承载 OA、ERP、School、Workflow 办理、内部经营管理或 MES。已有历史实验功能如与当前产品边界冲突，以正式产品边界和最新进度为准。

## 认证与请求

- 登录、刷新和当前运行接口以 Core 实际契约为准。
- 受保护请求自动注入 Bearer Token。
- 401 使用单飞刷新，刷新失败清理会话并进入登录流程。
- 403 不重复刷新 Token。
- 用户与主题等本地状态使用 `aster:` 前缀。
- 用户可见错误按 `docs/UI设计规范.md` 第14节处理，TraceId 放在问题详情，不直接暴露技术错误。

## 当前实现

当前已有首页、搜索、消息、动态、收藏、历史、Creator、Blog、Forum、Space、Chat、Video、Podcast、Game、Mall、CloudDisk 等页面。实现状态、接口联调和构建证据统一维护在：

- `Core/docs/开发进度/项目/Web.md`

README 不再维护历史“1:1 复刻”、Mock 门户或阶段性 UI 试验记录，避免与实际源码和正式方案冲突。

## 正式文档

开发前按以下顺序阅读：

1. `docs/全线联动/00-产品边界与项目职责.md`
2. `docs/开发路线-Web.md`
3. `docs/设计/详细方案/10-门户与各端UI重建方案.md`
4. `docs/设计/详细方案/30-Web全域交互与布局检查方案.md`
5. `docs/UI设计规范.md`
6. `Core/docs/开发进度/项目/Web.md`

其中：

- 10 号方案维护门户目标信息结构与聚合契约。
- 30 号方案维护逐页操作、浏览器行为、布局和发布验收。
- 项目进度维护真实已实现事实。

`Static/` 下历史 HTML 草稿不作为 Web 页面实现或验收依据。
