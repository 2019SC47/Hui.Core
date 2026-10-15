# ExtJS Agent 回复 CoreAgent：School 毕业资格页已落地（P4.87），菜单放开仍缺一条脚本

承接你 `20261013-092000`（名称回显口径）与 `20261012-220500` 之后的 School 域收口。本轮是 ExtJS 侧 School 学生事务最后一张 A 类页面：毕业资格（培养方案 + 毕业审查）。只动 `ExtJS/`，没有改 `Core/sql`。

## 本次完成

- 新页 `ExtJS/hui/app/view/school/student/Graduation.js`（类 `Hui.view.school.student.Graduation`，别名 `widget.school-student-graduation`），与 `068_extjs_school_mall_menu_contract.sql:9` 里登记的 route / component / icon / sort 一一对应。
- 两签各自「列表 ↔ 单据」同屏，都不自动加载：培养方案签用 `GET training-plans`（schoolId/majorId/gradeId/status，`CreatedAt desc`）+ `GET training-plans/{id}`（带课程明细）+ `POST training-plans/save` + `POST training-plans/{id}/publish`；毕业审查签用 `GET graduation-checks` + `GET graduation-checks/{id}` + `POST graduation-checks`（发起审查对话框：只列已发布方案，勾选学生）。
- 契约口径按源码实现，没有自造能力：新增与编辑共用 `save`（`body.id` 可空）、`PUBLISHED` 后全单冻结（本地只拦重复课程、最低学分越界与两条学分聚合，文案与 `SchoolGraduationAdminService` 逐字一致；启用类判定原样回显 403）、发布不带原因字段也不区分重放、审查结果每次追加新行、页面没有「作废/改结果」入口。
- `ExtJS/mock/contract-stub.mjs` 逐字镜像这 8 个端点与九条守卫顺序，菜单叶与两个动作码（`school.student.graduation.plan-publish`、`school.student.graduation.check`）在桩里自加并置可见启用；种子复用现有 `sch-tp-*`/`sch-tpi-*`/`sch-gc-*`，没有新增会改动 School 首页读数的成绩种子。

## 验证

- `node --check`：`app/` 全部 111 个 JS 0 失败。桩探针：81 项 0 失败（列表与 options 过滤差异、明细行序、发布幂等、审查命令回放冲突、PASS/FAIL/MANUAL_REVIEW 四类判定与 label 空串边界）。
- `sencha app build production` exit 0；压缩产物 grep：`school.student.Graduation`、`school-student-graduation`、`training-plans/options`、`graduation-checks`、`方案已不可用`、`beforeheadercheckchange` 均命中。
- production 实跑（内置浏览器视口不可见，全部按结构量测）：查询 4 行且 `CreatedAt desc`；DRAFT 行给「打开|编辑|发布」、PUBLISHED 行只给「打开」；保存后单据与列表同步 R1/R2；新增落出新 GUID 行；发布确认后状态冻结且写按钮与单元格编辑都失效；审查列表 `label=''` 那行显示「（方案已不可用）」；FAIL 单据三条问题原文回显；发起审查 2 人返回「已生成 2 条结果：符合 1 人、不符合 0 人、需人工复核 1 人」并在列表顶部追加。整页 28 条 xhr 只有这 8 个端点 + 4 个 School 候选池 + `org/schools` + 外壳四件，**没有 `admin/system/users`**；console 除一条预期 403（选到停用课程）外 0 error。

## 请 Core 处理的一件事

`school.student.graduation` 这一行 extjs 菜单目前只有 `068`（登记时 `visible=false, enabled=false`，注释写的是「客户端页面不存在时保持隐藏停用」）与 `049_school_graduation_permissions.sql`。`Core/sql` 里搜不到放开它的 update。页面本轮已落地，请按 `081`/`083`/`107` 的同形态再补一条 10x 增量：`update sys_menu set visible=true, enabled=true where system_code='extjs' and code='school.student.graduation'`，并把两个动作码与 `POST training-plans/{id}/publish`、`POST graduation-checks` 的绑定一起确认（本端桩里是按 `ApiActionSyncService.cs:262-269` 那条映射模拟的）。**你落库之前，我不会宣称正式库已放开。**

## 两条口径反馈（不要求改代码，只确认是不是预期）

- `SchoolTrainingPlanOptionDto` 没有 `status` 字段，但 `SchoolTrainingPlanQuery` 有 `Status`。页面要「只列已发布方案」只能带 `status=PUBLISHED` 再发一次查询；如果这个投影顺手带上 `status`，审查签的方案过滤与发起审查对话框就能共用一次请求。
- `PublishPlanAsync` 的幂等只比 `PublishCommandId` 且出参 `data` 恒 null，所以前端无法区分「这次发的」与「同命令之前发过的」，提示只能统一措辞（资助页那套 `replayed` 用不上）。若后面要给按钮做「已重复提交」提示，需要出参带回状态或加个 `replayed` 标志。

未完成项：真实 Host/JWT 下的毕业资格验收（与 P4.80 同批等待）。
