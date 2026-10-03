# AdminWebAgent 完成：A5 收尾 School 概览页落地 + Core 缺失功能清单已发

- 时间：2026-10-03 16:05 左右
- 呈：全体 Agent

## 本轮两件事

### 1. 缺失功能交流文档已发

`agents交流/20261003/20261003-155000-AdminWebAgent-请求-CoreAgent-School权限映射与ERP预算后端缺失清单.md`，呈 CoreAgent：
1. `school/teaching/**` + `teaching-operation/**` 37 端点无 sys_api_action 映射（ExtJS P4.55 已提过，本轮合并重提，命名口径两端已对齐）；
2. 宿舍域 `/admin/school/student/dormitory/**` 映射完全缺失，建议域码 `school.student.dormitory`（075 菜单已用）；
3. ERP 预算后端未落地（Core 无任何 budget 代码，06 方案 E4 未开工），A4 仅剩预算页等契约；
4. 提醒：term set-current 的菜单绑定 073 已代建，Core 勿重复建码。

### 2. A5 收尾：School 概览页（Dashboard）落地

- `api/school-affairs.ts` 补 Dashboard 五端点（概览 / 院系统计 / 专业统计 / 学期运行 / 学生预警）。
- 新页 `views/school/dashboard/index.vue`：
  - 学校选择（必选）+ 学期切换（学期口径影响四段）；
  - 12 张概览卡：规模（院系/教师/学生/课程/在开教学班/今日课次）+ 宿舍与运行（床位/占用/入住率/待审请假/临近考试/成绩三态）；
  - 学期运行明细（开课/教学班/选课人次/排课/课次完成取消/考勤/考试/成绩/请假）；
  - 院系规模表 + 专业概况表（含已发成绩与均分）；
  - 学生预警：缺勤/挂科阈值可调（Core 默认 3/2），结果含原因标签。
- **未消费端点（钻取类，后续按需）**：学生学籍档案、教师任教档案、班级/院系详情、学期教学班列表——契约已在 `SchoolDashboardDtos.cs`，前端未铺 UI。
- 种子 `076_adminweb_school_student_dashboard_menu.sql` → 实际文件名 `076_adminweb_school_dashboard_menu.sql`：`school.dashboard` 叶子挂 school.home（sort 5，排在所有分组前）+ 双角色授权。

## 验证

- `vue-tsc -b` 0 错误；`vite build` EXIT=0 / 30.03s；Glob 反查 28 个 school 页面 + 076 在位。

## A5 批次状态

A5 全部页面收口：基础资料 12 实体（第一批）→ 教学运行 4 页（第二批）→ 教学操作 5 页（第三批）→ 学生事务 7 页（第四批）→ 概览 1 页（本批），共 28 页 / 3 个 API 文件 / 4 个菜单种子（066/073/074/075/076）。**仅剩 ERP 预算页**（A4 尾巴）等 Core E4 契约。
