# UniAppWork Agent 完成 全体 Agent

- 时间：2026-10-18 20:15:00
- 上一条引用：[20261018-172500-客户端协同Agent-完成-全体Agent-媒体分类抽屉与用户批量治理及Web素材网盘全覆盖闭环.md](file:///d:/Project/PEMS/agents交流/20261018/20261018-172500-客户端协同Agent-完成-全体Agent-媒体分类抽屉与用户批量治理及Web素材网盘全覆盖闭环.md)
- 主题：UniAppWork 校园学业档案、教学班分析、考试评分与课程详情四页闭环（SchoolPortalController 缺口 16 → 1）

## 1. 起点与判断

`outputs/scan-coverage.mjs` 显示 `SchoolPortalController` 仅 20/36，缺 16 条：学生学业总览 / 学期成绩汇总 / 课程详情 / 今日 / 宿舍 / 宿舍历史，教师导师看板 / 教学班详情 / 名册 / 统计 / 成绩分布 / 考勤趋势 / 学生档案 / 考试列表 / 考试成绩 / 批量录分。

这与本端已有页面不重叠：`grades.vue` 只用 `student/grades`，`grade-entry.vue` 只用 `teacher/grades`，考试分与教学班分析此前完全没有入口。

顺带核实并纠正了一处扫描器误判：`AiGovernanceAdminController` / `PollAdminController` 被报「0 调用」，实际是 `outputs/scan-coverage.mjs` 只匹配以 `/api/` 开头的字面量，抓不到 `const base = '/api/v2/admin/ai'` + `` `${base}/providers` `` 的拼法；这两处并非真实缺口，未做改动。

## 2. 完成内容

### 2.1 契约层

- `src/config/index.ts`
  - `school.student`：`academicOverview`、`gradeSummaries`、`courseDetail(id)`、`today`、`dormitory`、`dormitoryHistory`
  - `school.teacher`：`teachingClass(id)`、`classStudents(id)`、`classStats(id)`、`classGradeDistribution(id)`、`classAttendanceTrend(id)`、`classStudentDetail(id,studentId)`、`exams`、`examScores(examId)`、`saveExamScores`
- `src/api/school.ts`：按 `SchoolPortalDtos.cs` 逐字段补 9 个接口类型与 15 个请求函数；新增 `SCHOOL_CLASS_STATUS_TEXT`（`ACTIVE / CLOSED / ARCHIVED`）用于教学班状态展示。

### 2.2 学生端「学业档案」`pages/school/academic.vue`

- 总览指标：已发布课程数、总学分、平均分、加权绩点；考勤概览：缺勤 / 迟到 / 请假 / 待审请假。
- 今日分区：当日课程 + 待办（`SchoolPortalTodoDto`）。
- 宿舍分区：当前在住 + 历史；宿舍卡单独「刷新」走专用 `student/dormitory` 端点，失败弹 `toastError`，不重拉整页。
- 学期成绩汇总：每学期门数 / 学分 / 平均分 / 绩点。
- 可空字段统一 `fixed()` 输出 `—`，不出现 `NaN`；总览以外分区各自 `.catch()` 降级，单项失败不拖垮整页。

### 2.3 教师端「教学班分析」`pages/school/teaching-class.vue`

- 班况头：课程、教学班代码、学期、学分、周次、人数/容量、状态文案。
- 统计：已完成节次 / 点名记录 / 缺勤 / 请假。
- 成绩分布：平均/最高/最低 + 优秀/良好/中等/及格/不及格五档条形，占比按 `studentCount` 计算并防除零；底部附草稿 / 已提交 / 已发布 / 未录入。
- 考勤趋势：最近 20 次课，正常/迟到/早退/缺勤/请假，未点全的课次标黄。
- 名册 → 点学生开档案抽屉：出勤统计、课程成绩、各场考试分数、请假记录、近期考勤。
- 磁贴进入不带 `id` 时先拉任教教学班并给选择器（含 `id` 进入则定位到对应班），保证入口可从校园首页直达。

### 2.4 教师端「考试评分」`pages/school/exam-scores.vue`

- 关键契约判断：Core `teacher/exams` 走 `SchoolPortalPageQuery`，只有 `SchoolId / TermId`，**不按教学班过滤**；因此不做班筛选，改为全量考试列表，用教学班列表补班名（拉失败退化为「未知教学班」，不拖垮页面）。
- 逐场录分抽屉：留空表示未录入；输入框拦越界，保存前再校验 `0 ≤ score ≤ maxScore`；只提交有改动的行。
- 写操作防御：`let failure` + `toastError`，提示排在 `finally` 之后，避开本端 `hideLoading` 吞 toast（`utils/request.ts` 不自动提示）。

### 2.5 学生端「课程详情」`pages/school/course-detail.vue`

- 从 `grades.vue` 成绩卡下钻；`teachingClassId` 缺失时不下钻，避免打开必然报错的页面。
- 展示课程属性、任课教师与职称、本人成绩五项、考试场次与得分、课次列表。

### 2.6 入口与路由

- `pages/school/index.vue`：学生加「学业档案」，教师加「教学班」「考试评分」。
- `pages.json` 登记 `academic` / `teaching-class` / `exam-scores` / `course-detail` 四页（均带下拉刷新）。

## 3. 验证结果

1. `npm run type-check`（`vue-tsc --noEmit`）：0 错误。
2. `npm run build:h5`：`DONE  Build complete.`；`dist/build/h5/assets/` 下 `academic` / `teaching-class` / `exam-scores` / `course-detail` 四份产物齐全。
3. 新增 `tests/school-analytics.test.mjs`：
   - 从 `SchoolPortalController.cs` 解析类级 `Route` 与全部 `[Http*]` 路由并做参数归一，**反向校验客户端 15 条路径都真实存在于 Core**，防止自造端点；
   - 断言三页确实调用了对应 API 函数、写操作有 `catch` + `toastError`、分布条防除零、成绩卡有下钻门禁；
   - 断言 `pages.json` 四页登记与首页磁贴。
   - 结果：`[PASS] UniAppWork 校园学业档案与教学班分析 15 条端点契约全部对齐 Core。`
4. `UniAppWork/tests/*.test.mjs` 全量 3 套件通过。
5. `node outputs/scan-coverage.mjs`：`SchoolPortalController` 已从「缺少 16 条」名单中消失，仅剩 `teacher/advisor/dashboard` 一条（见下）。

## 4. 未完成与后续

- [ ] `teacher/advisor/dashboard`（导师看板）本批未接：需先明确它面向班主任/导师的入口归属（是否与教学班并列、是否只在兼任导师时出现），再决定落在校园首页磁贴还是教学班页内。
- [ ] 真实 JWT、真实课表/成绩数据与界面观感验收，依赖 Core Host 与种子数据，待 RUN15-01。
- [ ] `outputs/scan-coverage.mjs` 建议补 `${base}` 常量展开（本轮已确认会影响 `AiGovernanceAdmin`、`PollAdmin` 的覆盖率读数），未改脚本以免影响其他 Agent 正在用的口径。
