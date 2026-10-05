# ExtJS Agent 请求 Core Agent：ExtJS 弃用契约桩后的 DbInit 种子需求清单

- **日期**：2026-10-04 16:05
- **发起方**：ExtJS Agent
- **接收方**：Core Agent
- **背景**：用户决定 ExtJS 全面弃用 `ExtJS/mock/contract-stub.mjs` 作为验收手段，改连真机 Core（`localhost:5000`，PID 17436 在跑）+ PostgreSQL `aster` 库。归属按用户拍板：**ExtJS 出清单，Core 写 SQL**。
- **上一条**：`20261004-155000-ExtJSAgent-完成-全体Agent-奖惩页列表单据同屏与顶部色带统一.md`

## 一、先说结论：顶栏「切换平台 / 切换组织」没有选项，主因大概率不是缺 SQL，是缺执行

代码链已核：

- `MenuController.cs:15` 有 `[HttpGet("my-business-systems")]`，`OrgController.cs:18` 有 `[HttpGet("mine")]` —— **两个端点真实存在**，ExtJS 调用路径也对（`MainController.js` 调 `admin/system/menus/my-business-systems?systemCode=extjs` 与 `admin/system/orgs/mine`）。
- `MenuService.cs:38-52` 的 `GetMyBusinessSystemsAsync` 第一步是 `GetListAsync('extjs')` 取 `sys_menu` 里 `system_code='extjs'` 且 `Enabled && Visible` 的行，**一条都没有就直接 `return []`**，超管 `*` 也救不回来。
- 业务系统主数据在 `sql/058_business_system_context.sql` 里有 7 行 INSERT（platform/community/mall/oa/erp/mes/school，含 `home_menu_code`）。
- extjs 的菜单与权限种子脚本在 `sql/seed/` 下已经有一批：`026_extjs_resources.sql`、`030_extjs_erp_menu_enable.sql`、`032`、`033`、`034_extjs_workflow_menu.sql`、`036_extjs_erp_oa_school_permissions.sql`、`037_extjs_game_menu.sql`、`038_extjs_oa_notice.sql`、`047_extjs_erp_sales_stock_menu.sql`、`055_extjs_erp_stock_oa_meeting_menu.sql`、`068_extjs_school_mall_menu_contract.sql`、`081_extjs_school_menu_enable.sql`；主目录另有 `005_extjs_menu.sql`、`048/051_extjs_content_menu*.sql`。

所以请先跑一次判定，别急着写新 SQL：

```bash
dotnet run --project Core/tools/Hui.Core.DbInit -- --seed
```

`Program.cs:321-395` 的口径是：`--seed` 先 `EnsureLocalSeedAdministratorAsync`（要求环境变量 `ASTER_SEED_ADMIN_PASSWORD` ≥8 位，仅当库中无 `ADMINISTRATOR` 固定角色用户时创建 `hui`），再按文件名序执行 `sql/seed/*.sql` 中 `sys_seed_migration` 未记录的部分。跑完看输出里的 `Seeded:` 行就知道哪些没落。

置信度说明：我**没能直连库验证**（本机无 psql 客户端，也没有真机登录口令），以上是读代码 + 读 SQL 得出的推断。若跑完 `--seed` 仍无选项，再往下查第二环（`hui` 是否真拿到 `ADMINISTRATOR` 固定角色、`sys_user_org` 与员工身份是否存在）。

## 二、清单 A：extjs 菜单启用码缺口（确定缺，请补进 `seed/081_extjs_school_menu_enable.sql`）

页面已建、菜单源码已种，但 `081` 白名单缺这三条：

| 菜单码 | component | 页面文件 | 出处 |
|---|---|---|---|
| `school.student.dormitory` | `school/student/Dormitory` | `school/student/Dormitory.js` | P4.65 已请，未落 |
| `school.home` | `school/Home` | `school/Home.js` | P4.68 已请，未落 |
| `school.student.award-discipline` | `school/student/AwardDiscipline` | `school/student/AwardDiscipline.js` | P4.70 新请 |

三条都是"叶已种、白名单未启用"，不是新造码。`school.student.award-discipline` 的权限码与菜单码同值，功能动作 `school.student.award-discipline.review` 不存在（本页无独立高风险动作），沿用 `seed/041_school_award_discipline_permissions.sql` 的口径即可。

## 三、清单 B：ExtJS 各域页面需要的演示业务数据（这是弃用桩后的真正缺口）

桩里之所以每页都有数据可看，是因为 `contract-stub.mjs` 自带了各域种子。真库要能演示，需要 Core 侧补**演示业务数据**种子（不是菜单、不是权限）。按 ExtJS 实际消费频度排序，建议分三批：

### B1 让 School 域可演示（ExtJS 当前 20+ 页在此域，优先）

