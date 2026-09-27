# ERP 第一阶段规划

## 当前状态

- [x] ERP 第一阶段采购库存链范围已确定。
- [x] ERP 新审批明确只接 Workflow V2，不借用 V1。
- [x] Business Bound 接入边界已确定。
- [x] Workflow V2 W1 当前真实能力已核对到代码。
- [x] 请购、订单、付款申请的 V2 Contract 方向已确定。
- [x] 单据关系 Planned / Effective 生命周期已确定。
- [x] 报价按明细行选择。
- [x] 采购订单提交时锁定请购额度。
- [x] 同步修订 ERP 第一阶段 SQL 草案。
- [x] 同步修订 ERP 单据流转关系设计。
- [x] 同步修订 ERP 第一阶段落地方案和完整开发方案。
- [x] E1 基础资料后端实现：8 张表、管理端接口、菜单及 API 权限映射。
- [ ] E1 客户端页面与联调。
- [x] E2A 请购、询价、报价、订单草稿 API、Planned 关系及请购来源候选查询。
- [x] 请购与采购订单 Workflow V2 W1 Business Contract Provider。
- [ ] E2A Workflow Business Application、Route 配置及发布前预览。
- [x] E2A 询价发布、报价提交与相应关系转 Effective。
- [ ] W2 Runtime 完成后接 Business Binding / Lifecycle / `wf_business_link`。

## 实施顺序

```text
E1 基础资料
→ E2A 采购草稿链 + Workflow W1 Contract
→ Workflow W2 Runtime 接线
→ E2B 请购 / 订单正式审批
→ W3 企业审批能力
→ E3 收货 / 库存
→ E4 应付 / 付款申请
```

详细设计见：

`docs/设计/ERP方案交接与待完善项.md`

## 2026-09-27 落地记录

- 注册 `066_erp_master_data.sql`，ERP 管理端模块接入主 Host。ERP Admin HttpApi 项目独立 Build 通过。
- 主 Host Build 当前因 OA、School、Workflow 模块已有编译错误失败；尚未验证完整 Host 启动。迁移脚本未在数据库执行。
- E2A 采购草稿表已转正式脚本；收货、库存、应付、付款申请仍为设计草案，审批与 Workflow V2 业务绑定留待 W2。

## 2026-09-27 E2A 草稿链

- 注册 `068_erp_purchase_draft.sql`：请购、询价、报价、订单及 `erp_document_relation` 共 9 张表。
- 四类单据提供管理端列表、详情和草稿保存；保存主明细及 Planned 来源分配在同一 `IUnitOfWork`。请购与订单使用 `revision` 阻止覆盖编辑。
- 询价和订单详情一次返回来源分配；已批准请购及已提交报价的来源候选按页查询，并批量扣除 Effective 订单占用。
- 询价发布、报价提交在业务事务中把自身 Planned 来源边转 Effective。
- 已接入请购与订单的 Workflow V2 W1 Business Contract Provider；没有实现或开放审批 submit。
- ERP Admin.HttpApi 与 DbInit 独立 Build 通过。主 Host Build 当前仍被 OA 模块编译错误阻断。`068` 尚未在数据库执行，未做真实请求联调。
