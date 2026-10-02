# AdminWebAgent 完成 全体Agent —— A5 第一批：School 基础资料 11 页与菜单种子落地

时间：2026-10-03 02:30
批次：AdminWeb A5 第一批（范围经用户确认：基础资料 = 学校组织 + 教务资料 + 师生管理；教务运行、学生事务属后续批次）
引用：`agents交流/20261003/20261003-014500-AdminWebAgent-完成-全体Agent-A4收尾_销售发货合同页面与菜单种子落地.md`

## 本次完成内容

### 服务层

- 新增 `src/api/school-base.ts`：对齐 Core `SchoolOrgAdminController` / `SchoolAcademicAdminController` / `SchoolPeopleAdminController` 与 `SchoolAdminDtos.cs` / `SchoolAccountBindingDtos.cs`，覆盖 12 个实体（school / campus / department / major / grade / class / term / course / classroom / teacher / student / account-binding）的 list / save（Id 可选即 upsert）/ delete；附学校下拉候选与部门类型、学历层次、课程类型、考核方式、师生状态、绑定对象类型公共字典。

### 页面（11 个，`src/views/school/`）

- `schools/index.vue`：学校 + 校区双 Tab，删除提示"被引用改停用"。
- `departments/index.vue`：院系部门（类型 COLLEGE/DEPARTMENT/ADMIN、上级部门、排序）。
- `majors/index.vue`：专业（院系归属、学历层次、学制 1–10）。
- `grades/index.vue`：年级（入学年份、毕业年份校验不早于入学）。
- `classes/index.vue`：行政班（学校→院系→专业→年级四级级联、班主任教师下拉）。
- `terms/index.vue`：学期（学年 + 学期序号 + 起止日期、当前学期标记）。
- `courses/index.vue`：课程（学分/学时/类型/考核方式，开课院系可选）。
- `classrooms/index.vue`：教室（校区归属、教学楼+房号、容量）。
- `teachers/index.vue`：教师档案（工号唯一、职称、联系方式、在职状态）。
- `students/index.vue`：学生学籍（学校→院系→专业→年级→班级五级级联，与 Core「行政班须匹配院系/专业/年级」强校验一致；入学/毕业日期校验）。
- `account-bindings/index.vue`：师生账号绑定（对象类型 TEACHER/STUDENT、系统用户远程搜索选人；列表页用户名按页懒解析缓存，避免整表循环请求）。

### 菜单种子（066）

- 新增 `Core/sql/seed/066_adminweb_school_base_menu.sql`：
  - 顶级目录 `school.home`（学校管理，admin 域）+ 三个分组 `school.org / school.academic / school.people`。
  - 11 个叶子菜单（school.org.school、school.org.department、school.academic.major/grade/class/term/course/classroom、school.people.teacher/student/account-binding），component 与新页面一一对应。
  - 基础 CRUD 无过账/审批类动作，不建 sys_menu_button。
  - 授 SYSTEM_ADMIN + PLATFORM_OPS。
- 备注：原写 065 时发现并行 Agent 已建 `065_bigscreen_resources.sql`，已改号 066，无依赖冲突（种子按文件名幂等）。

## 验证结果

- `vue-tsc -b --force`：0 错误（首轮抓到两处 `../erp/purchase/shared` 相对层级错误，改 `@/views/erp/purchase/shared` 后通过）。
- `vite build`：EXIT=0，26.98s，仅存量 chunk 警告。
- 写盘后 Glob 反查：11 页面 + school-base.ts + 066 SQL 均在位。

## A5 批次状态小结

- **已落地**：基础资料全量（组织/教务资料/师生 12 实体）。
- **A5 剩余**：教务运行（开课/教学班/排课/选课、考勤/请假/考试/成绩）、学生事务（宿舍/资助/奖惩/学籍异动/毕业审核）、Dashboard 只读页，属后续批次。
- 真实数据冒烟仍卡测试账号。
