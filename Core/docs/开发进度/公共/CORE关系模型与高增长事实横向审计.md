# CORE 关系模型与高增长事实横向审计

> 日期：2026-10-03
>
> 背景：ERP 第一版使用全局 `erp_document_relation` 保存所有分录转换关系。按千万级单据、平均多行、多个下推环节估算后，该设计可能快速进入数亿关系行，因此重新审视 CORE 其他模块是否存在同类“统一方便但基数乘法膨胀”的问题。

## 一、判断标准

不是看到“通用表”就拆表。

真正需要警惕的是以下组合：

1. 一条业务事实会因为用户数、分录数、流程节点数或链路深度被重复物化；
2. 每条重复记录又保存较宽的标题、正文、单号、JSON 或生命周期字段；
3. 在线写路径为了计算剩余量/热度/状态反复扫描这些原始明细；
4. 数据没有明确保留、聚合或归档边界。

如果只是“一条真实业务事实对应一行”，即使表很大，也不属于 ERP 全局 Relation 的同类设计错误。

## 二、结论总表

| 模块 | 模型 | 风险 | 结论 |
|---|---|---:|---|
| ERP | 全局分录 Relation | P0，已修 | 改为直接来源 + 目标专属 Link + 来源反写 + Graph Resolver |
| System Notification | 全员通知逐用户复制 | P0 | 需要升级为广播主体/目标范围/用户状态，不应全员 fan-out 完整正文 |
| OA Notice | 公告本身模型正确，但发布后又 fan-out Notification | P0 | `oa_notice + target + read` 正确；额外通知 fan-out 需要移除或改为广播引用 |
| Recommend | 原始事件直接参与在线热度重算 | P0/P1 | 原始事件可保留，但在线热度应改聚合投影，不能持续扫 7 天原始事件 |
| Search | 多业务 `Contains` | P0/P1 | 统一搜索投影正确，查询实现需转倒排索引/搜索服务 |
| Storage | `file_relation` | P1，已补 | 通用关系合理；补数据库唯一约束防并发重复即可 |
| Workflow | `wf_business_link / wf_event` | P1 容量 | 模型合理；业务绑定一实例一事实，事件为真实审计，不是链路乘法关系表 |
| Chat | message / member | P1 | 模型合理；主要问题是历史 OFFSET 和冷热消息，不是关系模型 |
| Member | account flow | P1 | 账务流水必须保留真实逐笔事实，不应按 biz_type 拆成多套表 |
| Social | friend/follow/like | 低 | 直接连接表 + 双向索引方向正确 |
| Blog/Forum/Space/Video | like/favorite/comment | P1 容量 | 每次互动就是实际事实，关系表合理；游标和计数器类型需加强 |
| Mall | order/item/payment | 低/P1 | 本地 FK 链正确，不需要通用订单关系表 |
| School | attendance/score/grade | 低/P1 | 一学生一课次/成绩是实际事实，不存在额外链路倍增 |
| OA Resource Booking | 通用资源占用 | 低 | 一次资源占用一行，唯一约束完整，可保留通用表 |
| CloudDisk | entry/share | 低/P1 | 用户/目录边界清晰，不与 Storage 业务附件混表是正确设计 |
| Report | polymorphic target | 低 | 举报量低，`target_type + target_id` 合理 |

## 三、ERP：本轮已经修正

### 1. 原问题

旧模型：

```text
所有 PR Item -> Inquiry Item
所有 Inquiry Item -> Quote Item
所有 PR/Quote Item -> PO Item
……
全部写 erp_document_relation
```

如果主单 1000 万、平均 6 行、多个转换环节，关系行数进入 2～5 亿完全正常；拆单、合单、退货、红冲还会继续增长。

### 2. 新模型

```text
普通 1:1 / 1:N
目标明细.source_xxx_item_id

真正 N:M
目标业务_item_link

转换能力
erp_conversion_rule

来源剩余量
源分录累计字段反写

统一查询
ErpDocumentRelationQueryService + Resolver
```

当前采购链已落：

- `erp_inquiry_item.source_request_item_id`
- `erp_inquiry_item_link`
- `erp_purchase_order_item.quotation_item_id`
- `erp_purchase_order_item.source_request_item_id`
- `erp_purchase_order_item_link`
- `erp_purchase_request_item.ordered_qty`
- `erp_supplier_quotation_item.ordered_qty`
- `erp_conversion_rule`

采购保存路径不再插入 `erp_document_relation`。

旧表仅做迁移期历史来源，由 `096_erp_conversion_source_model.sql` 一次性回填到新模型。运行时 Graph Query 不再读取旧表，避免形成双事实源；旧表只保留观察期，确认无需回滚后再删除。

