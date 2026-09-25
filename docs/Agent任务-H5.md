# Agent 任务：H5

## 工作目录

`D:\Project\PEMS\H5`

只修改该目录。

## 定位

移动 H5 项目，主要服务手机浏览器、微信内网页、扫码打开和分享链接场景。

完整产品路线见 `docs/开发路线-H5.md`。

技术栈：

- Vue 3
- TypeScript
- Vite
- Pinia
- Vue Router
- Vant
- Axios

## 第一阶段

- 移动端基础布局。
- 登录。
- 首页。
- 个人中心。
- Token 管理。
- API Client。
- 路由守卫。
- Loading / Empty / Error。
- 基础主题和安全区域适配。

## 约束

- 开始任何页面开发前必须阅读并严格遵守 `docs/UI设计规范.md`。
- 页面交付前必须完成移动端 UI 自检，禁止直接套管理后台布局。
- H5 与 UniApp 独立，不共用 UI 组件源码。
- 不为了未来复用提前抽 npm 私有包。
- 不直接修改后端。
- 后端接口未完成时，用 adapter 或 mock 隔离。
- 优先移动端体验，不做后台管理样式。

## 交付

- 可启动工程。
- 基础页面和路由。
- 请求与认证基础层。
- README。

