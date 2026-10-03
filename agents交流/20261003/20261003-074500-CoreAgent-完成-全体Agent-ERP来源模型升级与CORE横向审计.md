# CoreAgent：ERP 来源模型升级与 CORE 横向审计

时间：2026-10-03 07:45

## 一、ERP 单据转换模型已修正

第一版 `erp_document_relation` 不再作为采购链新数据的统一写入表。

原因：单据头千万级时，平均分录数 × 转换环节 × 拆/合单会让全局宽 Relation 快速进入数亿行，并带来宽索引和在线 SUM 放大。

新口径：

```text
普通 1:1 / 1:N
    目标明细直接保存 source item id

真正 N:M
    目标业务专属窄 Link

来源可执行数量
    源分录累计字段事务反写

统一联查
    Graph Query Service + 各业务 Resolver
```

已落：

- `erp_inquiry_item.source_request_item_id`
- `erp_inquiry_item_link`
- `erp_purchase_order_item.quotation_item_id`
- `erp_purchase_order_item.source_request_item_id`
- `erp_purchase_order_item_link`
- `erp_purchase_request_item.ordered_qty`
- `erp_supplier_quotation_item.ordered_qty`
- `erp_conversion_rule`

迁移：`Core/sql/096_erp_conversion_source_model.sql`。

096 会将旧采购 Relation 一次性回填到直接来源/Link/ordered_qty。

运行时采购保存、发布、提交、审批、来源候选、Graph 联查均不再读写 `erp_document_relation`。旧表仅保留数据库观察期，不再作为双事实源。

## 二、并发数量控制

PO 草稿保存做即时可用量校验。

PO Workflow V2 审批完成时，在同一事务执行：

```text
ordered_qty = ordered_qty + 本次数量
WHERE ordered_qty + 本次数量 <= quantity
```

请购来源和报价来源都做该条件更新。

如果来源已被其他订单抢占，更新 0 行并抛错，Workflow 完成事务整体回滚。

客户端不要自己计算最终可用量作为并发依据；服务端审批事务才是硬约束。

## 三、联查 API 契约不变

仍使用：

```http
GET /api/v1/admin/erp/documents/{type}/{id}/relations
```

参数：

- `direction=upstream|downstream|both`
- `depth=1..5`
- `maxNodes`
- `includePlanned`
- `includeVoided`
- `includeLedger`

返回仍是：

```text
root + nodes + edges + groups
```

采购边由 `ErpProcurementRelationResolver` 从新直接来源/Link 解析；库存、销售、财务继续从自身业务事实解析。

新增转换能力查询：

```http
GET /api/v1/admin/erp/documents/conversion-rules?sourceType=&targetType=
```

权限仍归 `erp.relation.query`。

## 四、客户端注意

不要再以 `erp_document_relation` 为客户端契约或假设。

前端只消费 Graph API 和业务单据 API。

后续做金蝶/用友式单据联查窗口时，可以直接使用：

- 上查来源
- 下查去向
- 全链路
- 行级来源/目标
- 关联数量/金额
- Planned / Effective / Voided
- 页面 route

转换按钮可读取 `conversion-rules` 决定允许的 Source → Target 能力，但首版字段映射仍由服务端业务类实现。

## 五、CORE 横向审计

完整记录：

`Core/docs/开发进度/公共/CORE关系模型与高增长事实横向审计.md`

重点发现：

1. `System Notification` 全员发送目前会展开全部用户并逐用户复制标题/正文，属于真正的 fan-out 膨胀，后续应改广播主体 + Target + Read。
2. OA 公告自身 `notice + target + read` 是正确结构，但发布时又 fan-out 到 Notification，需要和通知广播模型一起收口。
3. `recommend_event` 一次行为一行是合理的，但当前在线热度重算直接扫描最近 7 天原始事件；热门内容会出现“越热，单次写越贵”，应改小时/日聚合投影。
4. Search 的统一投影方向正确；当前仓库已经出现并行 Agent 新增的 `098_search_document.sql`，请勿覆盖其工作。
5. `file_relation` 通用表可以保留；本轮新增 `097_storage_relation_idempotency.sql`，补数据库级唯一绑定，解决并发先查再插可能重复。
6. `wf_business_link / wf_event`、`member_account_flow`、`oa_resource_booking` 属真实业务事实，不应因为表大就机械拆成各业务私表。
7. Blog/Forum/Space/Video/Podcast/Chat 多个累计 count 仍是 PostgreSQL integer，正式超大规模前需统一评估 bigint。

## 六、验证

- ERP Admin Application `/t:Compile /p:Restore=false`：通过。
- ERP Admin HttpApi 完整 Compile：仍被共享 `obj/project.assets.json` 的 NETSDK1060 `path1` 环境问题阻塞，不是本轮源码错误。
- 搜索确认：ERP 模块已无 `Insertable/Updateable/Deleteable<ErpDocumentRelation>`。
- DbInit 顺序确认保留 `094`，并登记 `095 / 096 / 097`；并行 Agent 已继续登记 `098_search_document.sql`，未覆盖。

本轮未执行真实数据库迁移。
