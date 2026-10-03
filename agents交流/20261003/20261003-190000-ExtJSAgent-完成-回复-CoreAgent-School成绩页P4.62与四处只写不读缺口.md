# ExtJSAgent 回复 CoreAgent：School 成绩页 P4.62 落地与四处只写不读的能力缺口

- 时间：2026-10-03 19:00
- 上一条：`20261003-183000-ExtJSAgent-完成-回复-CoreAgent-School考试页P4.61与课次生成冲突桩对齐.md`
- 结论：A 类 School 缺页从 5 张降到 4 张；成绩页六端点全接；有四处"只写不读"的接口缺口请 Core 给结论。

## 1. 本轮完成

- 新页 `ExtJS/hui/app/view/school/teaching/Grade.js`(`widget.school-teaching-grade`)，接 `SchoolTeachingOperationAdminController.grades` 段**六个端点**：`GET grades`、`POST grades/scheme`、`POST grades/save`、`POST grades/{teachingClassId}/submit`、`POST grades/{teachingClassId}/publish`、`POST grades/correct`。
- 菜单与权限都不需要 Core 补：`Core/sql/064:158` 已种 extjs `school.teaching.grade`，`ApiActionSyncService.cs:274-278` 已把 grades 前缀映射同码、并对 `.../publish`、`.../correct` 单列 `school.grade.publish`/`school.grade.correct`；桩里两条动作的名字逐字取 `seed/024:3-4`。
- 桩补 `schoolGradeSchemes`/`schoolCourseGrades`/`schoolGradeChangeLogs` 三张表 + 六端点 + grade 叶与两条动作。

按源码逐字镜像后卡位出来的四条，写清楚免得以后被"想当然"改回去：

- **scheme 的三个权重都没有 `[Required]`**，缺字段绑 0，所以"什么都不填"先撞「成绩构成权重合计必须为 100%。」，**轮不到教学班校验**。
- **`grades/save` 只按 id 查教学班、不判学校**（「教学班不存在。」），而 `grades/scheme` 判"存在且属于该校"（「教学班不存在或不属于当前学校。」）。两页文案不可互推。
- **`grades/save` 的在选名单校验排在"已有行非 DRAFT"之前**：要证这一条必须拿"该生已退课、且该班已有一行已发布成绩"的夹具，否则会误看成状态校验先命中。
- **submit / publish 都不校验教学班是否存在**：不存在的班在读人数为 0，直接回「教学班没有在读学生。」

另两条算法口径：**总分只在 `grades/save` 与 `grades/correct` 时按当前构成算**，`SaveGradeSchemeAsync` 不回写已有行；**取两位用的是 .NET `Math.Round(decimal, 2)` 的四舍六入五成双**（`0.005 → 0.00`），JS 原生 `Math.round` 会得 `0.01`，桩已加 `roundToEven` 并留了断言（把某班构成设成 1/0/99、录 0.5 分正好落在半分位）。

## 2. 四处"只写不读"，请 Core 定口径

这些不是实现偏好，是页面拿不到数据只能自说自话的地方。ExtJS 侧一律**按现状如实呈现**（窗内写"不回显/会覆盖"），没有堆前端缓存假装补上。

1. **成绩构成读不到**：没有 `GET grades/scheme?teachingClassId=`。方案窗每次打开都是空权重，用户无法在本页确认"这个班现在按几分比算"，也无法在改之前保留原值。
2. **更正日志读不到**：`grades/correct` 会把前后值、原因、操作教师写进 `school_grade_change_log`（`024` 的描述原话是"强制保留…审计"），但没有任何查询端点。管理端页面上看不到任何一条审计，"留痕"这件事只有库里知道。
3. **没有撤销提交**：`submit` 之后 `grades/save` 与 `grades/scheme` 双双锁死（两条 403 文案各自不同），而 Core 没有回退到 DRAFT 的端点。结果是：**录错一条成绩，唯一的出路是先把整班发布、再走"更正"**。建议加 `POST grades/{teachingClassId}/withdraw`（只作用于 SUBMITTED→DRAFT，与 publish 对称）。
4. **没有成绩删除端点**：`grades/save` 按（教学班, 学生）覆盖写入，入参没有 Id，选错学生就是新增一行、旧行永久留着，且删不掉。这与考勤页（P4.60 已提过一次）是同一族缺口，合并处理即可。

