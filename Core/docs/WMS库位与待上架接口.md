# WMS 库位与待上架接口

- 任务：DEV24-WMS 首片。
- 管理端前缀 `/api/v1/admin/wms`，权限 `wms.manage`。
- 工作端前缀 `/api/v1/wms/mobile`，只要求登录。组织取 JWT `OrgId`，操作者取 `Uid`/`sub`，请求体不能覆盖。
- 分页统一 `pageIndex`（从 1）与 `pageSize`（1–1000，默认 20），返回 `{ items, totalCount, pageIndex, pageSize }`。
- 错误统一走 `UserFriendlyException` 的业务错误响应；缺失组织或操作者返回 401。

## 管理端

### 仓库选项

`GET /warehouses`

| 参数 | 说明 |
|---|---|
| keyword | 可选，仓库编码或名称包含 |

只返回当前组织仓库，按编码升序，最多 200 条，包含停用项。返回 `id, code, name, enabled`。

复用 `erp_warehouse`，不重复主数据。单独提供是为了让只有 `wms.manage` 的角色也能填充仓库下拉，不必额外持有 ERP 库存权限。

### 库位

`GET /locations`

| 参数 | 说明 |
|---|---|
| warehouseId | 可选，ERP 仓库 |
| zoneCode | 可选，精确匹配 |
| keyword | 可选，库位编码或名称包含 |
| enabled | 可选 |
| pageIndex / pageSize | 分页 |

返回项：`id, warehouseId, warehouseCode, warehouseName, zoneCode, code, name, capacity, enabled, revision, updatedAt`。

`GET /locations/{id}`：同上，不存在返回 404。

`GET /locations/available?warehouseId={id}`：只返回该仓库启用库位，支持 `zoneCode`、`keyword`、分页。仓库不存在、跨组织或停用返回业务错误。

`GET /locations/zones?warehouseId={id}`：返回该仓库的库区集合 `[{ zoneCode, locationCount }]`，按 `zoneCode` 升序，含停用库位。仓库不存在或跨组织返回业务错误，`warehouseId` 为空返回业务错误。用于筛选下拉，库区仍只是库位上的字段。

`POST /locations/save`

```json
{ "id": null, "expectedRevision": null, "warehouseId": "uuid", "zoneCode": "A", "code": "A-01", "name": "一号位", "capacity": 100, "enabled": true }
```

- `id` 为空新建，`revision` 从 0 开始；有 `id` 时 `expectedRevision` 必填。
- 同一组织、同一仓库内 `code` 唯一。
- 新建后不能修改 `warehouseId`。
- 编码、名称、库区去首尾空格后保存。
- 修订冲突：`库位不存在、不属于当前组织或已被更新，请刷新后重试。`

### 待上架任务（只读）

`GET /putaway-tasks`

| 参数 | 说明 |
|---|---|
| warehouseId | 可选 |
| status | 只接受 `PENDING` |
| keyword | 可选，收货单号、物料编码或名称 |
| pageIndex / pageSize | 分页 |

任务来源是 ERP 已确认收货单的未上架行（`accepted_qty > stocked_qty`），不新建任务表。返回项：

`id`（ERP 收货行 ID）、`receiptId, receiptNo, receiptDate, warehouseId, warehouseCode, warehouseName, lineNo, materialId, materialCode, materialName, materialSpecification, acceptedQty, stockedQty, pendingQty, status`。

`GET /putaway-tasks/{id}`：同上并追加 `suggestedLocations`（该仓库启用库位，最多 100 条）与 `draft`（若有草稿）。不是待上架行时返回 404。

## 工作端（UniAppWork）

`GET /putaway-tasks`：与管理端同源，参数为 `warehouseId`、`keyword`、分页。返回项同上，另加 `hasDraft`、`draftQuantity`。

`GET /putaway-tasks/{id}`：追加 `suggestedLocations` 与 `draft`（`targetLocationId, targetLocationCode, targetLocationName, quantity, note, revision, updatedAt`）。

`PUT /putaway-tasks/{id}/draft`

```json
{ "targetLocationId": "uuid", "quantity": 5, "note": "靠通道", "commandId": "uuid", "expectedRevision": 0 }
```

返回 `{ id, sourceItemId, targetLocationId, quantity, revision, replayed }`。

规则：

- 目标库位必须属于该收货仓库且启用。
- 数量必须大于 0 且不超过 `pendingQty`。
- 同一 `(组织, 收货行)` 只有一条草稿；新建 `expectedRevision` 必须为 0。
- `commandId` 幂等：同一命令、同一内容重放返回原结果且 `replayed=true`；同一命令不同内容拒绝。
- 陈旧修订：`上架草稿已被更新，请刷新后重试。`
- 草稿只写 `wms_putaway_draft`，不改 ERP `stocked_qty`、库存或收货单状态。

## 未开放

- 正式上架、移库、盘点、库位级库存、批次/序列号/单位维度入账。
- 管理端执行上架按钮；执行动作在工作端。
- 这些写入等待业务规则确认，只阻断生效命令，不影响本片的查询与草稿。
