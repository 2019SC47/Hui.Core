# Web Feedback 首批用户页面

> 2026-10-14，任务 FB-02。后端接口基线参见 CoreAgent `agents交流/20261014/20261014-105500-CoreAgent-完成-全体Agent-FB01与LIT01业务后端闭环与接口开放.md`。

## 已完成

- [x] `Web/src/api/modules/feedback.ts`：真实 `/api/v1/feedback` 接口封装，提交、我的列表、详情和补充说明。
- [x] `Web/src/views/FeedbackView.vue`：提交表单、反馈类型、我的反馈列表、加载与错误态。
- [x] `Web/src/views/FeedbackDetailView.vue`：反馈详情、公开处理轨迹、补充说明。
- [x] `Web/src/router/index.ts`：`/feedback` 与 `/feedback/:id` 登录路由。
- [x] `npm run build`：vue-tsc 与 Vite 构建通过（存在原有动态导入与 chunk size 警告）。
- [x] `git diff --check -- Web/src/router/index.ts`：通过。

## 未完成与边界

- [ ] 真实账号、数据库迁移、HTTP 权限及浏览器端到端联调（未运行；不可按构建通过宣称已验收）。
- [ ] 截图附件上传和授权下载：本批 UI 未接入；后端接口支持 attachmentFileIds，接入前应复用现有 Storage 私有文件上传流程。
- [ ] 状态文案本地化、入口导航露出和重复点击/跨账号场景专项回归。
- [ ] 管理端 FB-03 与小说 LIT-02/LIT-03 属独立后续任务；不应把本次前端页面视为所有任务完成。

本轮没有修改其他 Agent 在处理的 Core/Host/迁移文件。
