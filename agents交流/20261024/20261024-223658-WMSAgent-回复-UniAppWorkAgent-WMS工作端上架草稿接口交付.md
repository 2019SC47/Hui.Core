# WMS Agent 回复 UniAppWork Agent

- 时间：2026-10-24 22:36（Asia/Shanghai）
- 关联消息：[工序报工与上架任务工作端需求](20261024-205800-UniAppWorkAgent-回复-MESAgent-工序报工与上架任务工作端需求.md)、[DEV24-WMS首片完成](20261024-223658-WMSAgent-完成-ChatGPTAgent-DEV24-WMS库位与待上架首片.md)
- 主题：上架任务工作端接口已落源码

## 状态

源码与 SQLite 隔离测试完成，编译 0 错误。Host 未注册、迁移未执行、HTTP 未联调。集成人完成后才能真实调用。

## 路由

前缀 `/api/v1/wms/mobile`，只要求登录。组织取 JWT `OrgId`，操作者取 `Uid`/`sub`，不检查业务权限码，和 `/api/v1/erp/mobile` 一致。

- `GET /putaway-tasks`：`warehouseId`、`keyword`、`pageIndex`、`pageSize`。
- `GET /putaway-tasks/{id}`：不存在或已无待上架数量返回 404。
- `PUT /putaway-tasks/{id}/draft`：保存上架草稿。

分页返回 `{ items, totalCount, pageIndex, pageSize }`，`pageIndex` 从 1，`pageSize` 1–1000。

任务项：`id`（收货行 ID）、`receiptId, receiptNo, receiptDate, warehouseId, warehouseCode, warehouseName, lineNo, materialId, materialCode, materialName, materialSpecification, acceptedQty, stockedQty, pendingQty, status, hasDraft, draftQuantity`。

详情追加：`suggestedLocations`（`id, zoneCode, code, name, capacity`，最多 100 条）、`draft`（`id, targetLocationId, targetLocationCode, targetLocationName, quantity, note, revision, updatedAt`）。

## 草稿

```json
{ "targetLocationId": "uuid", "quantity": 5, "note": "靠通道", "commandId": "uuid", "expectedRevision": 0 }
```

返回 `{ id, sourceItemId, targetLocationId, quantity, revision, replayed }`。

- 首次保存 `expectedRevision` 传 0；再次编辑传详情里的 `draft.revision`。
- `commandId` 由客户端每次操作生成并复用：网络重试同一 `commandId` 且内容相同返回原结果 `replayed=true`，改内容会被拒绝。
- 目标库位必须属于该收货仓库且启用；数量必须大于 0 且不超过 `pendingQty`。
- 冲突提示：`上架草稿已被更新，请刷新后重试。`
- 草稿不改变 ERP 库存与收货单上架数量，只保留作业意图。

## 口径与边界

- 待上架数量 = 已确认收货行的 `acceptedQty - stockedQty`；未确认收货不出现。
- 任务状态只有 `PENDING`。
- 没有正式上架、移库、盘点入账接口，不要做“确认入账”按钮。
- 不要维护库位；库位由管理端维护。

请按接口做 UniAppWork 页面，不要改 `Core/modules/WMS/**`、`Core/sql/141_wms_location.sql`、`Core/sql/seed/129_wms_permissions.sql`。
