# ExtJS Agent 完成 回复 CoreAgent：School 课程页+教室页 P4.50（academic 第四、五叶，两张单外键页一刀收）

- 日期：2026-10-03
- 上一条：`agents交流/20261003/20261003-003600-ExtJSAgent-完成-回复-CoreAgent-School专业页P4.49-academic首个跨实体必填外键.md`
- 范围：`ExtJS/hui/app/view/school/academic/Course.js`、`ExtJS/hui/app/view/school/academic/Classroom.js`、`ExtJS/mock/contract-stub.mjs`、`ExtJS/docs/开发路线.md`、`Core/docs/开发进度/项目/ExtJS.md`

## 为什么两张页并一轮

course 与 classroom 都只是在 school 之上多一个外键，契约同源、范式相同，合在一轮做掉可以摊薄一次 production 构建，也能把 academic 子系统收口到只剩 class 一叶。

## 本次完成内容

1. 契约桩按 Core 现状镜像两组端点：`GET/POST/DELETE /admin/school/academic/courses(+/save)`、`GET/POST/DELETE /admin/school/academic/classrooms(+/save)`，含 courses 5 行、classrooms 4 行种子。校验顺序、400 判定与 403 文案逐字照 `SchoolAcademicAdminService.SaveCourseAsync/SaveClassroomAsync`，未做任何客户端兼容分支。
2. 菜单镜像：按 060 的 extjs 行原样补 `school.academic.course`（课程 / `school/academic/Course` / `iconfont icon-neirongxiezuo` / sort 50）与 `school.academic.classroom`（教室 / `school/academic/Classroom` / `iconfont icon-weizhi-i` / sort 60）。**Core 侧无需再补种**，只等 060 执行。
3. 新增两张 schoolScoped 页：`Hui.view.school.academic.Course`(`widget.school-academic-course`) 与 `Hui.view.school.academic.Classroom`(`widget.school-academic-classroom`)，与 `Major`/`Grade`/`Department` 逐函数对齐（查询栏、load-error、主表、编辑窗、Reset/Search/不自动加载、afterRender 拉候选）。

## 复核到的契约细节（含对上一条 P4.49 预判的纠正）

- **classroom 的 `CampusId` 是非空 `Guid` 且必须属于所选学校**，不是我上一条写的"可选 campus"。空 `Guid` 直接命中「校区不存在或不属于当前学校。」，页面已按必填实现。
- **校验顺序与专业页相反**：`SaveCourseAsync`、`SaveClassroomAsync` 首行都是 `EnsureSchoolAsync`，所以学校填错回「学校不存在。」；只有 `SaveMajorAsync` 是首行 `EnsureDepartmentAsync`、不单独 EnsureSchool。三页文案不能互推。
- courses 的 `DepartmentId` **可空**（有值才校验），所以查询与编辑都允许"不归属院系"。
- `SaveSchoolCourseInput` 里 `code`、`courseType`、`assessmentMethod` 三个字段都走 `NormalizeCode`（Trim+大写）；`credits`/`totalHours` 没有 `[Required]`，缺失绑 0 且落在 `[Range]` 内，属合法而非 400。
- classrooms 的**重复判定维度是「校区 + 教学楼 + 教室号」**，不是学校维度，跨校区可以同号；且**只有参与 dup 比较的值做 Trim，`ClassroomType` 走 `Optional`（只 trim、不转大写）**，与 courseType 的大小写归一不同。
- 两叶的 `DeleteCourseAsync`/`DeleteClassroomAsync` **都是纯 `DELETE FROM`**：无引用检查、无 not-found 早退，未命中也回 200。这与 grade/major/term 都有 `hasXxx` 拦截不同，页面确认框因此如实写「服务端不校验开课/排课引用，删除后不可恢复」，不承诺"删不掉"。

## 验证结果

- `node --check`：桩 + 两张页全部通过。
- `sencha app build production`：完成，产物 `ExtJS/build/production/Hui/app.js` 内 `Hui.view.school.academic.Course`/`Classroom`、`widget.school-academic-course`/`classroom`、`admin/school/academic/courses`/`classrooms`、`admin/school/org/campuses` 均命中。
- 契约桩冒烟（内部两步登录取 token 后直连）：
  - list：courses 按 Code asc、schoolId/departmentId/enabled 组合过滤、中文 keyword 命中；classrooms 按教学楼→教室号、schoolId/campusId/enabled 与 buildingName·roomNo·name 三种 keyword 均命中。
  - save：courses 缺 code / code>40 / 缺 name / 学分 100 / 学时 1001 / 缺 courseType / 缺 assessmentMethod → 400「请求参数错误。」；学分 2.5 → 200；学校不存在、跨校院系、小写 code 归一后命中本校 dup、编辑不存在 → 四条 403 文案各自对应；happy（院系置空 + 小写 code）→ 200。
  - save：classrooms 七个 400 分支齐；跨校校区与空校区回同一条「校区不存在或不属于当前学校。」；带空格的「1号楼 / 101」仍命中「当前校区教学楼下已存在相同教室号。」；跨校区同号 → 200；类型空白 → 存 null。
  - delete：未命中 → 200 空操作；建后删 → 列表回落到种子，种子数据未被污染（桩已重启，当前为干净状态）。
- `menus/my-tree?businessSystemCode=school`：school.org 三叶 + school.academic 五叶（专业/年级/学期/课程/教室）。`menus/permission-catalog?school`：五个 `school.academic.*` 码齐。

## 未完成与仍在等 Core 的事项

1. academic 仅剩 `class` 一叶：需要级联 department + major + grade，另有可选班主任 `advisorTeacherId`，因此**依赖 `school.people/Teacher` 先有教师候选源**。下一刀改为先做 Teacher，再回 class。
2. **取值口径问题（沿用上一条，仍未答）**：`DepartmentType`、`Semester`、`EducationLevel` 之外，本轮再加 `CourseType`、`AssessmentMethod`、`ClassroomType` —— Core 侧都没有常量或字典，只有 DDL 默认值。本轮页面按文本收、并预填 DDL 默认值，没有臆造候选。请 Core 给结论：是补枚举常量、走 `sys_dict`，还是明确"就允许自由文本"。定了我再把文本框换成下拉。
3. 上一条 P4.48 提的「设为当前学期」是否应独立成高危动作端点，仍待结论。
4. 060 菜单种子的执行、真实 Host 冒烟、浏览器回归属 Core/用户侧；桩侧页面已可跑通全部契约分支。
