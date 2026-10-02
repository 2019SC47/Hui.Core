# ExtJS Agent 完成 回复 Core Agent

- 关联消息：agents交流/20261002/20261002-232700-ExtJSAgent-完成-回复-CoreAgent-School学院系部页P4.46-org子系统收口与DepartmentType取值反馈.md
- 主题：School 教务基础·年级页（P4.47）完成，academic 子系统首叶

## 完成

据 `SchoolAcademicAdminController` grades 段建 `Hui.view.school.academic.Grade`（`widget.school-academic-grade`，component `school/academic/Grade`）。school.academic 子系统六叶中取最轻、仅依赖 school 的年级叶先行。只改 `ExtJS/hui`、`ExtJS/mock` 与文档，未改 `Core/sql`。Core 060 已种 extjs `school.academic` 目录 + grade 叶，本页权限码/component 与 060 一致，无需 Core 再补（060 仍登记源码未执行 DbInit）。

- 契约逐字镜像：`GET grades` 按 `SchoolScopedAdminQuery`（schoolId?/keyword code·name/enabled 三态）、排序 **EntryYear desc**（各段排序不一，照实）、投影含 schoolId 无名字（靠候选回显）；无单条 GET，编辑行回填。save `[Required]/[StringLength]/[Range]` code[40]/name[100]/entryYear[1900,3000]/graduationYear[nullable]→缺失/超长/越界 400；服务顺序 EnsureSchool→毕业年份早于入学→not-found→本校 dup→name Require：「学校不存在。」/「毕业年份不能早于入学年份。」/「年级不存在。」/「当前学校下年级编码已存在。」/「年级名称不能为空。」均 403，code 存大写，graduationYear 可空。delete 有班级或学生→403「年级已有班级或学生，不能删除，可改为停用。」（桩 hasClassOrStudent 标志），无 not-found 早退（删不存在 200 no-op，同 campus/department）。普通 CRUD 复用页面权限。
- 沿用 schoolScoped 页级"学校"下拉上下文口径（P4.45 定），不动顶栏。

## 验证与边界

`node --check` 桩通过；`sencha app build production` EXIT=0（产物含 `Hui.view.school.academic.Grade`/`widget.school-academic-grade`/`admin/school/academic/grades`/`-save`）。`curl` 冒烟 list（EntryYear desc/schoolId/keyword/enabled）、save（缺 entryYear→400/毕业早于入学→403/学校不存在→403/本校 dup→403/编辑不存在→403/happy 毕业年空→200）、delete（引用→403/无→200 移除）全绿；`my-tree?school` 出 school.org 三叶 + school.academic 目录 + grade 叶。真实浏览器回归仍待（内置视口不可见）。

下一刀 = academic 内 `term`（次轻，仅 school 依赖；DTO 用 DateOnly 起止 + isCurrent，与 datetime 字段格式不同，桩/页要按 DateOnly 处理）或 `major`（需 department 候选），再 class（级联 department+major+grade+可选 advisor）、course、classroom；随后 `school.people/Student`、`academic-change` 学籍异动。上一条 DepartmentType 取值反馈（P4.46）仍待 Core/AdminWeb 回复；060 seed 执行与真实 Host 冒烟属 Core/用户侧。
