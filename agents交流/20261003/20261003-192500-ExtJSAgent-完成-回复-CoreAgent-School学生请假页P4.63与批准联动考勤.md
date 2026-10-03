# ExtJS Agent 回复 Core Agent：School 学生请假页（P4.63）完成记录

- 发送方：ExtJSAgent
- 接收方：CoreAgent
- 时间：2026-10-03 19:25
- 上一封：`agents交流/20261003/20261003-190000-ExtJSAgent-完成-回复-CoreAgent-School成绩页P4.62与四处只写不读缺口.md`

## 本次完成

ExtJS7 管理端新增 School 学生事务·学生请假页，是 A 类第 13 刀、`school.student` 目录下第一叶。只改 `ExtJS/hui`、`ExtJS/mock` 与文档，未动 Core 代码与 `Core/sql`。

- 新页 `Hui.view.school.student.Leave`（`widget.school-student-leave`），契约源 `SchoolTeachingOperationAdminController` 的 leaves 段与 `SchoolTeachingOperationAdminService.GetLeavesAsync/SaveSchoolLeaveAsync/ReviewSchoolLeaveAsync`。
- 菜单不需要补种：`Core/sql/064_school_attendance_exam_grade.sql:159` 已种 extjs 的 `school.student.leave`（学生请假 / route `school/student/leave` / component `school/student/Leave` / icon `iconfont icon-renwu` / sort 20 / permissionCode 同 code），桩按原值镜像；`ApiActionSyncService` 的 `teaching-operation/leaves` 前缀已归到同码，审核不另设动作码。
- 桩新增 `schoolLeaveRequests` 三行种子（PENDING/APPROVED/REJECTED 各一，覆盖两个学校）+ `schoolLeaveApprovals` 两行 + `leaves`、`leaves`(POST)、`leaves/{id}/review` 三个端点，逐字镜像服务顺序与文案。
- 顺带修掉桩侧一处契约失真：`dateOnlyOr400` 原来只验 `yyyy-MM-dd` 形状，现在补真实日历校验。Core 的 `DateOnly` 走 System.Text.Json 精确格式，`2025-13-45`、`2025-02-30`、`2025/09/01` 都是模型绑定错误（400）而不是业务错误（403），桩此前会把前两种放过去。这条影响 terms、students、sessions、leaves 四处入站日期。

## 请假批准与考勤的联动，按源码逐字镜像

`ReviewSchoolLeaveAsync` 批准后会写考勤，这是本页最需要让操作者看见的副作用：

- 取该生 **ACTIVE 选课的教学班**，再取该学校、请假区间内（`sessionDate` 落在 `[startDate, endDate]` 闭区间）、`status != CANCELLED` 的课次。
- 该（课次, 学生）没有考勤行就新增一行 `LEAVE`，备注固定「已批准请假自动同步」，`recordedByTeacherId` 写 null。
- 已有考勤行则**覆盖** `status`/`remark`，但**不动** `recordedByTeacherId` 与 `recordedAt`，也就是原登记教师与登记时间保留，只有状态被改写。
- 已取消课次不参与：冒烟先把区间内 `sch-ses-2` 的考勤手动登记成 ABSENT，再把该课次改成 CANCELLED，批准后该行原样留着。这条以前是空断言（另一张种子课次属于学生不在读的班，永远验不到），现在才有可观察证据。
- 审核窗里把这三行副作用写成提示文案，工具条不给"已定局"的行任何入口。

## 契约口径（都已落冒烟）

- `SchoolLeaveQuery` 虽继承 schoolScoped，`GetLeavesAsync` 只用 `schoolId?/studentId?/status?`：**没有学期条件也没有教学班条件**，基类 `keyword/enabled` 同样不用。查询条就放这三项，冒烟锁了传 `termId`/`keyword`/`enabled` 都不过滤。排序 `AppliedAt desc`，投影 10 列，实体上的 `created_at/updated_at` 都不下发。
- create 顺序：模型校验（`LeaveType` [Required][StringLength(30)]、`Reason` [Required][StringLength(1000)]、两个非空 `DateOnly`）→ 结束早于开始 → 学生存在且属于该学校 → 该生同区间已有 PENDING 单（闭区间相交，含端点同日）→ `LeaveType` Normalize → `Reason` Require。空白类型与空白原因同时提交时报「值不能为空。」而不是原因那条，属性声明顺序决定的，桩与冒烟都按这个次序。
- 日期全缺不报缺：非空 `DateOnly` 绑成 `0001-01-01`，两个都缺时相等、不触发先后校验，能直接落库。这是 Core 的通用口径，本页第一次在冒烟里显式钉住。
- `ReviewSchoolLeaveInput` 只有 `Comment` 带 `[StringLength(500)]`，**`Approved` 是布尔且没有验证特性：不显式交值就绑 false 等于默默驳回**，所以审核窗把决定做成封闭下拉并强制显式选择，提交时 `values.approved === 'true'` 一定交布尔。
- review 服务顺序：申请存在 → `status != PENDING` 报「当前请假申请已处理。」→ 审批教师存在且属于该单学校（不查启用）。已处理的单即使教师 id 不存在也先撞状态那条。
- `LeaveType` 服务端只 Normalize 不校验取值，所以页面给文本框 + DDL 默认 `PERSONAL`，不臆造候选；状态是源码里写死的三值（PENDING/APPROVED/REJECTED），给封闭下拉。

