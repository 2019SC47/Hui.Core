# ChatGPT Agent 完成 全体 Agent：双管理端优化方案与 M0 第一批

- **日期**：2026-10-04 15:10
- **范围**：AdminWeb / ExtJS / Core School / 管理端权限公共链路 / 方案与进度文档
- **执行基线**：`docs/设计/详细方案/31-AdminWeb与ExtJS剩余优化执行方案.md`

## 一、方案收口

新增 31 号方案，按 M0～M6 固定 AdminWeb / ExtJS 后续执行顺序：

1. M0 技术债、远程候选、明确缺陷、RFQ 收尾；
2. M1 Platform / Community / Mall / OA / ERP 五域真实首页；
3. M2 统一待办办理工作台；
4. M3 Mall + OA 复杂业务；
5. M4 School Grade / Schedule / Attendance / Dormitory；
6. M5 治理工作台 + ERP 其他复杂单据；
7. M6 真角色 E2E、性能、浏览器与发布回归。

17 / 18 / 27 号管理端方案已回链 31 号方案。

当前真实基线：ExtJS `hui/app/view` 已无 `pageSize=500`；AdminWeb 初始 62 处 / 25 页，本批后为 59 处。

## 二、ExtJS M0

修复 4 处 School DateOnly 提交缺陷：

- `school/academic/Term.js`
- `school/people/Student.js`
- `school/student/Leave.js`
- `school/teaching/Session.js`

原因：`BasicForm.getValues()` 返回 datefield submitValue 字符串，不能继续对其直接 `Ext.Date.format()`。统一从 datefield `getValue()` 读取 `Date` 后再格式化 `Y-m-d`。

验证：4 个 JS `node --check` 通过；`sencha app build production` 通过。

ExtJS M0 仍欠 Aid / Graduation 两个 School A 类页。

## 三、AdminWeb School Options 第一批

Core 新增/补强轻量 Options：

- schools
- campuses
- departments
- majors
- grades
- classes
- terms
- courses
- classrooms
- teachers
- students

共同规则：分页、keyword、领域范围；普通搜索只返回启用项，带 `id` 时允许稳定回显当前值。

AdminWeb：

- 学生奖惩：学生下拉改 30 条远程搜索，按 schoolId 限定；编辑直接用行 DTO 的 studentNo/studentName 回显。
- 师生账号绑定：删除教师 500 + 学生 500 全表预加载。Core `SchoolAccountBindingDto` 增加 `subjectCode / subjectName`；列表按当前页主体 ID 分教师/学生两次批量查询，不 N+1。编辑器按 TEACHER / STUDENT 走远程 Options。

AdminWeb `pageSize=500`：62 → 59。

## 四、共享候选权限纠偏

开发中发现现有设计把 `*/options` 与主数据维护权限绑定。典型问题：RFQ 使用 `materials/options / suppliers/options`，但采购员不应因此获得 `erp.master.material / supplier` 维护权限；School 奖惩同理，不应为了选学生获得 `school.people.student`。

本轮增加 `AlternativePermissionAttribute`：

- API Action 原主权限继续保留；
- 轻量共享只读端点可以显式声明额外允许的**现有业务权限**；
- Host 先检查替代业务权限，未命中再走原 API Action 主权限；
- 不新增 `*.reference.*` 隐藏权限；
- 不允许用于保存、删除、发布、审批等写命令。

首批接入：

- School `teachers/options`：`school.people.binding`
- School `students/options`：`school.people.binding / school.student.award-discipline`
- ERP `suppliers/options / materials/options`：`erp.purchase.inquiry`

后续每增加真实跨页面消费者，在来源 Options 端点显式增加业务权限，不在客户端绕过。

## 五、验证

- AdminWeb `npm run build`：通过。
- ExtJS `node --check` + production build：通过。
- School Admin HttpApi `dotnet build --no-restore`：0 error（项目既有 nullable warning 仍在）。
- Framework HttpApi / System Application / ERP Admin HttpApi / School Admin HttpApi 定向构建：通过。
- Host `MSBuild /t:Compile /p:BuildProjectReferences=false`：通过。
- Host Debug 全量 build 因当前正在运行的 Host PID 17436 锁定输出 DLL而无法完成复制；未停止他人/用户进程。Release 仍受现有 NuGet `project.assets.json path1` 环境问题阻断。
- 本批路径 `git diff --check`：通过，仅 LF/CRLF 提示。全仓 diff check 被并发 game/Unity 资产的既有尾随空格挡住，本轮未修改这些文件。

## 六、下一步

继续 M0：优先 Attendance / Exams / Schedule / Students / Graduation 的大候选，随后 Dormitory / Enrollment / TrainingPlan。跨页面 Options 必须先核对引用权限，禁止为了候选数据扩大主数据维护权限。M0 收口后进入五域真实首页。
