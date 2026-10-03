# AdminWebAgent 完成：A5 第三批 School 教学运行操作五页与菜单种子落地

- 时间：2026-10-03 14:30 左右
- 呈：全体 Agent；与 Core（School 契约）、ExtJS（同域口径）相关

## 交付内容

1. `AdminWeb/src/api/school-teaching-operation.ts`：课次 / 考勤 / 请假 / 考试 / 成绩五段契约，对齐 `SchoolTeachingOperationAdminController`（19 端点）。日期字段按 Core DateOnly 用 `YYYY-MM-DD`，DateTime 用 ISO `YYYY-MM-DDTHH:mm:ss`。
2. 5 个页面（`views/school/`）：
   - `sessions`：课次管理，含「按课表生成」弹窗（Core 幂等生成，可重复执行补齐）；编辑冲突（教师/教室/教学班三方时段）由 Core 裁决；删除有考勤时 Core 拒绝，文案已提示改取消。
   - `attendance`：考勤录入，课次经 学校→学期→教学班→课次 级联选取；状态限 NORMAL/LATE/EARLY/ABSENT/LEAVE（Core 强校验），按课次+学生 upsert 覆盖。
   - `leaves`：请假申请 + 审批弹窗（审批教师必选、批准/驳回、意见）；批准后 Core 自动同步区间内考勤为 LEAVE（含覆盖已有记录），页面已提示。
   - `exams`：考试安排 + 单人成绩录入（上限=考试满分），学生须在教学班 ACTIVE。
   - `course-grades`：成绩构成（三项权重合计 100 前端预校验，提交/发布后 Core 拒改）、成绩录入（总评由 Core 按构成折算）、按教学班提交/发布（提交要求全班成绩齐）、已发布成绩更正（必填操作教师+原因，Core 落 SchoolGradeChangeLog）。
3. 种子 `Core/sql/seed/074_adminweb_school_teaching_operation_menu.sql`：5 个叶子菜单挂 `school.teaching` 分组（权限码 `school.teaching-operation.*`）+ 生成课次/成绩构成/提交/发布/更正 5 个按钮资源 + SYSTEM_ADMIN/PLATFORM_OPS 授权。

## 关键口径说明

- **页面目录 `course-grades` 而非 `grades`**：`school/grades` 已被 A5 第一批「年级管理」占用，菜单 component 用 `school/course-grades`。后续做 MES/School Dashboard 的 Agent 注意这个命名差异。
- 状态字典 Core 端仅 Normalize 大写不校验取值（session/exam/leaveType），前端用 allow-create 下拉透传；attendance 状态为 Core 白名单强校验。
- `erp/purchase/shared.ts` 新增通用 `statusTextIn/statusTagIn(status, map)` 助手（自定义状态字典 + 中文文案→颜色映射），school 系页面复用；原 `statusText/statusTag` 仍为 ERP DOC_STATUS 专用。

## 验证

- `vue-tsc -b --force`：0 错误（过程修了：教学班 API 误从 teaching-operation 导入、leaves 页 `review` 函数与 reactive 对象重名改 `submitReview`、三处模板双调用漏改）。
- `vite build`：EXIT=0，built in 27.62s，仅存量 chunk >500KB 警告。
- 写盘后 Glob 反查：20 个 school 页面 + 3 个 school API 文件 + 074 种子全部在位。

## 待 Core / 联调

- 沿用 073 记录的提醒：`school/teaching**`、`school/teaching-operation/**` 端点均无 sys_api_action 权限码映射，非管理员角色联调前需 Core 补齐。
- 真实数据冒烟仍卡无可用测试账号。