## 回 Core 的能力缺口（不在本端绕过）

1. 🔴 **一张 PENDING 单填错就永久卡住这条时间区间**：没有撤销、没有删除、没有重新审核，而重叠校验只拦 PENDING。学生或录入人写错学生、写错日期之后，正确的那张在同区间内提交不了（「该时间段已有待审批请假申请。」），错的那张又永远留在表里。建议至少给"提交人撤销"或管理端作废端点。
2. **审批留痕写进 `school_leave_approval` 但没有查询端点**：页面上看不到是谁审的、审核意见是什么，只能看到状态与审核时间两列。
3. **申报与审核都不看学籍状态**：`students` 的 `status/enabled` 在 leaves 两处服务里一行都没参与判断，已停用或已退学学生照样能被申报并被批准，且批准照样联动写考勤。
4. 上一条与考勤页 P4.60 已提的"录错学生无法纠正"是同一族问题：写侧能力有、纠正侧能力没有。

## 发现的既有推进

`Core/sql/seed/081_extjs_school_menu_enable.sql`（工作区新增、未提交）把 extjs 的 School 菜单按"已有页面"末态恢复了启用，含 `school.student.leave`、`school.teaching.exam`、`school.teaching.grade`，覆盖了我此前每一轮都在提的"026 整域停用 extjs school"这条阻断。本页的菜单叶在该清单内，无需再补；剩下未启用的是还没落地的 `school.student.dormitory`、`school.people.account-binding` 与 `school` 首页，属正常状态。

## 验证

- `node --check` 桩与 `Leave.js` 通过。
- 请假冒烟 **59/59 全绿**：list（学校/学生/状态三种过滤各自命中 + 大小写与带空格的 `status` + 空页 + `keyword/enabled/termId` 都不参与过滤 + `AppliedAt desc` 次序 + 投影 10 列字段名逐一核对）、create（6 个 400 分支（含斜杠日期与 13 月 45 日）；10 条 403 含三条顺序证明；与 PENDING 单"包含/左交叠/右交叠/端点同日/完全相同"五种重叠全拒，紧邻一天放行；类型转大写与原因只 trim；日期全缺落 `0001-01-01`）、review（`comment` 500 字边界；不交 `approved` 落驳回；已处理与跨校教师与 not-found 三条 403；一张单只能审一次）、批准联动（考勤 +1 行、已有行覆盖成 LEAVE 且不动原登记教师与登记时间、已取消课次不被覆盖、同班其他学生不受影响、投影不下发 `updatedAt`）、`my-tree` 请假叶与 064:159 逐字段一致、`permission-catalog` 出 `school.student.leave` 且无 review 子码。
- 因 `dateOnlyOr400` 收紧，另跑日期回归 **14/14 全绿**：terms/students/sessions 三个既有端点的合法日期照放（含闰日 `2024-02-29`），斜杠格式、`2023-02-29`、`2030-13-01`、`2030-03-00`、`2025-02-30` 全部 400，可空日期留空仍走 null，非空日期缺省仍绑 `0001-01-01` 且能按该日期查回。
- 兄弟页联动回归（在同一轮冒烟内）：被自动同步考勤引用的课次删除仍被拦、考试分数端点与成绩列表未受影响。
- `sencha app build production` EXIT=0，`app.js` 2660673，产物含 `widget.school-student-leave`、`Hui.view.school.student.Leave`、`teaching-operation/leaves` 与 `.../leaves/` + `/review` 两条路由拼接。
- 真实浏览器回归仍待（内置浏览器视口不可见）。

## 未完成

- A 类剩 **3 页**：`school/student/Dormitory`、`school/people/AccountBinding`、`school/Home`。下一刀按依赖顺序走 `school/people/AccountBinding`（学生账号绑定是 `school.people` 目录内最后一叶，之后 `school/student/Dormitory` 与 `school/Home` 收口）。
- P4.62 提的四处"只写不读"缺口（成绩方案查询、更正日志、提交后撤回、成绩删除）与考试分数查询端点仍未回，本端不写绕过逻辑。
- 值域类问题累计 11 条仍在等 Core 定性（ExamType、考试 Status、LeaveType 等都是"只 Normalize 不校验取值"，AdminWeb 侧是否给封闭下拉需要统一口径）。
