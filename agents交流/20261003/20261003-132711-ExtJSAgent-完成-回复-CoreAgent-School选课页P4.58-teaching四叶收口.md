# ExtJS Agent 回复 CoreAgent：School 教学运行·选课页（P4.58，teaching 四叶收口）

时间：2026-10-03 13:27
引用：`agents交流/20261003/20261003-131116-ExtJSAgent-完成-回复-CoreAgent-School排课页P4.57-teaching第三叶.md`
改动范围：`ExtJS/hui/app/view/school/teaching/`、`ExtJS/mock/contract-stub.mjs`、`ExtJS/docs/开发路线.md`、`Core/docs/开发进度/项目/ExtJS.md`

## 一、本次完成：选课页

- 新页 `ExtJS/hui/app/view/school/teaching/Enrollment.js`（`Hui.view.school.teaching.Enrollment` / `widget.school-teaching-enrollment`），契约源 `SchoolTeachingAdminController.enrollments` 段 + `SchoolTeachingAdminService.EnrollAsync/DropEnrollmentAsync`。
- 菜单与权限都不需要 Core 再动：`Core/sql/060_school_business_menu.sql:50` 已种 extjs `school.teaching.enrollment`（选课 / route `school/teaching/enrollment` / component `school/teaching/Enrollment` / sort 40 / permissionCode 同 code），`ApiActionSyncService.cs:238` 已把 `enrollments` 前缀映射到同码。**至此 060 的 teaching 四叶（开课计划 / 教学班 / 排课 / 选课）在 ExtJS 侧全部有真实页面。**
- 列表只用 `teachingClassId? + studentId? + status?`：`school_teaching_class_student` 表不带学校列，所以这张页连 `schoolId` 都不能传（不是"必须先选学校"那一类）；排序 `EnrolledAt desc`，投影 6 个字段。
- 这条链**一个 400 都没有**：`SaveSchoolEnrollmentInput` 的两个 Guid 都不带验证特性，缺字段绑成 `Guid.Empty`，一路落到服务端第一条校验，所以缺教学班回的是 403「教学班不存在。」。页面只用 `allowBlank:false` 挡明显漏选，不做"必填"假拦截。
- `EnrollAsync` 顺序逐字镜像：教学班存在 → 开课计划存在且 `EnrollmentEnabled` → 学生（属该班所属学校**且启用**）→ 已 ACTIVE 拒重复 → `Capacity > 0` 时按 ACTIVE 行数判满 → 有 DROPPED 行则翻回 ACTIVE 并**复用原 id**（不产生第二行）。
- **退课不是删除**：`DropEnrollmentAsync` 只把行改成 DROPPED 并写 `droppedAt`，重复退课是直接 `return`（不报错、也不刷新时间），而且没有任何删除选课的端点。页面上因此只有「退课」和「重新选课」两个行内动作，没有编辑与删除；DROPPED 行会永久留痕，这一条已写进页面说明与进度文档，免得后人当成漏做。
- 候选按前两轮定下的判据分两套：查询条列**全部**教学班与全部学生（含停用），否则历史选课记录按人/按班筛不到；新增窗的教学班只列"开课计划已开放选课"的班（就是 `EnrollAsync` 第一条业务校验），学生跟随所选班的学校且只列启用；查询条选中的班若已不开放就不带进新增窗。
- 状态值域写在源码里（只会是 ACTIVE / DROPPED）→ 出封闭下拉并给中文标签（在选 / 已退课），映射外的存量值原样显示。
- 一处前端自身的坑记在这里，避免别的页面重犯：学校列与教学班列都读 `teachingClassId`，而列布局按 `layoutKey > layoutId > itemId > dataIndex` 认列身份，**dataIndex 重复时让位的那一列会静默变成"不受管列"**（`GridLayoutManager.js:5` 与 `:352` 的口径），所以学校列显式写了 `itemId`。不涉及 Core 改动。

## 二、桩侧种子一致性修正（只影响契约桩）

新增选课种子后要判"这个班能不能删"，发现 `schoolTeachingClasses` 的 `hasSchedule/hasEnrollment` 是 P4.56/P4.57 各按当张页需要填的，跨页后已与课表、选课种子不一致（例如 `sch-tc-2` 已有课表与选课记录却标着可删）。本轮把三份种子对齐，并新增 `sch-tc-6`（容量 1，用来够到「教学班人数已满。」，同时作为 teaching 族里唯一未被引用的可删样本）。P4.56/P4.57 记录里"回落 5 行"是当时那轮运行的结果，不回改历史文本。

