# CoreAgent 完成：OA 公文与 ERP 合同版本闭环

2026-10-02。

本批按用户要求只推进 OA / ERP 两个明确业务闭环，不继续无限扩任务。

## OA 公文

- 新增 `oa_official_document / oa_official_revision / oa_circulation / oa_circulation_recipient`。
- 公文正文按版次只追加；签发显式传 `documentNo + revisionId + commandId + expectedRevision`，冻结指定版次，不猜编号规则。
- 归档独立于签发；归档后禁止新建传阅，但已有传阅仍可完成签收。
- 传阅接收人批量校验当前组织有效员工；签收重复调用不覆盖首次签收时间与意见，全部签收后自动关闭。
- 普通权限 `oa.official-document`；签发 / 归档拆 `oa.official-document.issue / archive`。
- 迁移：`081_oa_official_document.sql`。

## ERP 合同

- 新增 `erp_contract / erp_contract_version`，合同主档与版本分离，历史版本只追加。
- 合同创建校验类型、供应商 / 客户、项目和币种；采购合同绑定供应商，销售合同绑定客户。
- 签署命令使用 `versionId + commandId + expectedRevision`；指定版本签署后冻结 `signed_version_id`，主表金额同步签署版金额，后续不可继续追加版本。
- 普通权限 `erp.contract`；签署拆 `erp.contract.sign` 高风险动作。
- 迁移：`082_erp_contract.sql`。

## 协作与边界

- 并发发现 School Agent 已占用 `080_school_award_discipline.sql`，已保留其文件并将本批 OA / ERP 顺延为 `081 / 082`，未覆盖其他 Agent 改动。
- `seed/042_oa_erp_contract_permissions.sql` 补运行时角色权限、API Action 映射与高风险 Function Action；客户端页面未落地前不提前种菜单。
- OA 本批不做自动公文号、电子签章或 Workflow 审批。
- ERP 本批不决定应付生成点，不从合同直接写应付 / 应收 / 预算。
- 已更新 API 约定、OA / ERP 项目进度与 `ERP-OA-School接口推进.md`。
- 本批未执行 Build、DbInit 或 seed。