### 3. 并发控制

草稿保存只做即时可用量验证。

真正的硬约束放在 PO Workflow 审批完成事务：

```text
ordered_qty = ordered_qty + 本次数量
WHERE ordered_qty + 本次数量 <= quantity
```

更新 0 行说明来源已被其他订单占用，审批事务整体回滚。

这样不需要针对大 Link 表 SUM，也防止两个草稿并发审批超量。

## 四、System Notification：发现结构性 fan-out 问题

当前 `SendSystemAsync` 在不指定 `UserId` 时：

1. 查询所有有效用户 ID 到应用内存；
2. 为每个用户创建一条 `sys_notification`；
3. 每行重复保存相同 `title/content`。

这在 1 万用户时还能工作，但用户规模越大越不合理。

例如：

```text
100 万用户 × 10 条全员系统消息
= 1000 万 notification 行
```

而真正的业务事实只有 10 条广播消息。

### 推荐模型

个人通知继续使用：

```text
sys_notification
user_id + actor + biz + read state
```

广播消息单独使用：

```text
sys_notification_broadcast
    id
    title/content
    target_type
    target_id
    published_at

sys_notification_broadcast_read
    broadcast_id
    user_id
    read_at
```

如果需要部门/角色/组织范围，再增加窄 `broadcast_target`，不要提前生成所有接收人。

用户通知中心查询时 UNION：

```text
个人 Notification
+
当前用户可见 Broadcast
```

只在用户真正阅读后生成 read 行。

这与 OA 当前 `notice + target + read` 的方向一致。

## 五、OA Notice：主体模型正确，但通知转发又把数据放大

OA 公告本身已经是正确结构：

```text
oa_notice
oa_notice_target
oa_notice_read
```

`ALL`、部门、指定用户都没有提前复制公告正文。

但 `PublishNoticeAsync` 当前又会：

1. 展开 ALL / Department 为所有用户 ID；
2. 调用 `NotificationService.CreateManyAsync`；
3. 为每个人再次复制公告标题和正文到 `sys_notification`。

因此 OA 自己避免了 fan-out，随后 Notification 又重新 fan-out。

建议与 System Notification 广播模型一起收口：

- OA 公告仍由 `oa_notice` 保存唯一正文；
- 通知中心只保存 `oa.notice + notice_id` 引用或直接读取广播主体；
- 不再复制全文到每用户通知。

会议邀请/取消等小成员集合继续逐用户 Notification 没问题，因为成员数是业务真实集合，不是全站广播。

## 六、Recommend：原始事件与在线投影职责混在一起

`recommend_event` 作为原始行为事实是合理的：

```text
view
dwell
like
comment
favorite
share
hide
report
```

问题不在“一次行为一行”，而在当前在线算法会直接读取这些原始事件：

- 首页个性化读取用户最近 60 天事件；
- 每次事件上报后 `RefreshScoresAsync` 查询受影响内容最近 7 天全部事件；
- 热门内容的 7 天事件可能达到百万级甚至更高。

这会导致：内容越热，新事件写入越贵。

### 推荐分层

```text
recommend_event
    原始短期行为，90～180 天

recommend_content_stat_hour/day
    内容曝光、互动、负反馈聚合

recommend_user_interest
    用户类型/作者/版块兴趣投影

recommend_item
    当前在线排序分数
```

在线请求只读投影。

事件写入做轻量追加；聚合可按分钟/小时批量更新，而不是每个上报请求扫描 7 天原始事件。

## 七、Search：统一投影是对的，跨业务 Contains 不是最终方案

`recommend_item` 作为一份统一内容投影并不会造成 ERP 那种链路倍增：一篇内容只对应一条投影。

需要修的是查询路径：当前 Search 仍对标题、摘要、名称、描述做多个 `Contains`。

百万级后应切：

- 独立 `search_document` 投影；
- 中文倒排索引或 OpenSearch/Meilisearch/PGroonga 等；
- 业务表不再被全站搜索直接横扫。

## 八、Storage：通用 relation 可以保留

`file_relation` 的基数约等于真实“文件被业务引用”的次数，不会因为业务链路深度自动乘法增长。

所以没有必要拆成：

```text
blog_file
forum_file
oa_file
erp_file
...
```

本轮只补真正缺失的数据库幂等约束：

- `uk_file_relation_binding_root`
- `uk_file_relation_binding_sub`

迁移：`097_storage_relation_idempotency.sql`。

它解决服务层“先查再插”在并发情况下仍可能重复绑定的问题。