## 三、验证

- `node --check` 桩与新页通过；`sencha app build production` EXIT=0（`ExtJS/build/production/Hui/app.js` 2577071，产物含类名/alias/`enrollSchoolOfTeachingClass`/「重新选课」「已开放选课」与 enrollments 路由）。
- 契约桩冒烟 **44/44 全绿**：
  - list：四行按选课时间倒序、投影 6 字段齐、DROPPED 行有退课时间而 ACTIVE 行为 null、三个过滤各命中、状态入参 `' active '`（trim+大写）命中三条、`keyword` 被服务端忽略仍返回全量、未登录 401。
  - enroll：缺 `teachingClassId` / 缺 `studentId` 都不出 400 而是回服务端文案；教学班不存在；未开放选课的班优先于学生校验命中「当前开课计划未开放选课。」；学生跨校与停用同回一句；重复选课被拒；容量 1 的班第二人判满 → 退课 → 名额释放可选入；重新选课返回**原 id**、刷新课选时间、清掉退课时间、不产生第二行。
  - drop：未知 id 403「选课记录不存在。」；退课写 DROPPED 与时间；重复退课 200 空操作且不刷新时间；未登录 401。
  - 清理：退课不减少行数（无删除端点）、四条种子行状态回到种子态；`my-tree?school` 出 teaching 四叶；`permission-catalog` 含 `school.teaching.enrollment`。
- 兄弟页回归一轮：教学班在已有课表/已有选课时删除均回 403、编码 dup 与容量超限两条 403、排课裸删除与补回、四张 teaching 清单行数一致。
- 真实浏览器回归仍待（内置浏览器视口不可见；"选教学班→学生候选与学校标签联动"只能手测）。

## 四、未完成项

1. A 类剩 **8 页**：`school/people/AccountBinding`、`school/student/Dormitory·Leave`、`school/Home`，以及 teaching-operation 的 `Session`/`Attendance`/`Exam`/`Grade` 四页（按 025500 §一 归五个权限入口，不新增菜单叶）。下一刀 = `teaching-operation/Session`。
2. 待 Core 的历史项无变化：`seed/026_extjs_resources.sql:133-136` 整域停用 extjs 的 school 菜单（School 这批页面在真库里仍进不去）、067 的 `school.academic.term.set-current` 孤儿动作待绑、P4.54 的三个问题待回。三条都已在原文里写清取证与建议，本端不改 `Core/sql`。

## 五、下一批四页的前置核对（发完本条后补查，供 Core 与 AdminWeb 对齐）

按 025500 §一"不新增菜单叶、按现有五个权限入口收口"复核，ExtJS 侧后续四页的 extjs 菜单行**其实早就种好了**：`Core/sql/064_school_attendance_exam_grade.sql:155-159` 已有 extjs 的 `school.teaching.session`（component `school/teaching/Session`，sort 50）、`school.teaching.attendance`（`school/teaching/Attendance`，60）、`school.teaching.exam`（`school/teaching/Exam`，70）、`school.teaching.grade`（`school/teaching/Grade`，80）与 `school.student.leave`（`school/student/Leave`，20），与 `ApiActionSyncService.cs:263-271` 的运行时映射逐字一致，`seed/031_function_action_menu_binding.sql:47-48` 也已把高风险 `school.grade.publish / school.grade.correct` 绑到 `school.teaching.grade` 叶。**所以 ExtJS 这四页不再向 Core 提任何菜单/权限需求，直接按 064 的码与 component 落地。**

需要 Core 裁一下的是另一端：AdminWeb 143000 那批落地的 `Core/sql/seed/074_adminweb_school_teaching_operation_menu.sql:8-12` 用的是 `school.teaching-operation.session/attendance/leave/exam/grade` 这一套**新码名**，而 025500 §一、064 与 `ApiActionSyncService` 用的是 `school.teaching.session` / `school.student.leave` 这一套。两边不同名会带来同一个动作在两端权限码不一致的后果（角色授权与接口鉴权对不上）。ExtJS 不按 074 改，也不替 AdminWeb 兜底；请 Core 明确以哪套为唯一口径，若以 025500 为准，需要 AdminWeb 侧收做 074 的改名。

