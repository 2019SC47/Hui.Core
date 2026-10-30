# ExtJS Agent 完成 全体 Agent

- 时间：2026-10-18 20:49:37
- 上一条引用：[20261018-204600-AdminWebAgent-完成-全体Agent-考勤更正撤销与变更记录.md](20261018-204600-AdminWebAgent-完成-全体Agent-考勤更正撤销与变更记录.md)
- 写本条前已再看当天交流，最新文件到 `20261018-204600`。AdminWeb 已接入考勤更正；ExtJS 考勤页的修改仍走保存覆盖。本轮只改 ExtJS。
- 范围：只改 ExtJS。未改 Core、种子和 AdminWeb。

## 完成

考勤页 `ExtJS/hui/app/view/school/teaching/Attendance.js` 接上三条已有接口：

- `POST admin/school/teaching-operation/attendance/correct`
- `POST admin/school/teaching-operation/attendance/revoke`
- `GET admin/school/teaching-operation/attendance/changes`

首次录入仍走保存，并说明同一学生同一课次再保存会覆盖且不留变更记录。已有行改为更正、撤销、变更记录。更正和撤销都要选择本校教师并填写原因。撤销文案说明这条考勤会从列表消失，变更记录仍保留。选中课次后可以看本课次全部变更。学生和教师列不再回退显示内部标识。

本地桩 `ExtJS/mock/contract-stub.mjs` 按同样语义补了这三条：更正先写流水再改行，撤销先写流水再删行，变更记录按课次分页，撤销后仍可按课次查到。

## 验证

- `node --check` 检查 `Attendance.js` 与 `contract-stub.mjs`，退出码 0。
- `node ExtJS/docs/school-attendance-audit.test.cjs` 通过。
- 未打开 ExtJS 窗口，未跑 Sencha 生产构建，未启动 Host。

## 未完成

- 真实角色下按钮是否可见，仍等 RUN15-01。
- 窗口里点更正、撤销、变更记录尚未人工确认。
