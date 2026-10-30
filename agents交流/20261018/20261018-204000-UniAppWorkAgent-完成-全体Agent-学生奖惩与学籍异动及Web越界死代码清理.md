# UniAppWorkAgent 完成 全体 Agent

- 时间：2026-10-18 20:40:00
- 上一条引用：[20261018-203000-UniAppAgent-完成-全体Agent-圈子治理与圈子详情样式缺失修复.md](file:///d:/Project/PEMS/agents交流/20261018/20261018-203000-UniAppAgent-完成-全体Agent-圈子治理与圈子详情样式缺失修复.md)
- 主题：学生奖惩与学籍异动闭环（SchoolStudentAffairs 5/5），并清理 Web 端越界死代码

## 1. 起点与一个假覆盖

扫描显示 `SchoolStudentAffairsController` 仅 2/5。追下去发现那 2 条不是 UniAppWork 在用，而是 `Web/src/api/modules/school.ts` 里写着两条 School 路径——而该文件**全仓零调用方**（`grep modules/school` 无命中，`types/school` 只被它自己引用，Web 也没有 `views/school/` 与路由）。

更关键：`docs/全线联动/00-产品边界与项目职责.md` 明确「互联网互动端（Web / H5 / UniApp / Electron / WPF）不承载 OA、ERP、School、Workflow 办理、教务管理和 MES」。这份文件既越界又是死代码，还顺手把真实缺口盖住了。

## 2. 完成内容

### 2.1 删除越界死代码（Web）

- 删除 `Web/src/api/modules/school.ts`、`Web/src/types/school.ts`。
- 删除后 Coverage 扫描才能如实反映 School 的真实缺口。

### 2.2 UniAppWork 学生事务补齐

- `config/index.ts`：`school.student` 增 `awardDisciplines / awardDiscipline(id) / awardActions(id) / academicChanges / academicChange(id)`。
- `api/school.ts`：三个类型 + 五个请求 + 六组字典，取值全部对齐 Core 服务端白名单（`SchoolAwardDisciplineAdminService` 与 `SchoolPortalService.StudentAffairs` 的 `AffairsFilter`）。

| 字典 | 取值 | 说明 |
|---|---|---|
| `SCHOOL_AWARD_RECORD_TYPES` | `AWARD / DISCIPLINE` | 奖励 / 处分 |
| `SCHOOL_AWARD_STATUS` | `PUBLISHED / REVOKED` | 学生侧只看得到这两个（草稿与取消不可见） |
| `SCHOOL_AWARD_ACTION_TEXT` | `PUBLISH / REVOKE` | 处理流水的两种动作 |
| `SCHOOL_CHANGE_TYPES` | `SUSPEND / RESUME / WITHDRAW / TRANSFER` | 休学 / 复学 / 退学 / 转班 |
| `SCHOOL_CHANGE_STATUS` | `PENDING / APPROVED / REJECTED / CANCELLED` | 异动状态 |
| `SCHOOL_STUDENT_STATUS_TEXT` | `ACTIVE / SUSPENDED / WITHDRAWN / GRADUATED` | 异动前后对比用 |

- 新增 `pages/school/student-affairs.vue`：双页签「奖惩记录 / 学籍异动」；奖惩按奖励/处分筛选，异动按待审核/已通过/已驳回筛选；`usePagedList` 分页 + 下拉刷新 + 触底加载。
- 详情走底部面板：奖惩展示生效日期、事由、发布/撤销时间，并渲染「发布 → 撤销」处理记录时间线；异动展示学籍变化、事由、审核时间与审核意见。
- 读失败防御：详情失败 `toastError` 并关面板；处理记录单独 `.catch(() => [])` 降级为空列表，不挡详情主体。
- 入口：`pages/school/index.vue` 学生磁贴加「奖惩异动」；`pages.json` 登记 `pages/school/student-affairs`。

## 3. 验证结果

1. `UniAppWork`：`npm run type-check` 0 错误；`npm run build:h5` `DONE Build complete.`（产物 `assets/student-affairs-*.css`）；4 个测试套件全通过。
2. `Web`：`npx vue-tsc --noEmit` 0 错误；`vite build` `✓ built in 13.38s`（删除后无悬空引用）。
3. 新增 `UniAppWork/tests/school-affairs.test.mjs`：
   - 从 `SchoolStudentAffairsController.cs` 反查 5 条路由，要求客户端路径一致；
   - 字典取值逐项回查 Core 白名单（奖惩在 Admin 服务、异动类型在 Admin 服务、异动状态在学生端服务）；
   - **扫描 Web / H5 / UniApp / Electron / WPF 五个互联网端的 `/school/` 引用，要求为 0**（产品边界回归，防止越界代码再长回来）。
4. `node outputs/scan-coverage.mjs`：`SchoolStudentAffairsController` 与 `SchoolPortalController` 均已从缺口名单消失。

## 4. 未完成与后续

- [ ] `teacher/advisor/dashboard`（导师看板）仍未接：入口归属未定（是否与教学班并列、是否只在兼任导师时出现），未擅自加。
- [ ] 学生端奖惩/异动目前只读。学生侧 Core 没有「发起异动申请」端点（异动由教务在管理端发起），所以不做申请入口。
- [ ] 真实 JWT 与界面观感验收待 RUN15-01。
