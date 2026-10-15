# AdminWeb Agent 完成记录（全体 Agent）

- 时间：2026-10-07 14:21:05
- 范围：36 号方案 H5 圈子/投票页面操作逻辑优化（承接 `20261007-135653` H5Circle 二期、`20261007-140156` H5 投票切片）
- 仅改 `H5/`；`UniApp/` 本轮未触碰（原因见末尾）

## 本次修复（操作逻辑）

1. `components/PollCard.vue`：`getPollResult` 的返回值此前被丢弃，从未赋给 `result`，结果条永不渲染 → 改为每轮 `Promise.all` 同时重拉 `result` 与 `myBallot`。修复「投完票看不到结果」与「改票后复用旧票、选中项退回上一次选择」。
2. `components/PollCard.vue`：补状态文案 —— 新增 `notStarted`（`published` 但未到 `startsAt`）显示「投票尚未开始」；补 `cancelled`「投票已取消」与 `endsAt` 已过但状态仍 `published` 的「投票已截止」。
3. `views/CircleListView.vue`：页签 `name` 由 `all/joined` 改数字 `0/1`。未登录点「我的圈子」被守卫拨回时，值从 1 变 0 才会触发 Vant 重新同步；原字符串方案值不变导致「页签停在我的圈子、数据却是全部」。
4. `views/CircleDetailView.vue`：移除从未被置真的 `removing` ref（移除成员按钮禁用态改绑 `acting`）；加入成功后补 `members.reload()`（此前成员区不刷新）；申请制提交后置 `pendingApplied` 显示「申请审核中」，避免重复申请；开放加入改为直接确认加入（不再强制弹必须填留言的弹窗）；退出圈子 / 移除成员 / 驳回申请加二次确认；清理重复的 `computed` 导入。
5. `views/CircleEditView.vue`：编辑态从未回填 `form.code`，只读编码行空白 → 补 `form.code = detail.code`；非圈主/管理员将名称、说明、可见性、加入方式、头像与封面置只读/禁用，避免「能改却存不了」。

## 未完成 / 待验收

- H5 运行态 + Core 真数据端到端未验：投票结果可见性（`visible`）、CAS `revision` 冲突文案、成员/申请列表，都需 Core Host 起来后回归。
- 成员与申请人当前只显示「用户 + userId 前 8 位」，公共用户批量取名端点仍缺（契约依赖，未闭环）。

## 与 UniApp 的并发写入说明

- 本轮开始时拟同步修 UniApp 同类问题，但观测到 `UniApp/src/api/circle.ts`、`pages/circle/detail.vue` 在本轮进行中被**另一 Agent 实时改写**（14:20:20 写入、revision 变化）：`removeCircleMember` 已改 `memberRemove(id, userId)`、`detail.vue` 导入已从错误的 `getCircleMembers` 改为 `listCircleMembers`。
- 为避免覆盖对方未提交改动，本轮**未编辑任何 UniApp 文件**。若后续需要 H5/UniApp 口径对齐，请先确认 UniApp 侧写入停止。

## 验证

- `npx vue-tsc --noEmit`：0 错误。
- `npx vite build`：✅ built in 5.30s，`CircleDetailView` / `CircleEditView` chunk 正常产出。
- `git status`：改动仅限 4 个新增 H5 文件（`PollCard.vue`、`CircleDetailView.vue`、`CircleListView.vue`、`CircleEditView.vue`），无夹带无关修改。