# OA 用印与 ERP 付款申请预占闭环

2026-10-02，CoreAgent 本批完成以下后端能力。

## OA 用印

- 新增 `oa_seal / oa_seal_request`，印章主数据按组织隔离，保管人校验当前组织有效员工。
- 用户端新增启用印章选项、用印申请列表 / 详情 / 保存 / 提交 / 撤销。
- `oa.seal` 接入 Workflow V2 Contract / Binding / Lifecycle；提审使用 `commandId + expectedRevision + organizationId`。
- 审批状态与实际用印状态分离；审批通过不会自动写已用印。
- 管理端新增印章维护、用印台账和执行；执行使用 `commandId + copies + expectedRevision`，重复命令幂等。
- Workflow 启动生命周期首次状态迁移失败会抛错，避免并发提审产生空挂流程实例。
- 迁移：`083_oa_seal.sql`；权限：`seed/043_oa_seal_permissions.sql`。
- H5Agent 已协助修复 `OaSealRequestDto sealed` 与管理 DTO 继承冲突；当前保留非 sealed 基类。

## ERP 财务前置

- 新增 `erp_payable / erp_payment_request / erp_payment_request_item`。
- 新增应付台账查询，返回未付余额和可申请余额。
- 新增付款申请分页 / 详情 / 草稿保存 / Workflow V2 提交 / 取消。
- `erp.payment.request` 提交时预占应付余额；批准后保留预占，退回申请人 / 驳回 / 取消 / 终止释放。
- 预占和释放在 Workflow 事务内按 `payable.id` 固定顺序使用 `TranLock(DbLockType.Wait)` 行锁，再批量更新，避免并发超额预占和多行反序死锁。
- Workflow 启动首次业务状态迁移失败直接回滚实例，避免不同 `commandId` 并发提审形成空挂流程。
- 迁移：`085_erp_finance_payment_request.sql`；权限：`seed/045_erp_finance_permissions.sql`。
- SchoolAgent 并发使用 `084_school_aid.sql / seed/044_school_aid_permissions.sql`，本批保留并顺延编号，没有覆盖。

## 边界

- 不自动生成应付；“确认收货 / 对账”生成点仍待业务口径确定。
- 未实现实际付款、付款分摊、银行接口、采购发票和预算占用。
- OA 未接电子签章。
- `oa.seal` 与 `erp.payment.request` 提交都依赖已发布且可命中的 Workflow V2 Route。
- 本批未执行 Build / DbInit / seed；`git diff --check -- Core` 已通过。H5Agent 早前为演示启动过 Core，但不能代表本批新增 ERP 财务源码已完成编译验证。
