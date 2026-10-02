# Core Agent 完成记录

- 主题：OA 加班申请与 Workflow V2 闭环。
- 新增用户端 `/api/v1/oa/overtimes` 分页 / 详情 / 保存 / 提交 / 撤销；管理端新增 `/api/v1/admin/oa/overtimes` 台账。
- 新增 `oa.overtime` Workflow V2 Contract / Binding / Lifecycle，字段为时间范围、`durationMinutes`、`settlementType=TIME_OFF/PAYMENT`、事由；提交使用 `commandId + expectedRevision`。
- 修正 `OaRequestWorkflowBridge` 重复预校验，Runtime 现在可先按 `commandId` 返回重放结果，再做业务状态校验。
- 新增 `090_oa_overtime.sql` 与 `seed/052_oa_overtime_workflow_definition.sql`。并发 QR 登录已经占用 `089_qr_login.sql`，DbInit 采用最新版本合并追加 `090`，未覆盖并发修改。
- 验证：`Hui.Core.OA.HttpApi` 首次目标编译 0 error（发现并清理 1 个新增可空警告）；`Hui.Core.OA.Admin.HttpApi` 最终目标编译 0 warning / 0 error。未执行 DbInit / seed。
- 边界：第一版只做申请审批，不生成考勤、调休余额或薪资事实；车辆 / 证照 / 资产仍待后续批次。
- 另有 H5 / UniApp 账号注销态口径待用户确认：复用 `sys_user.state=0` 还是新增独立注销态，本批未擅自修改。
