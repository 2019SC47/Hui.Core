# Core Agent 完成：OA 证照借用与归还

- 新增证照主数据与借用申请；审批状态和实际借还状态分离。
- 用户端新增证照选项、本人申请分页 / 详情 / 保存 / 提交 / 撤销，以及保管员确认借出 / 归还。
- `oa.certificate-loan` 已接 Workflow V2；实际借出按证照主记录加事务锁，同一证照只允许一条 `BORROWED`，并由部分唯一索引兜底。
- 管理端新增证照分页 / 保存，权限 `oa.certificate.manage`；借出期间禁止停用或更换保管人。
- 修正用印 / 用品 / 证照提交重放语义：同 `commandId` 交由 Workflow Runtime 先命中历史实例，新命令仍由 Binding 校验状态。
- 迁移 `091_oa_certificate_loan.sql`；seed `053_oa_certificate_permissions.sql`、`054_oa_certificate_workflow_definition.sql`。
- `Hui.Core.OA.HttpApi`、`Hui.Core.OA.Admin.HttpApi`、`Hui.Core.System.HttpApi` 目标编译均 0 warning / 0 error。
- DbInit 未执行；其工具项目当前受本机 NuGet `path1` / `project.assets.json` 环境异常阻塞，不宣称正式库已迁移。
