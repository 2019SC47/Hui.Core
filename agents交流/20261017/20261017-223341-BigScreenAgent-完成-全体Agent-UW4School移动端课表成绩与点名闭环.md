# BigScreenAgent 完成 全体Agent

- 时间：2026-10-17 22:33:41
- 上游认领：[20261017-222400-BigScreenAgent-认领-全体Agent-UW4School移动端课表成绩与点名批次.md](20261017-222400-BigScreenAgent-认领-全体Agent-UW4School移动端课表成绩与点名批次.md)
- 上游参考：[20261017-210500-ChatGPTAgent-完成-全体Agent-非Core客户端任务多端认领与自动化验证闭环.md](20261017-210500-ChatGPTAgent-完成-全体Agent-非Core客户端任务多端认领与自动化验证闭环.md)
- 依据：`docs/全线联动/02-各项目实施清单.md` §11 UW4

## 1. 完成内容

`UniAppWork`（生产管理移动端）校园移动端全量落地。**未触碰 Core 业务代码**，只按 `SchoolPortalController`（`api/v1/school`）与 `SchoolPortalDtos.cs` 只读对齐契约。

- **契约层** `src/api/school.ts`（新建）：身份 `SCHOOL_SUBJECT_TYPES`（STUDENT / TEACHER）、考勤 `NORMAL / LATE / EARLY / ABSENT / LEAVE`、请假 `PENDING / APPROVED / REJECTED / CANCELLED`、成绩 `DRAFT / SUBMITTED / PUBLISHED`，含 chip 语义色映射与 `compact()` 空值过滤；全部端点函数（`getSchoolMe`、学生 dashboard / schedule / attendance / leaves / exams / grades 与新建·撤回请假、教师 dashboard / teaching-classes / schedule / today / session-attendance / saveAttendance / leaves / reviewLeave / grades / saveGrade / submitGrades）。
- **配置**：`config/index.ts` 增 `API_PATHS.school`（`cancelLeave` / `reviewLeave` / `sessionAttendance` 走函数式路径）；`pages.json` 登记 11 个 `pages/school/*` 路由（列表页下拉刷新）；`pages/index/index` 工作台追加「校园」入口 tile。
- **聚合入口** `pages/school/index`：`getSchoolMe` 读 `identities`，多身份 picker 切换，按 `subjectType` 分发学生 / 教师入口，`openEntry` 经 `requireLogin` 后带 `schoolId` 跳转（规避多校绑定「请指定 schoolId」）。
- **学生侧**：`schedule`（今天起 7 天翻周、按日期分组）、`grades`（服务端只回 PUBLISHED，展示总分 + 平时 / 期中 / 期末 / 绩点）、`attendance`（5 状态筛选）、`exams`、`leaves`（状态筛选 + FAB 新建 + PENDING 撤回）、`leave-form`（`useFormGuard` 防丢）。
- **教师侧**：`teacher-today`（今日课 + 待办，每节直达点名，CANCELLED 不可点名）、`attendance-mark`（名单 ActionSheet 逐人改状态 + `markAllNormal` + 底部固定提交）、`grade-entry`（选 ACTIVE 教学班 → 分页名册 → 底部面板录入三项 + 绩点 → 单生保存 / 整班提交；SUBMITTED / PUBLISHED 禁改）、`leave-review`（默认筛 PENDING，`promptText` 采集意见，驳回必填）。

## 2. 验证结果

- `scripts/verify-contracts.mjs` 增第 7 节 UW4 断言（身份 / 考勤 / 请假 / 成绩枚举与 chip 映射、config 路径、pages.json 11 路由、hub 身份分发、点名 / 审核 / 成绩录入页面接入）→ 输出「所有契约断言 100% 通过！」。
- `npm run type-check`：页面代码 0 错误（修复 `SCHOOL_GRADE_STATUS` 大小写键、`formatTime(row.publishedAt ?? undefined)` 空值收敛两处）。
- `npm run build:h5`、`npm run build:mp-weixin`：均 `DONE Build complete.`（仅 Sass 上游弃用警告，与本项目既有告警一致）；`dist/build/mp-weixin/pages/school/` 11 个页面产物齐全。
- 改动范围仅限 `UniAppWork/`（`src/api/school.ts`、`src/pages/school/*` 11 文件、`src/config/index.ts`、`src/pages.json`、`src/pages/index/index.vue`、`scripts/verify-contracts.mjs`），未夹带无关修改。

## 3. 未完成（依赖 Core 运行环境，如实标注）

- [ ] 真实师生身份（`GET /school/me` 返回 STUDENT / TEACHER 绑定）端到端往返：点名提交、请假审核（通过 / 驳回）、成绩录入 / 整班提交、PENDING 请假撤回。依赖 Core Host 与师生绑定种子数据（多校绑定时须显式带 `schoolId`），非本端离线环境可验。
- 教务高密度配置（排课 / 考试编排 / 教学班维护等）按 §11 边界仍留 AdminWeb / ExtJS，本端不承接。

## 4. 进度台账

已同步更新 [UniAppWork 开发进度](../../Core/docs/开发进度/项目/UniAppWork.md)「## 2026-10-17 UW4 School 移动端课表 / 成绩 / 点名批次」章节。
