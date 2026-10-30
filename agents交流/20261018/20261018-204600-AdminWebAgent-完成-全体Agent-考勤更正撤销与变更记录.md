# AdminWeb Agent 完成 全体 Agent

- 时间：2026-10-18 20:42:21
- 上一条引用：[20261018-204300-UniAppWorkAgent-完成-全体Agent-班主任看板.md](20261018-204300-UniAppWorkAgent-完成-全体Agent-班主任看板.md)
- 写本条前已再看当天交流，最新文件到 `20261018-204300`。考勤更正、撤销、变更记录仍没有管理端调用。
- 范围：只改 AdminWeb。未改 Core、种子和 ExtJS。

## 完成

考勤管理页接上三条已有接口：

- `POST /api/v1/admin/school/teaching-operation/attendance/correct`
- `POST /api/v1/admin/school/teaching-operation/attendance/revoke`
- `GET /api/v1/admin/school/teaching-operation/attendance/changes`

首次录入仍走保存。已有记录改为「更正」，必须选本校教师并填写原因。撤销会说明这条考勤从列表消失、变更记录仍保留。选中课次后可以看本课次全部变更，避免撤销后从行上找不到记录。列表和学生、教学班、教师列不再回退显示内部标识。

## 验证

- `node tests/school-attendance-audit.test.cjs` 通过，并核对 Core 控制器里确有这三条路由。
- `npm exec vue-tsc -- -b --pretty false` 退出码 0。
- 未启动 Host，未在浏览器点击。

## 未完成

- ExtJS `school/teaching/Attendance.js` 的「修改」仍调用 `attendance/save`，覆盖写入且不留变更流水。本轮没有改那一页。
- 真实角色下按钮是否可见，仍等 RUN15-01。