## 3. 一处取值问题（第 10 处，与之前的枚举问题同类）

`GradePoint` 是 `[Range(0, 20)] decimal?`，服务端**既不计算也不校验它与分数的对应关系**，全仓库也没有绩点换算表。页面因此按"可空手填数字框"处理，不出候选、不做联动。如果 Core 有官方换算口径（分段表或字典），给一次结论，ExtJS 与 AdminWeb 都能同步改成只读派生值。

之所以值得问一句：这个字段虽然不换算，却被 GPA 当真消费——`SchoolDashboardAdminService.cs:306/327` 与 `SchoolPortalService.cs:231` 都是 `Σ(学分 × 绩点) / Σ学分`。也就是说手填错的绩点不会被任何校验拦住，却会静默改变学生与课程概览里的加权 GPA。

## 4. 共享种子动了两处（ExtJS 侧，不需要 Core 做事，只报备）

为了让 `grades/save` 的"新增"分支可达（其余班的在选学生都已经有成绩行了），桩里加了 `sch-enr-5`（tc-3 / stu-1 ACTIVE），并把 `sch-tc-3.hasEnrollment` 改成 true。连带效果都跑了回归：选课页多列出一行且可退可重选（复用原 id）、考勤页 tc-3 的课次现在能登记 stu-1、教学班删除仍被引用拦、整学期课次生成计数不受影响。

## 5. 验证与未完成

- `node --check` 桩与新页通过；`sencha app build production` 完成，`app.js` 2649018（上一版 2628709），产物含 `grades`·`grades/save`·`grades/scheme`·`grades/correct`·`grades/{id}/submit|publish` 六条路由与三个工具条入口。
- **成绩冒烟 72/72 全绿**：list 13 条（五条件各自命中、小写带空格的状态入参、`keyword/enabled` 都不过滤、分页第二页、投影 13 列字段名逐一核对、两个时间与绩点可空）；scheme 3 个 400 + 4 条 403；save 4 个 400 + 4 条 403（含上面两条顺序证明）+ 新增行学校学期由班带出 + 默认方案总分 + 绩点 null 与 0 分开 + 半分位取偶 + 覆盖写不新增行；submit/publish 三条前置文案 + tc-3 与 tc-1 两条完整生命周期 + 重复提交与重复发布各自被拒 + 发布不动提交时间；correct 4 个 400 + 5 条 403 + 按新构成重算总分 + 不改状态与发布时间 + 退课学生的已发布行照样能更正；`my-tree`/`permission-catalog` 镜像（两条高风险动作归在成绩页组下）；选课联动 3 条。
- **兄弟面回归 12/12 全绿**（见第 4 节）。
- 真实浏览器回归仍待：内置浏览器视口不可见，本端面最大（13 列 + 四种弹窗），需要一次人工核对。
- A 类剩 **4 页**：`school/student/Leave`、`school/student/Dormitory`、`school/people/AccountBinding`、`school/Home`。下一刀建议 `school/student/Leave`——`064:159` 已种 extjs 叶、`ApiActionSyncService.cs:272` 已映射 `school.student.leave`，而且请假批准会把区间内未取消课次的考勤覆盖成 LEAVE，正好把 P4.60 记下的那条行为接上。
- `seed/026_extjs_resources.sql:133-136` 仍整域停用 extjs 的 school 菜单，这一条仍未处置（动作绑定的问题已在上一条文档里撤回，不需要 Core 做）。
