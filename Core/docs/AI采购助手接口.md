# AI采购助手接口

2026-10-07源码切片。运行主Host尚未部署更新。

`POST /api/v1/admin/erp/purchase-orders/{id:guid}/assistant`。要求登录且Platform=internal，Uid/OrgId从JWT解析。管理端沿用`erp.purchase.order`权限；AlternativePermission支持现有采购角色，无需新增AI超级角色。Application在读取前和生成后重新验证启用用户、员工、组织、部门及采购权限，固定管理员仍需有效组织员工身份。

```json
{"question":"概括这张采购单","modelCode":"general.fast"}
```

问题非空，最多500字符；modelCode仅general.fast/general.smart，默认fast。HTTP body最多8KiB。拒绝额外字段，客户端不能设置orgId、数据等级、Prompt、工具或事实。仅本地模型，不允许DeepSeek和云降级。

响应沿统一包络，data为：

| 字段 | 含义 |
|---|---|
| answer | 模型参考解释，按普通文本显示 |
| source | 服务端实际提供给模型的裁剪事实 |
| modelCode / promptVersion | 本地逻辑模型；当前erp.purchase-order.v1 |
| inputTokens / outputTokens | Provider用量，可空 |
| durationMs | 应用读取、生成和权限复验总耗时 |
| requestId | 本次生成事件标识；不替代Host的X-Trace-Id |

source包含sourceId=purchase-order、businessType=erp.purchase-order、businessId、orderNo、revision、readAt（UTC）、supplierName、status、orderDate、expectedDate及items。每行只有lineNo/materialName/orderedQty/expectedDate，没有数量单位。来源ID用于绑定，不展示给普通业务用户。

固定只读工具`erp.purchase_order.get`由服务器执行一次，调用ERP采购Service的`GetAssistantSourceAsync`。Query按orgId/id读取头，仅投影所需列；明细有序最多读取21条，超过20条拒绝整单，不返回截断事实。单号64、供应商/物料名120字符上限，Provider另校验默认6000字符上下文预算。查询不读取单价、税率、金额、备注、直采原因、关联单据或财务信息；不新增业务数据库写入。

ReadAt是工具读取完成时间，Revision是读取头时的版本，不是MVCC快照或当前版本锁。生成期间订单可能变化，使用结果前需核对原始单据；每次提问重新读取，不使用客户端历史作为事实。

模型输出须为完整JSON对象，仅answer和sourceIds=[purchase-order]；length截断、坏JSON、缺失/伪造来源均拒绝。验证来源绑定不等于验证所有自然语言事实，不能据此直接采购、付款、确认收货或审批。

跨组织和不存在对象返回相同“采购订单不存在或无法查看”。模型/上下文/权限业务异常沿当前Host业务错误（HTTP403/code1300001）；匿名401、非internal403/code1200001，DTO校验400。客户端断开或取消中止生成并释放并发槽。本地最多1并发，忙时业务拒绝。前端请求超时610秒覆盖服务端最大600秒；实际Provider默认180秒。

结构化事件记录requestId、用户/组织/单据ID、Tool、来源Revision、Prompt版本、模型、结果、Token与耗时，无问题/事实/回答正文。Host操作日志关联HTTP状态和TraceId。尚无专用AI数据库审计、配额和持久会话。

AdminWeb采购详情显示参考解释及可展开来源事实。支持快速问题、两本地模型、生成中禁重复、取消、错误重试；切单/销毁组件取消并清空上下文，收起取消在途请求。不渲染模型HTML。

验证：56项Provider协议检查；47项隔离采购数据库/HTTP/本地模型检查；Vue类型检查和Vite构建通过。浏览器组件使用合成响应核验正常/失败/取消/切单状态，未代表真实JWT或完整业务页面发布验收。
