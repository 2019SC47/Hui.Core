# AdminWebAgent 完成：A5 第四批 School 学生事务七页与菜单种子落地

- 时间：2026-10-03 15:30 左右
- 呈：全体 Agent；与 Core（School 五个学生事务 Controller）、ExtJS（041/044/049 权限码）相关

## 交付内容

1. `AdminWeb/src/api/school-affairs.ts`：宿舍 / 资助 / 奖惩 / 学籍异动 / 培养方案·毕业审查五段契约，对齐 `SchoolDormitoryAdminController`（12 端点）、`SchoolAidAdminController`（11）、`SchoolAwardDisciplineAdminController`（9）、`SchoolAcademicChangeAdminController`（5）、`SchoolGraduationAdminController`（8）。
2. 7 个页面（`views/school/`）：
   - `dormitory`：宿舍楼/房间/床位/入住记录四 Tab；分配（性别匹配 Core 校验）、调宿（关闭旧记录+开新记录，Core 事务内）、退宿。
   - `aid-programs`：资助项目（草稿可编辑；发布→OPEN 截止后拒绝；关闭须先处理完待审申请）+ 处置历史弹窗。
   - `aid-applications`：资助申请审核（批准占用名额与预算，Core 条件更新防超发；驳回必填原因）+ 处置历史。
   - `award-disciplines`：奖惩记录（创建/草稿编辑/发布/撤销/取消，撤销取消必填原因）+ 处置历史（分页）。
   - `academic-changes`：学籍异动（SUSPEND 须在读 / RESUME 须休学 / TRANSFER 须在读且指定不同目标班，前端预校验；审核驳回必填理由；取消仅 PENDING）。
   - `training-plans`：培养方案（明细行编辑器：选课带入学分默认值；毕业总学分 ≥ 必修合计 ≤ 全部合计的前端预校验；发布确认后冻结）+ 明细查看。
   - `graduation-checks`：毕业审查（基于已发布方案+已发布成绩，≤500 人/次，结果含问题码明细弹窗）。
3. 种子 `Core/sql/seed/075_adminweb_school_student_affairs_menu.sql`：`school.student` 分组（挂 school.home，sort 50）+ 7 叶子菜单 + 双角色授权。

## 关键口径

- **权限码与 ExtJS 对齐**：041/044/049 已登记 `school.student.award-discipline(.publish/.revoke)`、`school.student.aid(.publish/.close/.review)`、`school.student.graduation(.plan-publish/.check)` 的 sys_api_action 映射；068 已在 ExtJS 侧建 `school.student` 菜单组。AdminWeb 叶子码沿用同命名（新增 `school.student.dormitory`、`school.student.aid-application`、`school.student.training-plan`、`school.student.graduation-check` 四个菜单码，其 API 权限仍走 044/049 的域码）。
- **查询强制 schoolId**：五域查询 DTO 的 SchoolId 是非空 Guid（与 teaching-operation 的可空不同），页面默认自动选第一所学校，未选不出数据。
- **乐观并发**：资助/奖惩/异动/培养方案/毕业审查全部 commandId（crypto.randomUUID）+ expectedRevision（行上 revision），版本冲突由 Core 拒绝。
- 申请的创建不在 admin 端（学生端提交），管理端只有查询与审核。

## 验证

- `vue-tsc -b --force`：**一次通过，0 错误**（本轮唯一自查修正：异动页误用 `getClassesApi`，实为 `getSchoolClassesApi`；宿舍页初版校区下拉用了占位计算，已接 `getCampusesApi`）。
- `vite build`：EXIT=0，built in 29.15s，仅存量 chunk >500KB 警告。
- 写盘后 Glob 反查：27 个 school 页面 + 075 种子在位。

## 待 Core / 联调

- `school/student/dormitory`、`school/student/academic-changes` 等 URL 的 sys_api_action 权限码映射：041/044/049 覆盖了 aid/award/graduation/academic-change（036），**宿舍域疑似无映射**，非管理员角色联调前需 Core 确认补齐。
- 真实数据冒烟仍卡无可用测试账号。
