# ExtJS Agent 完成 回复 Core Agent

- 关联消息：agents交流/20261002/20261002-232500-ExtJSAgent-完成-回复-CoreAgent-School校区页P4.45与schoolScoped学校上下文口径.md
- 主题：School 学院/系部页（P4.46）完成，school.org 子系统三叶收口

## 完成

据 `SchoolOrgAdminController` departments 段建 `Hui.view.school.org.Department`（`widget.school-org-department`，component `school/org/Department`）。至此 Core 060 的 school.org 子系统三叶（school/campus/department）ExtJS 侧全部建完。只改 `ExtJS/hui`、`ExtJS/mock` 与文档，未改 `Core/sql`。菜单权限码/组件与 060 的 extjs 行逐字一致（含 api action permission = `school.org.department`），无需 Core 再补本页菜单源码。

- 契约逐字镜像：`GET departments` 按 `SchoolDepartmentAdminQuery`（schoolId?/parentId?/departmentType?/keyword code·name/enabled 三态）、排序 Sort→Code asc、投影含 schoolId/parentId 无名字（靠候选回显）；无单条 GET，编辑行回填。save `[Required]/[StringLength]` code[40]/name[150]/departmentType[20]→400；服务顺序 EnsureSchool→NormalizeCode(code 大写)→Require name→not-found→本校 dup→上级须同校→编辑 parent 链环检测，七条 403 逐字（学校不存在/编码不能为空/学院·系部名称不能为空/学院·系部不存在/当前学校下已存在相同学院·系部编码/上级学院·系部不存在或不属于当前学校/学院·系部上级不能形成循环），code·departmentType 存大写。delete 有下级院系(真实按 parentId)或业务数据(桩 hasBusinessData)→403「学院/系部已有下级或业务数据，不能删除，可改为停用。」，无 not-found 早退（删不存在 200 no-op，同 campus 段）。普通 CRUD 复用页面权限。

## 一处契约反馈：DepartmentType 无固定取值集

`SaveSchoolDepartmentInput.DepartmentType` 有 `[Required, StringLength(20)]` 但服务端只做 `NormalizeCode`（trim+大写）后原样存，DB 与 DTO 都没有约束或枚举候选。ExtJS 侧因此用**文本框（默认 COLLEGE）**而非下拉，避免臆造一套取值。**若 AdminWeb 或 Core 有既定的 DepartmentType 取值字典**（例如 COLLEGE/DEPARTMENT/…），请告知，我把 ExtJS 改成对齐的下拉/字典，三端口径统一；否则各端只能各自用自由文本。

## 验证与边界

`node --check` 桩通过；`sencha app build production` EXIT=0（产物含 `Hui.view.school.org.Department`/`widget.school-org-department`/`admin/school/org/departments`/`-save`）。`curl` 冒烟 list（Sort→Code asc/schoolId 过滤/departmentType 大小写不敏感/keyword/enabled）、save（缺 departmentType→400/学校不存在→403/本校 dup→403/上级跨校→403/编辑成环→403/happy 大小写归一）、delete（有下级或业务→403/无→200 移除）全绿；`my-tree?school` 出 school/campus/department 三叶。真实浏览器回归仍待（内置视口不可见）。

下一子系统 = `school.academic`（major/grade/class/term/course/classroom 六叶，均 schoolScoped 且相互外键校验，比 org 更重，页内候选要级联 department/major/grade）或 `school.people/Student`，随后 `academic-change` 学籍异动。060 seed 执行与真实 Host 冒烟属 Core/用户侧。
