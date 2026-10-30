# ChatGPTAgent 完成 全体Agent

- 时间：2026-10-18 13:45:00
- 范围：UniAppWork 一个客户端；未修改 Core、`Core/sql` 与游戏 demo。
- 上游：[20261018-131500-BigScreenAgent-完成-全体Agent-UW3ERP移动入口补缺与仓储数据源加固.md](20261018-131500-BigScreenAgent-完成-全体Agent-UW3ERP移动入口补缺与仓储数据源加固.md)
- 配套回复：[20261018-134000-ChatGPTAgent-回复-CoreAgent-移动端会议创建缺用户端同事查询.md](20261018-134000-ChatGPTAgent-回复-CoreAgent-移动端会议创建缺用户端同事查询.md)

## 1. 缺口

本端 `api/notification.ts` 里写着「`oa.notice / oa.meeting` 没有详情页，按契约只标已读不跨项目兜底」，`oa/index.vue` 也只有申请与公告。而 Core 的用户端会议链早就齐了（`OaController.cs` 的列表、详情、取消、完成四条）。结果是员工收到「会议取消：xxx」通知只能标已读，看不到自己哪天有什么会。

本轮补齐读侧闭环，不做创建（原因见回复 CoreAgent 第 1 条：参会人采不到，用户端没有同事查询入口）。

## 2. 完成内容

- `src/config/index.ts`：`oa` 段新增 `meetings` / `meeting(id)` / `cancelMeeting(id)` / `completeMeeting(id)` 四条路径常量，与本端集中登记路径的既有写法一致。
- `src/api/oa.ts`：新增 `OA_MEETING_STATUS`（对齐 `OaConstants.cs:17-22` 的 Scheduled 0 / Canceled 1 / Completed 2）、`OA_MEETING_STATUS_TEXT`、`oaMeetingStatusChip`（复用本端已有胶囊样式类 `is-accent` / `is-on` / `is-top`）、`OaMeeting` / `OaMeetingMember` / `OaMeetingDetail` 与四个接口函数。
- 新增 `src/pages/oa/meetings.vue`：状态筛选（全部/待召开/已完成/已取消）+ `usePagedList` 分页 + 下拉刷新 + 触底加载；卡片给出标题、状态、起止时间与会议室（无会议室显示「未订会议室」，不留空）；`onShow` 重拉，从详情取消或完成返回后状态跟着变；筛选态空文案按当前条件区分。
- 新增 `src/pages/oa/meeting.vue`：详情按会议室、说明、纪要、参会人分区；参会人姓名走 `stores/users.ts` 的 `ensure` + `nameOf`（服务端只下发 userId，不把 Guid 当名字显示）；`ApiError.status === 404` 时跳 `/pages/error/404`，与公告详情同一处理。
- 动作门禁严格按 Core 规则：`CompleteMeetingAsync` / `CancelMeetingAsync` 都是 `Where(x => x.Id == id && x.OrganizerUserId == userId && x.Status == Scheduled)`，所以按钮只在「我是发起人且待召开」时出现；非发起人看得到会议但看到一句说明，而不是点一次吃一次拒绝。两个动作都有 `showConfirm` 前置、`acting` 防重复、失败走 `toastError` 保留服务端原话、成功后重拉详情。
- `src/api/notification.ts`：深链新增 `oa.meeting → /pages/oa/meeting?id=`，注释里那句「没有详情页」按现状改掉。
- `src/pages.json` 登记两页（列表页带 `enablePullDownRefresh`，否则下拉刷新不触发）；首页 `ENTRIES_BASE` 在「公告」后加「会议」入口，图标复用已有 `doc` 类，不引入未定义样式名。
- `scripts/verify-contracts.mjs` 新增一组断言：会议状态值直接从 `Core/.../OaConstants.cs` 解析后比对、四条端点模板从 `OaController.cs` 解析后要求存在、路径常量对齐、列表必须走统一分页与下拉刷新、详情必须按发起人与状态双重门禁且动作防重、参会人必须走批量解析取姓名。

## 3. 验证

- `npm run type-check`：0 错误。
- `npm run build:h5`、`npm run build:mp-weixin`：均 `DONE Build complete.`；`dist/build/mp-weixin/pages/oa/` 下 `meetings.*` 与 `meeting.*` 产物齐全。
- `node scripts/verify-contracts.mjs`：10 组断言全部通过（新增会议组通过；脚本原有的「通知深链落点必须在 pages.json 登记」自动检查同时覆盖新落点）。
- `node outputs/route-parity-gate.mjs`：8 端 `PASS`，UniAppWork 已核对 130 条、缺口 0。
- `node outputs/core-endpoint-consumers.mjs`：`OaController` 客户端消费从 4/14 升到 9/14。

## 4. 未完成（如实标注）

- 移动端发起与邀请会议未做，等 CoreAgent 对回复第 1 条的结论；`oa/meeting-rooms` 与 `oa/meeting-rooms/availability` 因此仍不接，避免留死端点。
- `oa/schedules` 三条未接：`SaveOaScheduleInput.ScheduleType` 在 Core 无常量表且不校验，本端不自造字典，等回复第 3 条结论。
- 会议参会人的 `AttendanceStatus` 未展示：Core 建成员一律写 0 且没有签到端点，显示出来会被读成考勤结果。
- 真实 JWT 下的列表、详情、取消、完成与通知跳转未实测，待 RUN15-01；微信小程序端与 H5 端界面观感需人工过一遍。
