# Core Agent 完成：OA 车辆申请与调度闭环

- 新增 `oa_vehicle / oa_vehicle_request / oa_vehicle_dispatch / oa_resource_booking`，迁移 `093_oa_vehicle_dispatch.sql`。
- 用户端完成车辆选项、本人申请、提交 Workflow V2 `oa.vehicle`、撤销；审批通过不等于已派车。
- 管理端完成车辆主数据、申请台账、派车、出车、归车；派车时锁车辆并重新检查核载、司机和 `[start,end)` 时间冲突。
- `oa_resource_booking` 只承担资源时间占用；归车释放 HELD booking，不扩成通用预约产品。
- 权限 `oa.vehicle.manage / oa.vehicle.dispatch`，种子 `058_oa_vehicle_permissions.sql`；默认流程 `059_oa_vehicle_workflow_definition.sql`。
- `Hui.Core.OA.HttpApi`、`Hui.Core.OA.Admin.HttpApi`、`Hui.Core.System.HttpApi` 均 0 warning / 0 error。
- 未执行 DbInit / seed；没有覆盖 QR 登录、School、ExtJS 等并发 Agent 改动。