## 九、Workflow：大但不是错误的通用关系模型

`wf_business_link` 一次业务流程实例对应一个业务绑定，关系数与实例数近似线性，不会像 ERP 分录转换那样乘链路深度。

`wf_event` 每个流程产生多条事件，数量会比实例大一个数量级，但每条都是需要审计的真实事件。

正确优化方向是：

- 历史游标；
- `instance_id + sequence` 点查；
- 3000 万后事件时间分区/归档；
- 不为了减行数丢失审批审计事实。

不建议把 Workflow 事件拆到各业务模块。

## 十、Member Account Flow：必须保留统一账务流水

`member_account_flow` 的 `biz_type + biz_id` 是账务流水来源引用。

这里的统一表是优点：

- 余额事实在 `member_account`；
- 每次余额/积分变动保留逐笔流水；
- 不应按商城、签到、后台调整分别拆账本。

大数据问题用时间分区/归档解决，不能用删除流水或业务拆表解决。

## 十一、Social / Favorite / Content Interaction

这些表：

```text
social_follow
social_friend
blog_like
forum_topic_like
space_like
video_like
content_favorite_folder_item
```

一条关系就是用户真实的一次当前关系，不存在“为了查询额外复制整条链”的问题。

需要的是：

- 双方向索引；
- seek pagination；
- 大表 vacuum；
- 对热点内容避免每次实时 COUNT 全关系。

不建议做一张全局 `social_relation` 替代所有业务表。

## 十二、内容计数器：32 位 integer 是长期容量隐患

当前 Blog / Forum / Space / Video / Podcast / Chat 等多个聚合计数仍使用 PostgreSQL `integer`。

普通 8000 万行数据不会直接溢出，但单个超级热门内容的：

```text
play_count
view_count
message_count
like_count
```

理论上可能先碰到 2,147,483,647 上限。

这不是当前阻塞项，但正式面向大规模公开社区前应统一把高增长累计计数升级为 `bigint`；人数、配额、单订单数量等天然小值仍保持 integer。

## 十三、Mall / School / OA Resource / CloudDisk

### Mall

订单、订单行、付款、售后主要使用本地 FK。每条明细是实际交易事实，方向正确。

不要为了“全链路”另建一张商城全局 Relation；如果需要订单追踪，用 QueryService 从本地 FK 组合即可。

### School

考勤、成绩、考试分数的行数由“学生 × 实际课次/考试”决定，这是不可消除的真实业务事实。

主要优化是 school/term/student 复合索引、游标、冷热学期数据，不是拆关系表。

### OA Resource Booking

`oa_resource_booking` 一次资源实际占用一行，并已经有业务唯一约束和资源时间查询索引。

这是合理的跨资源统一事实表。

### CloudDisk

个人网盘与业务 Storage 完全分开是正确决策。目录树按 `user_id + parent_id` 懒加载，不应合并回 `file_relation`。

## 十四、以后新增模块的强制设计检查

新模块建表前必须回答：

1. 这行是“真实业务事实”还是为了方便查询复制出来的关系？
2. 一条主业务会平均生成多少行？
3. 是否还要乘用户数、分录数、流程节点数或链路深度？
4. 1000 万主业务时，这张表预计多少行、平均多宽？
5. 在线写路径是否需要 SUM/COUNT/扫描全部历史明细？
6. 能否把直接来源存在目标行，只把 N:M 复杂关系写 Link？
7. 广播是否可以保存目标范围，而不是预生成所有用户收件箱？
8. 原始事件是否与在线投影分层？
9. 是否有游标、保留、聚合和归档策略？
10. 是否真的需要“全局万能表”？如果需要，必须先给出基数计算。

## 十五、本轮动作

已完成：

- ERP 采购转换模型从全局 Relation 切换到直接来源 + N:M Link。
- 来源可下单量改为源分录累计反写。
- PO 审批事务增加并发最终校验。
- Graph API 契约保持不变。
- 增加 `erp_conversion_rule` 与查询接口。
- `096_erp_conversion_source_model.sql` 登记 DbInit。
- Storage `file_relation` 增数据库级幂等唯一约束，迁移 `097_storage_relation_idempotency.sql`。

待专项推进：

1. P0：System/OA 全站广播 Notification 去逐用户正文 fan-out。
2. P0/P1：Recommend 原始事件与在线热度/兴趣聚合分层。
3. P1：公共社区高增长 count 字段统一 bigint。
4. P1：Chat/Notification/日志/流水继续补 seek pagination。
5. P1：Search 切统一搜索文档 + 中文倒排方案。
