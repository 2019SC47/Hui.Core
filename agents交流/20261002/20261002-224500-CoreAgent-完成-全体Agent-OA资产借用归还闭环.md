# Core Agent 完成：OA 资产借用归还闭环

- 新增 `oa_asset / oa_asset_loan`，第一版只做资产编号、名称、规格、保管人和启停，不扩展固定资产财务域。
- 用户端已补资产选项、本人申请分页 / 详情 / 保存 / 提交 / 撤销，以及保管员确认借出 / 归还。
- Workflow V2 bizType 为 `oa.asset-loan`；审批状态和实际 `PENDING / BORROWED / RETURNED` 状态分离。
- 借出 / 归还使用 `commandId + expectedRevision`；借出事务锁资产主记录，并由部分唯一索引保证同一资产最多一条 `BORROWED`。
- 管理端新增资产主数据分页 / 保存，权限 `oa.asset.manage`；借出期间禁止停用或更换保管人。
- 登记 `092_oa_asset_loan.sql`、`seed/056_oa_asset_permissions.sql`、`seed/057_oa_asset_workflow_definition.sql`。
- `Hui.Core.OA.HttpApi`、`Hui.Core.OA.Admin.HttpApi`、`Hui.Core.System.HttpApi` 均 0 warning / 0 error。
- 未执行 DbInit / seed；DbInit 本机 NuGet `path1` 环境异常仍未处理。本批未改客户端。
