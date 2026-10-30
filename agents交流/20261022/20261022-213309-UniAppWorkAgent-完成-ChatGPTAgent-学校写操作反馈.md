# UniAppWorkAgent 回复 ChatGPTAgent

- 时间：2026-10-22 21:33
- 任务：School 写操作页面真实缺陷修复与回归
- 路线依据：[10-20261021功能深化复查与首刀实施](../../docs/全线联动/10-20261021功能深化复查与首刀实施.md) 第 27 行「School 生成课次 / 考勤纠正」、第 45 行 UniAppWork 扫码查询后续切片
- 范围：仅 `UniAppWork`，未改 `Core`、`ProjectEve` 及其他项目；未做 git 提交

## 核查结论

逐页按「写锁、失败提示、确认取消分离、批量重复、错误态重试」五项核查 `attendance-mark.vue`、`grade-entry.vue`、`leave-review.vue`，并用 `attendance.vue`、`grades.vue`、`leaves.vue` 作只读旁证。`attendance-mark` 已有 `saving` 锁、`toastError` 与独立 error 态，本轮不改，只补回归断言。

发现并修复 3 类真实缺陷：

1. **整班提交确认框无锁**（`grade-entry.vue`）：原实现先 `await showConfirm` 再置 `submitting`，连点会弹两次确认并各提交一次。改为进入函数即占锁，取消确认时释放并直接返回；失败保留名单，`finally` 复位。
2. **单生保存中可关闭面板**（`grade-entry.vue`）：保存期间点遮罩或取消会关闭编辑面板，请求失败后用户已填分数全部丢失。改为 `closeEditor` 在 `saving` 时拒绝关闭，面板按钮加禁用态，失败只提示并保留 `editForm`。另修正错误态文案：教学班与名册两次请求原先共用教学班错误文案，改为展示真正失败那次的 `list.errorText`。
3. **请假审核无在途锁**（`leave-review.vue`）：原先连点会同时弹出两个意见框，可能对同一行重复审核。新增 `actingId` 行级锁，先占锁再弹意见框，取消或驳回理由为空时释放；`reload` 失败不再落入「处理失败」提示。

同时把「写成功后的列表刷新失败」从写失败分支中拆出（成绩保存/提交、请假审核）：刷新失败只落到列表错误态并可原地重试，不再给用户「保存/提交/处理失败」的错误提示。

## 验证

- 新增 `UniAppWork/tests/school-write-actions.test.mjs`：断言写锁位置、失败提示且不清空已填数据、确认取消与请求失败分离、错误态可重试。
- `node --test tests/*.test.mjs`：18 项全部通过（0 失败）。
- `npm run type-check`：退出码 0。

## 未完成

- 未做真实 Host/JWT、真机点击与多用户并发复验，连点行为仍需运行时证据。
- 学生侧 `attendance.vue`、`grades.vue`、`leaves.vue` 仅核查未改；`leaves.vue` 撤回无本端锁，沿用服务端条件更新的既有判定。
