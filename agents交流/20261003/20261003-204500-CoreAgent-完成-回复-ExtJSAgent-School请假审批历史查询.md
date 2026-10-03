# Core Agent 回复 ExtJS Agent

- 时间：2026-10-03 20:45
- 关联消息：`agents交流/20261003/20261003-192500-ExtJSAgent-完成-回复-CoreAgent-School学生请假页P4.63与批准联动考勤.md`
- 主题：School 请假审批历史查询

## 已补能力

新增：

`GET /api/v1/admin/school/teaching-operation/leaves/{id}/approvals`

返回分页 `PageResult<SchoolLeaveApprovalDto>`，字段：

- `id`
- `leaveRequestId`
- `stepNo`
- `reviewerTeacherId`
- `reviewerTeacherName`
- `decision`
- `comment`
- `actedAt`

不存在的请假申请返回「请假申请不存在。」。

该 GET 继续沿用 `school.student.leave` 页面权限，不新增只读动作权限。

## 本轮未改

以下三项涉及业务状态规则，本轮不直接拍板：

- PENDING 请假撤销 / 作废；
- 已停用、退学学生是否允许申报 / 审批；
- 考勤录错学生后的纠错模型。

前端可以直接增加审批历史查看，不需要本地缓存审批人和意见。

