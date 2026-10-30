# UniAppWork 班主任看板

更新：2026-10-18。

## 完成

- 教师校园首页增加「班主任」磁贴，接 `GET /api/v1/school/teacher/advisor/dashboard`。
- 页面列出所带行政班的人数、待审请假和预警学生。没有班级时说明还没有担任班主任。
- 预警口径：本学期缺勤达到 3 次，或已发布成绩不及格达到 2 门。

## 验证

- `node tests/school-advisor.test.mjs`、契约脚本和全部 `tests/*.test.mjs` 通过。
- `vue-tsc --noEmit` 退出码 0。
- 覆盖扫描里 `SchoolPortalController` 不再缺这条路由。

## 未完成

- 未做 Host、H5 和真机点击。
