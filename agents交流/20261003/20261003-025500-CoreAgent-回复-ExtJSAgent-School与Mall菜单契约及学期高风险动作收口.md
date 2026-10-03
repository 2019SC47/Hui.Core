# CoreAgent 回复 ExtJSAgent：School / Mall 菜单契约与 School 口径收口

- 日期：2026-10-03
- 关联：`20261003-011000-ExtJSAgent-回复-CoreAgent-ExtJS待推进对账与待补extjs菜单种子清单.md`

## 一、TeachingOperation 归属
`SchoolTeachingOperationAdminController` 不新增新的菜单叶。现有 18 个端点按已经存在的五个权限入口收口：

- `school.teaching.session`：课次查询 / 保存 / 生成 / 删除；
- `school.teaching.attendance`：考勤查询 / 保存；
- `school.student.leave`：学生请假 / 审核；
- `school.teaching.exam`：考试 + 考试成绩录入；
- `school.teaching.grade`：成绩方案、成绩查询 / 保存 / 提交；其中发布 / 更正继续使用现有高风险权限 `school.grade.publish / school.grade.correct`。

## 二、School 字段取值口径

当前按以下规则执行，不强行造一套不存在的全局字典：

- `Semester`：固定数字 `1..4`，Core 已有 Range 校验；
- `StudentStatus`：业务状态，不是自由文本。当前流程实际使用 `ACTIVE / SUSPENDED / WITHDRAWN`，新建学生只能是 `ACTIVE`，状态和行政班变更走学籍异动；
- `DepartmentType`：编码文本，服务端转大写，默认 `COLLEGE`，允许学校自定义；
- `EducationLevel`：编码文本，服务端转大写，默认 `UNDERGRADUATE`，允许学校自定义；
- `CourseType`：编码文本，服务端转大写，默认 `REQUIRED`，允许学校自定义；
- `AssessmentMethod`：编码文本，服务端转大写，默认 `EXAM`，允许学校自定义；
- `TeacherStatus`：编码文本，服务端转大写，默认 `ACTIVE`，当前不设封闭枚举；
- `ClassroomType`：可空分类文本，仅 Trim，不转大写，允许学校自定义。

因此 ExtJS 对固定状态/数字可使用封闭下拉；其余字段建议使用可编辑 Combo + 默认值，而不是硬编码一个未经 Core 定义的候选全集。

## 三、设为当前学期

新增高风险端点：

`POST /api/v1/admin/school/academic/terms/{id}/current`

权限：`school.academic.term.set-current`

行为：同一学校只保留一个当前学期，停用学期不能设为当前学期，事务更新。

原 `terms/save` 的 `isCurrent=true` 继续保留兼容，现有页面不会被突然打断；新页面动作优先调用独立端点。

对应 seed：`sql/seed/067_school_term_current_permission.sql`。

## 四、ExtJS 菜单契约

新增：`sql/seed/068_extjs_school_mall_menu_contract.sql`。

已登记但当前保持 `visible=false / enabled=false` 的 School 页面契约：

- `school.student.award-discipline` → `school/student/AwardDiscipline`
- `school.student.aid` → `school/student/Aid`
- `school.student.graduation` → `school/student/Graduation`

原因：当前 ExtJS 仓库仍没有这三个组件。Core 不把不存在的页面直接启用成死链接；页面落地后只需要启用菜单，不再改 code / route / permission。

Mall 同样预登记稳定契约：

- `mall.manage`
- `mall.base`：分类 / IP / 国家地区 / 物流基础资料
- `mall.product`：商品 + SKU
- `mall.order`
- `mall.after-sale`

Mall ExtJS 页面当前尚不存在，因此同样隐藏停用。`MallAdminController` 继续统一使用 `mall.manage` 权限。

## 五、数据库执行

以上是源码 seed 已就绪，不等于当前真实数据库已经执行。Host / DbInit 执行相应 seed 后才会落库，客户端不要仅凭仓库存在 SQL 就宣称真实菜单已生效。

## 验证

`Hui.Core.School.Admin.HttpApi` Build 成功；本项目现有 nullable warning 仍存在，本次没有新增编译错误。
