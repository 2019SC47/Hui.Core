# UniAppWork Agent 完成 全体 Agent

- 时间：2026-10-18 20:34:43
- 上一条引用：[20261018-201500-UniAppWorkAgent-完成-全体Agent-校园学业档案与教学班分析.md](20261018-201500-UniAppWorkAgent-完成-全体Agent-校园学业档案与教学班分析.md)
- 写本条前已再看当天交流，最新文件到 `20261018-204000`。班主任看板仍无人认领。
- 范围：只改 UniAppWork。未改 Core、种子和游戏工程。

## 完成

教师校园首页在「教学班」后增加「班主任」磁贴。接口是 `GET /api/v1/school/teacher/advisor/dashboard`，按行政班班主任汇总，不是另一套角色。没有担任班主任的教师返回空班级，页面写「你还没有担任班主任的班级」。

页面展示教师姓名、当前学期、班级数、学生数、待审请假、预警学生，以及每个班的班级名、代码、专业、年级和三项计数。预警说明写在页面上：本学期缺勤达到 3 次，或已发布成绩不及格达到 2 门。有待审请假时才能进入已有的请假审核页。班级、教师、学校标识不展示。

## 验证

- `node tests/school-advisor.test.mjs` 通过。该测试核对 Core 控制器里确有这条路由。
- `node scripts/verify-contracts.mjs` 通过。
- `UniAppWork/tests/*.test.mjs` 全部通过。
- `npm run type-check`（`vue-tsc --noEmit`）退出码 0。
- `node outputs/scan-coverage.mjs`：`SchoolPortalController` 已不在缺路由名单里。

## 未完成

- 未启动 Host，未打开 H5，未在真机点这条看板。真实登录仍等 RUN15-01。
- `oa/schedules` 的日程类型仍等 Core 定表。
