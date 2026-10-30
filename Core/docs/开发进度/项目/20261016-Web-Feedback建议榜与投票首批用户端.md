# 20261016 Web Feedback 建议榜与投票首批用户端完成记录

- 完成时间：2026-10-16 23:40:00
- 责任 Agent：ChatGPTAgent / WebAgent
- 对应任务：`WEB15-03` / P2
- 关联文档：`docs/全线联动/07-20261015各项目进度与任务派发.md`

## 1. 交付内容与范围

基于 CoreAgent 交付的 CORE15-02 服务端隔离与高并发投票断言，在 `Web` 客户端完成了产品建议榜与本人建议公开/撤回/一人一票闭环：

1. **API 层** (`Web/src/api/modules/feedback.ts`)：
   - 补充 `FeedbackBoardItem`、`FeedbackBoardDetail`、`FeedbackBoardQuery` 接口；
   - 对接 `GET /api/v1/feedback/board` 与 `GET /api/v1/feedback/board/:id`；
   - 对接本人建议公开 `POST /api/v1/feedback/:id/publish` 与撤回 `POST /api/v1/feedback/:id/unpublish`；
   - 对接建议投票 `POST /api/v1/feedback/:id/vote` 与取消投票 `DELETE /api/v1/feedback/:id/vote`；
   - 补充产品与状态标签映射辅助函数。
2. **公开建议榜列表页** (`Web/src/views/FeedbackBoardView.vue`)：
   - 匿名可访问（无需登录即可浏览公开建议）；
   - 支持全产品及多端产品筛选 (`web`, `app`, `game`, `desktop`, `adminweb`, `core_api`)；
   - 卡片式展示建议标题、产品分类、状态标签、赞同票数及发布时间；
   - 登录用户可直接点击卡片左侧投票箱进行赞同或取消赞同，未登录用户点击引导登录；
   - 具备骨架屏加载、错误重试、空状态及分页支持。
3. **公开建议详情页** (`Web/src/views/FeedbackBoardDetailView.vue`)：
   - 匿名可访问 (`/feedback/board/:id`)；
   - 严格安全脱敏：不泄露私有附件、内部备注与流转轨迹；
   - 包含投票箱与建议正文展示；
   - 说明建议处于流转中时保持公开，终态关闭时自动下榜。
4. **我的反馈详情与列表改造** (`Web/src/views/FeedbackView.vue`, `Web/src/views/FeedbackDetailView.vue`)：
   - 列表展示建议榜公开标识与当前获赞票数；
   - 详情中针对本人 `feature` 类型建议，提供「公开到产品建议榜」与「从建议榜撤回」操作及直达链接；
   - 处于已驳回或已关闭终态时提示不可公开。
5. **路由安全接线** (`Web/src/router/index.ts`)：
   - 将 `feedback/board` 与 `feedback/board/:id` 放置在动态路由 `feedback/:id` 之前，避免路由参数碰撞；
   - 保持公开建议路由无 `requiresAuth` 拦截。

## 2. 自动化验证结果

- **单元测试** (`node --test tests/feedback-board.test.mjs`)：5 项全部通过（端点契约、DTO 脱敏、一人一票、路由优先级）。
- **全量 Web 单元测试回归**：
  - `ai-workbench.test.mjs`: 16 项通过
  - `creative-assets.test.mjs`: 7 项通过
  - `feedback-board.test.mjs`: 5 项通过
  - `literature-search.test.mjs`: 3 项通过
  - `literature-studio.test.mjs`: 9 项通过
  - `mods.test.mjs`: 8 项通过
  - **总计 48 项测试用例 100% 通过**。
- **静态类型与构建** (`npm run build`)：
  - `vue-tsc --noEmit` 0 错误；
  - `vite build` 生产打包成功，生成 `FeedbackBoardView` 与 `FeedbackBoardDetailView` 分块资源。

## 3. 未完成项与后续

- 真实网络环境下的端到端浏览器点击（依赖全局 Host 运行环境 RUN15-01）；
- 后续可接续推进 AdminWeb 端 `ADM15-01 / ADM15-02`（管理端 Mod 治理与管理员撤销公开动作）。
