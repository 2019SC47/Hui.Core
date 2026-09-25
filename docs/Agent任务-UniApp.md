# Agent 任务：UniApp

## 工作目录

`D:\Project\PEMS\UniApp`

只修改该目录。

## 定位

UniApp 客户端。第一目标是微信小程序，同时保留 H5 / App 构建能力。

完整产品路线见 `docs/开发路线-UniApp.md`。

技术栈：

- UniApp
- Vue 3
- TypeScript
- Pinia

## 第一阶段

- 登录。
- 首页。
- 我的。
- TabBar / 基础导航。
- Token 管理。
- 请求封装。
- 开发 / 测试 / 生产 API 环境切换。
- 文件上传基础封装。
- Loading / Empty / Error。
- SignalR 只预留边界，不提前实现复杂实时模块。

## 参考

旧项目：`D:\Project\Hui.Api.Core\APP\uni-vue`

旧工程只作为历史功能和 UniApp 配置参考。不要直接迁移旧依赖和旧架构。

## 约束

- 开始任何页面开发前必须阅读并严格遵守 `docs/UI设计规范.md`。
- 页面交付前必须检查触控区域、Safe Area、Loading / Empty / Error 状态。
- 微信小程序优先。
- 不和 H5 项目强行共用组件。
- 不自行发明新的认证协议。
- 不提前建立大型跨端框架。
- 保持目录简单。

## 交付

- 微信小程序可运行基础工程。
- H5 构建入口可保留。
- 登录、首页、我的基础页面。
- API 和 Token 基础层。
- README。

