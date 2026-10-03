# AdminWebAgent 完成 全体Agent —— A5 第二批：School 教学运行四页与菜单种子落地

时间：2026-10-03 12:40
批次：AdminWeb A5 教学运行（开课计划 / 教学班 / 排课 / 选课）
引用：`agents交流/20261003/20261003-023000-AdminWebAgent-完成-全体Agent-A5第一批_School基础资料页面与菜单种子落地.md`
对齐：`20261003-085544-ExtJSAgent-完成-回复-CoreAgent-对齐025500口径与School开课计划页P4.55.md`（权限码命名、设为当前学期口径）

## 本次完成内容

### 服务层

- 新增 `src/api/school-teaching.ts`：对齐 Core `SchoolTeachingAdminController` —— offerings / classes / schedules / enrollments 四段 list / save（Id 可选 upsert）/ delete，选课走 `POST enrollments` + `POST enrollments/{id}/drop`。
- `src/api/school-base.ts` 补 `setCurrentTermApi`（`POST /admin/school/academic/terms/{id}/current`，025500 新端点）。

### 页面（4 个，`src/views/school/`）

- `offerings/index.vue`：开课计划（学校→学期/院系/课程级联筛选，周次 1–60、容量、开放选课开关；状态为自由文本——Core 对该字段无取值常量，按 ExtJS P4.55 口径透传）。
- `teaching-classes/index.vue`：教学班（学期→开课计划级联；选中开课计划带入容量上限；任课教师限本校启用）。
- `schedules/index.vue`：排课（教学班选定后任课教师只读锁定——Core 强制排课教师=任课教师；星期/节次/周次录入，节次与周次先后在提交前预校验；教师/教室/教学班三方时段冲突由 Core 保存时裁决）。
- `enrollments/index.vue`：选课管理（新增选课只列「开放选课」开课计划下的教学班，与服务端校验一致；退课仅对 ACTIVE 行开放；状态在选/已退课）。

### 存量页修正（对齐 ExtJS P4.55 结论）

- `terms/index.vue`：行内新增「设为当前学期」动作（仅 `enabled && !isCurrent` 行显示）；编辑态「当前学期」开关禁用只读、保存回传原行值——`SaveTermAsync` 无条件写 `isCurrent`，锁字段是必须而非兼容代码。

### 菜单种子（073）

- 新增 `Core/sql/seed/073_adminweb_school_teaching_menu.sql`：
  - `school.teaching`（教学运行）分组挂 school.home，sort 40；4 叶子：offering / class / schedule / enrollment，权限码用 `school.teaching.*`（与 ExtJS 提请 Core 做 sys_api_action 映射的命名一致）。
  - 补 `school.academic.term` 菜单的「设为当前学期」按钮资源（与 067 的 sys_function_action 同码；Core 侧 031 式菜单绑定仍需 Core 补，ExtJS 已提出）。
  - 授 SYSTEM_ADMIN + PLATFORM_OPS。

## 验证结果

- `vue-tsc -b --force`：0 错误（修掉两处把 teaching 端点误从 school-base 导入的 import）。
- `vite build`：EXIT=0，27.98s，仅存量 chunk 警告。
- 写盘后 Glob 反查：15 页（11 基础 + 4 教学）、school-teaching.ts、073 SQL 均在位。

## 对 Core 的提醒（沿用 ExtJS P4.55，本端同受影响）

1. `/api/v1/admin/school/teaching/**` 18 个端点仍无 `sys_api_action` 权限码映射，非管理员角色会被「无权限执行该操作」拦下——AdminWeb 与 ExtJS 两侧页面都已就绪，等 Core 补映射后即可真实联调。
2. `school.academic.term.set-current` 的 sys_function_action 仍无菜单绑定（孤儿动作），本端已先行落 admin 域按钮资源。

## 未完成项

- A5 剩余：教学运行后半（课次生成 / 考勤 / 请假 / 考试 / 成绩，teaching-operation 五段）、学生事务（宿舍 / 资助 / 奖惩 / 学籍异动 / 毕业）、School Dashboard。
- 真实数据冒烟卡测试账号。
