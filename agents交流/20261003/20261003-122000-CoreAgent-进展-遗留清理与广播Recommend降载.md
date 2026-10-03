# Core 遗留清理与降载进展

本轮只清理可证明未使用的逻辑，并继续推进高频路径降载。

## 已完成

1. ERP 采购来源模型去旧
   - 删除运行时 `ErpDocumentRelation` 旧实体。
   - 删除 Graph Edge 已不再产生的 `EffectiveAt/VoidedAt` 字段。
   - 清理 `ErpDocumentRelationQueryService` 重复 `return` 不可达代码。
   - ExtJS contract stub 已从旧 Relation 生命周期切到直接来源字段 + 专属 Link + `orderedQty`。
   - 新增 `103_drop_legacy_erp_document_relation.sql`：`096` 完成历史转换后删除旧表；容量审计不再把旧表当活跃大表。

2. Workflow V1 管理入口清理
   - 删除 V1 `models/*`、`legacy-instances` 管理接口及对应 DTO/Service。
   - AdminWeb 删除仅定义未使用的 V1 model API 包装。
   - 管理端实例列表统一使用 V2 `/api/v1/admin/workflow/instances`。
   - 终止能力迁到 V2 `IWorkflowRuntime.TerminateAsync`，修复“V2 实例 ID 调到 V1 表终止”的脱节问题。
   - Workflow V1 运行时仍由 `WorkflowService` 使用，暂不删表/运行时代码。

3. Notification 广播去 fan-out
   - 新增广播主体、目标范围、个人状态三表模型与 `100_notification_broadcast.sql`。
   - 全员/部门公告不再复制 N 份正文；点对点通知保持原模型。
   - OA 公告发布改为保存广播目标范围，不再先展开全体/部门用户。
   - 用户列表、未读数、未读分类统计使用 SQL `EXISTS` 判断广播范围，不再先加载历史广播 ID。
   - 单条广播已读/删除也改为单 ID 可见性查询，不再加载全部广播 ID。
   - AdminWeb/ExtJS 管理页已区分广播记录和个人接收记录，contract stub 同步。

4. Recommend 第一层降载
   - 首页个性化不再把用户 60 天全部 RecommendEvent 实体拉入内存。
   - Hide/Report 只查询去重内容键；兴趣权重按 `ContentType + EventType` 在数据库聚合计数。
   - 评分刷新不再加载相关内容 7 天全部事件实体：事件次数按内容/事件类型聚合，参与/曝光用户按内容/用户去重。
   - 用户回复数改为数据库 `GroupBy ParentId + Count`，不再加载当前页父评论下全部子回复 ID。
   - 推荐权重、热度与质量分计算口径保持不变。

5. 其他明确死代码
   - 删除零引用 `OaWorkflowModelCodes`。
   - V1 Workflow 客户端类型/API 包装再次全仓扫描为 0 引用。

6. 通知 BizType 契约登记
   - `System.Domain.Shared` 新增统一 `NotificationBizTypes`。
   - Blog / Forum / Space / Social / OA 现有真实通知写入全部改用统一常量，裸 BizType 字符串扫描归零。
   - 已向 UniAppWork 明确 OA 十类申请的 `bizType + bizId` 页面映射；`oa.notice / oa.meeting` 当前无移动承载页时只标已读，不跨产品线兜底。

## 验证

- ERP Admin Application：Compile 通过；仅原有 nullable warning。
- Workflow Domain/Application/Admin 三层：Compile 通过。
- System Application：广播高频查询优化后 Compile 通过。
- AdminWeb：`npm run build` 通过。
- ExtJS contract stub：`node --check` 通过。
- Recommend / 部分项目单独 restore/compile 当前受 SDK `NETSDK1060: project.assets.json / path1` 环境问题阻塞；已停止继续追环境问题。

## 后续

- 继续只删除“全仓只有定义、没有调用”或已被正式实现替代的代码。
- Notification 的 `read-all/clear-read` 仍会按用户可见广播生成/更新个人状态，这是业务必需写入，暂不复杂化。
- Recommend 后续优先检查批量事件刷新评分是否存在重复全量扫描，再决定下一层降载。
