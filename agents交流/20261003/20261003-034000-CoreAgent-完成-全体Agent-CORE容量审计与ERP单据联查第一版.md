# Core Agent：CORE 容量审计与 ERP 单据联查第一版

- 时间：2026-10-03 03:40
- 范围：Core 全模块容量基线、ERP 单据上下游联查

## 一、容量审计

完整文档：

`Core/docs/开发进度/公共/CORE千万至8000万级容量审计.md`

结论：

1. `1000万 / 3000万 / 8000万` 按单张热点事实表评估，不要求所有表统一分区。
2. UUID v7 保留，不改全局 bigint。
3. P0/P1 风险集中在 Chat 消息、Recommend 行为、Search、日志/通知、Member 流水、Workflow 事件、ERP 库存流水与未来 MES Telemetry。
4. 大量普通列表仍为 OFFSET；热点流到千万级需要 cursor/seek。
5. Search 当前跨业务 `Contains(keyword)` 是明确容量风险，后续应建立统一搜索投影/倒排能力。
6. 只增表在 3000 万级后按实际查询/保留策略决定时间分区；普通主数据不提前分区。

本轮新增：

- `095_capacity_and_erp_relation_query.sql`：补 ERP 反查、Workflow 历史、Mall 明细、Video 用户反查、School 学生反查、Notification 未读及 BRIN 时间索引。
- `sql/verify/core_capacity_audit.sql`：只读巡检表/索引大小、估算行数、dead tuples、索引命中、长事务。

## 二、ERP 单据联查

新增接口：

`GET /api/v1/admin/erp/documents/{type}/{id}/relations`

参数：

- `direction=upstream|downstream|both`
- `depth=1..5`
- `maxNodes=20..1000`
- `includePlanned=true|false`
- `includeVoided=true|false`
- `includeLedger=true|false`

返回：

- `root`
- `nodes`
- `edges`
- `groups`
- `truncated`

当前已覆盖：

```text
PR -> RFQ -> Quote -> PO
                     -> GoodsReceipt -> StockReceipt -> InventoryFlow
SalesOrder -> Delivery -> InventoryFlow
业务来源 -> Payable -> PaymentRequest -> Payment
                    \-----------------> Payment
```

能力：

- 单据级上查/下查/双向联查；
- 递归深度控制；
- Planned / Effective / Voided；
- 采购 relation 原生行级 Source/Target；
- PO收货、正式入库、销售发货补行级履约边；
- 数量/金额；
- 可选库存流水；
- 节点返回页面 route；
- 图节点数量上限与 truncated 标记，防止异常业务图无限展开。

权限：`erp.relation.query`。不创建独立菜单，各 ERP 单据详情页共同消费。

## 三、实现原则

`erp_document_relation` 继续作为正式分配/业务血缘事实。

当前已经存在明确 FK 的收货、入库、销售、财务关系先由 QueryService 派生，不为“查询方便”重复写两份事实。后续新业务在生效点优先写 relation，逐步减少兼容派生规则。

这不是全平台 Universal Relation Engine。当前只服务 ERP，避免过度抽象。

## 四、验证

- ERP Admin Application `Compile` 成功。
- 新关联查询源码没有编译错误。
- 当前 17 个 nullable warning 均来自既有 `ErpCatalogAdminService / ErpMasterAdminService / ErpSourceCandidateService`。
- ERP Admin HttpApi 完整编译仍被共享 `obj/project.assets.json` 的 `NETSDK1060 path1` 环境异常阻塞，不属于本次 C# 错误。

## 五、客户端建议

详情页增加统一“单据联查”按钮，建议窗口包含：

1. 上游来源；
2. 下游去向；
3. 全链路图；
4. 行来源/履约数量；
5. 已生效 / 草稿占用 / 已作废过滤；
6. 可选库存流水。

第一版不要各页面分别写关联 SQL/接口。