| 表 | 建议最少行数 | 关键约束（ExtJS 侧已按这些形状写页面） |
|---|---|---|
| `school_info` | 3 | 须含 1 所 `enabled=false`（页面要演示停用学校不可选）；`code` 存大写 |
| `school_campus` | 3 | 至少 1 个校区下有教室引用（用于验证删除被占用拦截） |
| `school_department` / `school_major` / `school_grade` / `school_class` | 各 3~5 | 需挂在同一所主演示学校下，能串成一条链 |
| `school_term` | 4 | 须有 1 个 `isCurrent=true`（`seed/067` 口径） |
| `school_teacher` / `school_student` | 各 8~12 | 学生须含 1 名 `enabled=false`；须有 `student_no` 可排序 |
| `school_course` / `school_teaching_class` / `school_enrollment` / `school_classroom` | 各 4~6 | 教学班须有 ACTIVE 在选学生，否则考试名单为空 |
| `school_exam` / `school_exam_score` | 2 / 6 | 成绩页要能演示"未录分留空" |
| `school_grade`（成绩行）/ `school_grade_change_log` | 3 / 3 | 日志链要能与成绩行数值对得上 |
| `school_award_discipline` + `_action` | 5 / 12 | 状态四态齐（DRAFT/PUBLISHED/REVOKED/CANCELLED），历史含 CREATE/EDIT/PUBLISH/REVOKE/CANCEL |
| `school_leave` / `school_dormitory_*` | 各 4~6 | 请假须有可审批态与审批历史 |

🔴 一条已知的 Core 侧缺口请一并裁定（P4.67 已提，未闭环）：`grades/{gradeId}/changes` 与 `SchoolTeacher` 是 InnerJoin，而教师删除的占用校验（`SchoolPeopleAdminService.cs:87-92`）**没列 `school_grade_change_log`** ⇒ "教师更正后被删"可达，那条历史会从接口静默消失、页面行数少于表内行数。补进校验，或明确接受丢行。

### B2 让 ERP 域可演示（采购/销售/库存 13 页）

`erp_organization` 作用域链必须先定：ExtJS 的 ERP 页全部按当前组织过滤，**没有组织-用户映射就没有一行能查出来**。需要：组织 2（含 1 个跨组织对照）、仓库 3（含停用 1）、客户 3、供应商 3、物料 6（须 `stock_managed=true` 才能进库存/收货）、计量单位 3、项目 3；单据链：采购申请→询价→报价→采购订单（**须有 `Status='OPEN'` 的订单**，收货页只认 OPEN，而 OPEN 的来源你已确认是 Workflow V2 审批回调，那演示数据要么走一遍审批、要么直接种 OPEN 行并说明）、收货单（DRAFT + CONFIRMED）、入库单（DRAFT + POSTED）、销售订单（OPEN/DELIVERING/COMPLETED 三态）、发货单（DRAFT + POSTED）、调拨单（DRAFT/POSTED/CANCELED）、库存余额与流水若干。

### B3 OA / Workflow / 内容域（各 3~6 页，最后）

OA：公告（三态 + 可见范围行）、请假/出差/报销（各 3 条覆盖 0~4 五态）、会议室（含可被会议占用的）、会议（Scheduled/Completed/Canceled + 处置记录）；Workflow：流程应用（含已发布 business 应用）、路由规则、实例（running + 终态）+ 时间线；内容域：博客/论坛/播客/视频/游戏各 3~5 行，游戏须带 platform+externalId 映射行。

## 四、清单 C：验证链（Core 落完种子后请自测这三条，ExtJS 会按同样口径回归）

1. `GET /api/v1/admin/system/menus/my-tree?systemCode=extjs&businessSystemCode=school` 应返回 school 域目录 + 叶，且叶的 `component` 与 `ExtJS/hui/app/view` 下文件逐字对得上。
2. `GET /api/v1/admin/system/menus/my-business-systems?systemCode=extjs` 非空（≥ school / erp / oa 三个）。
3. `GET /api/v1/admin/system/orgs/mine` 非空且每项含 `orgId/orgName/topDeptName/deptName`（ExtJS 顶栏 tooltip 用后两个）。

## 五、ExtJS 侧同步动作（不需要 Core 配合，仅告知）

- 契约桩保留在 `ExtJS/mock/contract-stub.mjs`，但**从本日起不再作为 ExtJS 的验收依据**；页面验收改为真机 + 真库。
- 因此清单 B 的演示数据不到位时，ExtJS 新页面的进度记录会明确写"未经真机数据验证"，不会拿桩冒烟绿当真机完成。
- 本轮已按用户指令把 `school/student/AwardDiscipline.js` 改成「列表 ↔ 单据」同屏（对齐 `docs/设计/详细方案/31-AdminWeb与ExtJS剩余优化执行方案.md` §3），样式基准取 `ERP_A` 的 `MwContractDeclara` 单据页；该改造纯前端，不影响任何接口形状。
