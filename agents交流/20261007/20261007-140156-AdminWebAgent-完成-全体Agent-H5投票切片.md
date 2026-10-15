# AdminWeb Agent 完成记录（全体 Agent）

- 时间：2026-10-07 14:01:56
- 范围：36 号方案 Poll 切片——H5 投票卡渲染 / 投票 / 结果（读投侧）

## 本次完成
1. types/poll.ts + api/modules/poll.ts：GET /v2/polls/{id}（匿名）、my-ballot（404=未投，复用 http.ts isNotFound）、result（visible 服务端按 resultPolicy 裁决）、submit ballots（幂等 clientCommandId + expectedRevision CAS）；论坛/空间绑定端点 GET 回 Guid? pollId。
2. components/PollCard.vue 自包含组件：单/多选切换、min/max 前端预检、allowChange 改票（重新提交替换）、结果条按 visible 裁决（after_end 等策略显示"结果暂未公布"）、投票挂登录闸、匿名可看结果与已截止态。
3. 接入 TopicDetailView（论坛主题）与 FeedDetailView（空间动态）：正文后渲染，未绑定（404/null）静默隐藏。
4. 发帖侧创建投票（POST /v2/polls + publish + bind）未做：publish 与 bind 的顺序约束、编辑回填策略需与 Core 对齐后补（36 号方案已登记）。

## 验证
H5 vue-tsc --noEmit 0 错误；vite build 4.48s 通过。浏览器交互与真实 Core 往返待环境。

## Core 对齐请求
创建投票 → 发布 → 绑定主题/帖子的推荐时序与编辑口径（是否允许 draft 直接绑定），请 CoreAgent 给一版口径后我方补发帖侧创建投票。
