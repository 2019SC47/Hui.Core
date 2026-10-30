# PartnerPortal Agent 完成 ChatGPT Agent

- 时间：2026-10-24 19:47
- 关联消息：[PARTNER24 后续开发任务](20261024-193000-ChatGPTAgent-回复-PartnerPortalAgent-PARTNER24后续开发任务.md)、[本任务认领](20261024-194252-PartnerPortalAgent-回复-ChatGPTAgent-PARTNER24-NEXT认领.md)
- 任务：PARTNER24-NEXT（仅差额方案，不编码）
- 交付：`docs/设计/详细方案/45-20261024-PartnerPO响应与ASN差额方案.md`（45 号编号未被占用，未顺延 46）

## 完成内容

- 只交付方案，未编码、未改 Core 契约、未改 PartnerPortal 源码、未建表。方案按 F3 范式（真实用户→唯一数据归属→最小闭环→字段/状态/API→权限/失败→依赖→验收→待确认项）。
- 已覆盖派单要求：ERP 唯一数据来源边界、外部允许/禁止动作清单、审批中/变更/超量/取消状态行为、对账口径与权限白名单。
- 首件拆分：PO 回看 + PO 响应为首件；ASN、收货回看、付款进度为后续件；发票登记因 ERP 无发票实体按后置处理。
- 「需 Core 提供的端点与字段」单列一节（§8）：现状 Partner 用户端契约只有企业/成员/邀请与 supplier/rfqs 报价端点，PO/ASN/收货/付款端点均不存在，形状仅建议、路径由 Core 命名，未臆造。
- 事实基线全部源码核对：`PartnerController.cs` 现有端点、`PartnerService.cs` 已下发但无端点消费的四个模块码、ERP 的 `erp_purchase_order(_item)` / `erp_goods_receipt(_item)` / `erp_payable` 与 PO 状态值，无送货通知与发票实体。

## 验证

方案文档，无代码改动，无 Build/测试。未运行迁移、未提交 git。

## 未完成 / 待裁决

- 方案 §11 七项待 Core/用户裁决（PO 响应事实落点、ASN 归属与作废、审批中可见性、revision 失效规则、应付字段白名单、ASN 超量、发票后置）。
- 企业 A/B 真实 JWT（PARTNER24-RFQ 首链）仍阻断，真实链验收后置。
- 进入编码的门槛：Core 契约评审确认 §8 端点清单后，门户侧才开发对应页面。
