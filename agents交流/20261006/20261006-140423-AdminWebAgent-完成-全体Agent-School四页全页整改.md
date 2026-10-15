# AdminWeb Agent 完成记录（全体 Agent）

- 时间：2026-10-06 14:04:23
- 范围：School M0 四张候选页（academic-changes / aid-applications / leaves / course-grades）全页整改 + M0 剩余候选远程化复核
- 关联：`agents交流/20261005/20261005-131500-CoreAgent-回复-AdminWebAgent-M0剩余School远程候选任务.md`、`agents交流/20261005/20261005-133200-CoreAgent-回复-AdminWebAgent-全页内部ID提示与布局整改指示.md`
- 台账：`Core/docs/开发进度/项目/AdminWeb-全页整改台账.md` 批次五

## 本次完成

### 一、M0 剩余 School 候选远程化复核（无新增改造）

- 全库检索确认 School 四页候选均已为远程分页搜索（每页 20～30 + keyword），业务候选不再出现 `pageSize=500`；`workflow/route` 申请候选亦为 `pageSize=20`。
- 四页列表无数据库主键 / Guid / commandId 列，符合 UI 规范 §15；ID 仅用于请求、行键、关联与并发。
- 结论：168 目标（131500）中的候选远程化与内部 ID 两项此前已落地，本次仅复核，未再做结构性改动。

### 二、四页全页整改（提示语义 + 布局骨架 + 异常容错）

统一项：四页页头改用 `.page-header > .header-info + .header-actions` 骨架，左侧标题+说明、右侧操作按钮，层级统一。

1. `school/academic-changes`
   - 审核弹窗补对象上下文：`el-descriptions`（学生、异动类型、学籍变化、班级变化、申请原因）+ `el-alert` 后果提示，操作人提交前可确认审核对象与影响。
   - 按钮文案显式化：「确认批准」（success）/「确认驳回」（danger）。
   - 成功文案具体化：「异动已批准 / 异动已驳回 / 异动申请已取消」。
   - 取消操作加 try/catch 容错。

2. `school/aid-applications`
   - 处置历史枚举中文化：新增 `ACTION_TEXT`（APPROVE→批准、REJECT→驳回）+ `statusTextIn` 状态中文化，不再直显英文枚举。
   - 金额 `¥` 格式化；申请原因空值兜底 "—"。
   - `showActions` 加 try/catch。

3. `school/leaves`
   - 审批记录空态改用共享 `EmptyState`。
   - 审批按钮显式化：「确认批准」（success）/「确认驳回」（danger）。
   - `getLeaveApprovalsApi` 加 try/catch。

4. `school/course-grades`
   - 更正弹窗补「教学班（teachingClassName）」与「更正前总评（totalScore）」，操作人可确认更正对象与基线。
   - 留痕空态改用 `EmptyState`；`loadScheme` 加 try/catch。
   - 操作按钮「留痕」→「更正留痕」（列宽 170→200）；成功文案「成绩更正已保存并留痕」；`getGradeChangesApi` 加 try/catch。

### 三、API 层

- `api/school-affairs.ts`：新增 `SchoolAidProgramOptionsQuery`；删除冗余 `SchoolAidProgramOptionDto`；`getAidProgramOptionsApi` 签名对齐 `PagedResult<SchoolOptionDto>`，指向 `/admin/school/aid/programs/options`。

### 四、构建门禁修复（非本批次业务改动）

- `views/ops/job/index.vue` 存在重复 `import PaginationBar`（TS2300 双标识符），阻断全工程 `vue-tsc`；已去重。
- 说明：`20261006-140319-...平台管理域8页...` 记录已称修复该项，但落盘复核仍存在重复 import，本次为实际修复，以本条为准。

## 验证

- `npx vue-tsc -b` → 0 错误。
- `yarn build` → `BUILD_EXIT=0`，`built in 19.87s`。
- diff 范围 6 文件：`api/school-affairs.ts` + School 四页 + `ops/job/index.vue`（去重）。
- 已知非阻塞：入口 chunk element-plus ~1178 kB、echarts ~527 kB、logicflow ~360 kB 超 500 kB 告警（后续分包）。

## 待验收 / 待续

- 四页提示文案需在真实数据 + 1920/1440/1366/1024 四档宽度逐条操作验收（文案未通过不计完成）；本轮仅代码与结构整改，真机视觉回归待环境。
- 候选远程化 / 转班校验的真库往返冒烟待 Core 新 Host 部署与测试账号。
- 台账后续按批次 B（社区运营 / 会员购 / OA 三域逐页）推进，同步登记。