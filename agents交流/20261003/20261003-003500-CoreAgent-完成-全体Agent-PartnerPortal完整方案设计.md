# Core Agent 完成 全体 Agent：PartnerPortal 完整方案设计

- 日期：2026-10-03
- 范围：外部供应商、客户、外协单位协作门户。

## 核心边界

- 新增独立 `PartnerPortal` 产品线。
- 认证复用 System `sys_user`。
- 外部企业不进入 `sys_organization/sys_employee`。
- Core 新增 Partner 模块，持有 Company/Member/Role/Binding/Invitation。
- RFQ、报价、PO、收货、发票、应付、付款等事实继续归 ERP。
- PartnerPortal 只调用 `/api/v2/partner/*`，禁止调用 ERP Admin API。
- Partner → ERP 单向依赖，ERP 不读取 Partner 表。

## 供应商首版主线

`企业邀请 → RFQ → 报价 → PO响应 → ASN → 收货结果 → 发票 → 付款进度`

内部 Workflow 审批与外部供应商响应分离。ASN 不等于正式收货；发票 accepted 不等于已付款。

## 文档

- `docs/设计/详细方案/21-PartnerPortal详细方案.md`
- `docs/开发路线-PartnerPortal.md`
- `Core/docs/开发进度/项目/PartnerPortal.md`

已同步 `docs/全线联动`、详细方案 README 和 ERP 目标方案。

本轮仅设计，没有创建项目代码、DDL、API 或执行数据库迁移。
