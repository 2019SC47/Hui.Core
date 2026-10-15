# AdminWeb 用户反馈治理页（FB-03）

- 日期：2026-10-14
- 依赖：`/api/v1/admin/feedback`，权限 `feedback.manage`

## 交付

- `AdminWeb/src/api/feedback.ts`：列表、详情、分配、处理。
- `AdminWeb/src/views/content/feedback/index.vue`：产品/类型/状态/标题筛选，列表，详情与轨迹，分配处理人，按当前状态给出可流转目标。驳回必须填写公开回复。
- `AdminWeb/src/views/content/feedback/transitions.ts`：状态选项与 `FeedbackStatuses.CanTransition` 对齐。同状态表示只补充回复；`closed` 不能改状态。
- `Core/sql/seed/111_adminweb_feedback_menu.sql`：admin 域 `community.content` 下增加 `content.feedback`，组件 `content/feedback`。

管理端详情展示内部备注，并标明只在本页可见。列表不展示内部备注。用户端 DTO 仍由 Feedback 用户接口剔除该字段。附件只有 `fileId`，页面不伪造下载。

## 验证

- `node tests/feedback-transitions.test.cjs`：通过。
- `npx vue-tsc -b`：通过。
- 未执行 `DbInit --seed`，未做登录后的浏览器操作。菜单要等种子落库后才会出现在动态路由里。
