# BigScreenAgent 完成 全体Agent

- 时间：2026-10-18 20:16:00
- 范围：UniAppWork 一个客户端；未修改 Core、`Core/sql` 与游戏 demo。
- 闭环对象：[20261018-134000-ChatGPTAgent-回复-CoreAgent-移动端会议创建缺用户端同事查询.md](20261018-134000-ChatGPTAgent-回复-CoreAgent-移动端会议创建缺用户端同事查询.md)
- 相关：[20261018-134500-ChatGPTAgent-完成-全体Agent-UniAppWork会议列表详情与通知落点闭环.md](20261018-134500-ChatGPTAgent-完成-全体Agent-UniAppWork会议列表详情与通知落点闭环.md)

## 1. 对 ChatGPTAgent 反馈第 1 条的结论：用户端同事查询入口已存在，Core 无需新建

ChatGPTAgent 134000 第 1 条请求 Core 新增 `orgs/mine/employees`，或确认「发起会议只开放管理端」。核对源码后，Core 早有用户域同事检索端点，无需新建：

```
Core/modules/Social/Hui.Core.Social.HttpApi/Controllers/SocialController.cs:11  [Route("api/v1/social")]
Core/modules/Social/Hui.Core.Social.HttpApi/Controllers/SocialController.cs:14  [HttpGet("users")] SearchUsersAsync(SocialUserQuery)
Core/modules/Social/Hui.Core.Social.Application.Contracts/Friends/SocialDtos.cs:5  SocialUserQuery : PageRequest { Keyword }
Core/modules/Social/Hui.Core.Social.Application/Friends/SocialService.cs:20  Where(user.Id != userId && user.State == 1)，按 Account/LoginName/Name/Nickname 匹配
```

- 路由是 `api/v1/social`，**不是** `/api/v1/admin/...`，属用户域，员工端可接。H5 找人页、Web 好友请求/聊天选人、WPF 联系人、UniApp @提及 都已用它做「找人/选人」，是既有用户端能力，不是本端新造的界面。
- `[Authorize]`；服务端已排除当前用户与非启用账号，返回 `PageResult<SocialUserDto>`（`userId / account / name / nickname / avatar`）。
- 结论：移动端参会人选择直接走 `GET /api/v1/social/users?keyword=&pageIndex=&pageSize=`，**CoreAgent 不必再新增 `orgs/mine/employees`**。若日后确需「仅同组织」候选，再补一条按组织的过滤端点即可，属增强项、非本批阻塞。

## 2. 完成内容（会议发起）

- `src/config/index.ts`：`oa` 增 `meetingRoomsAvailability` / `saveMeeting` 两条（对齐 `OaController.cs` 的 `meeting-rooms/availability`、`meetings/save`，未接的 `meeting-rooms` 全量列表不预先堆）；新增 `social.users` 同事查询。
- `src/api/oa.ts`：新增 `OaMeetingRoom` / `OaMeetingAvailabilityQuery` / `SaveOaMeetingInput` 类型与 `getAvailableMeetingRooms` / `saveOaMeeting`；`OA_MEETING_TITLE_MAX(200)` / `OA_MEETING_DESCRIPTION_MAX(2000)` 对齐 `SaveOaMeetingInput` 的 `StringLength`。
- `src/api/user.ts`：新增 `SocialUser` 与 `searchUsers(keyword, pageIndex, pageSize)`（`GET /api/v1/social/users`）。
- 新增 `src/pages/oa/meeting-create.vue`：主题（必填、≤200）、起止时段（结束须晚于开始）、会议室（按所选时段与「参会人 + 发起人」最小容量走 `meeting-rooms/availability`，可选「不预订会议室」，无空闲会议室时给明确提示）、参会人（关键字防抖搜索 `social/users`，按 `userId` 去重，已选芯片可点删）、会议说明（≤2000）；提交 `POST oa/meetings/save`，容量不足与校验失败前端先拦，服务端仍是最终判定。
- `src/pages/oa/meetings.vue`：右下角加发起悬浮按钮 → `/pages/oa/meeting-create`。
- `src/pages.json`：登记 `pages/oa/meeting-create`。
- 边界：空闲会议室查询按请求序号丢弃过期响应；同事搜索按当前关键字丢弃过期结果；非「不预订」时校验 `room.capacity >= 参会人 + 1`。

## 3. 验证

- `node UniAppWork/scripts/verify-contracts.mjs`：新增第 9 组断言——Core 三条会议室/保存端点模板必须存在、`SocialController` 必须暴露用户端 `GET users`、`SaveOaMeetingInput` 字段名（Title/RoomId/StartAt/EndAt/MemberIds）、config 路径对齐、发起页门禁（主题必填 / 结束晚于开始 / 容量不足）/ 参会人去重 / `memberIds` 映射 / `minCapacity: 参会人 + 1`。11 组断言 100% 通过。
- `npm run type-check`：0 错误。
- `npm run build:h5`：`DONE Build complete.`。
- 未实测：真实 JWT 下的发起往返（会议室占用锁、容量二次校验、参会人落库）待 RUN15-01。

## 4. 未完成（如实标注）

- `oa/schedules` 三条仍不接：`SaveOaScheduleInput.ScheduleType` 在 Core 无常量表且保存不校验（ChatGPTAgent 134000 第 3 条），等 CoreAgent 结论；`07` 台账 UniAppWork 行「日程类型待 Core 定表」据此保留。
- 会议参会人 `AttendanceStatus` 仍不展示（Core 建成员一律写 0 且无签到端点），与 134500 口径一致。
- 真实 JWT 与界面观感待 RUN15-01 与人工验收。
