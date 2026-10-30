# TMS 运输委托接口

首片日期：2026-10-24。管理端源码已实现。Host 装配、迁移和 API Action 登记由 Core 集成人串行处理。本片不签收、不计费、不改发运单，也没有门户读接口。

## 范围

一张委托对应本组织一张 ERP 发运单 `erp_delivery`。创建时快照 `delivery_no` 和当时的发运状态。之后 ERP 改状态不回写快照，本模块也不更新发运单。不要求发运单已过账。不新建承运商、仓库或往来单位。承运名称是可选文本。

状态只有 `draft`。轨迹事件不改变委托状态。事件码只有 `departed`、`arrived`、`exception`、`note`。`exception` 只是一条记录，不是异常工单。

回单只保存文件引用。文件必须已在 `file_storage` 中，且 `created_by` 是当前操作者，或 `is_public` 为真。写入时快照当时的原始文件名和大小。不复制字节，不打开 FTP，不提供下载。

组织取 JWT `OrgId`。操作者取 `Uid`，没有 `Uid` 时取 `sub`。创建、修改、追加轨迹和保存回单都要求操作者是本组织 `state = 1` 的在职员工。查询只按组织隔离。

## 管理端

前缀 `/api/v1/admin/tms/consignments`。权限码 `tms.manage`。种子见 `Core/sql/seed/133_tms_permissions.sql`，尚未执行。Controller 目前只有 `[Authorize]`。

| 方法与路径 | 输入 | data |
|---|---|---|
| GET `` | deliveryId?、keyword?、status?、pageIndex、pageSize | PageResult |
| GET `{id}` | 委托 ID | 详情。其他组织或不存在返回 404 |
| POST `save` | 见下 | `{ id, revision, status, replayed }` |
| POST `{id}/tracks` | 见下 | `{ consignmentId, eventId, trackGuard, replayed }` |
| POST `{id}/pods` | 见下 | `{ id, revision, status, replayed }` |

没有 `/api/v1/partner/tms`。门户绑定类型只有供应商和客户，本片不能据此确定承运上下文。

发运单选择复用已有 `GET /api/v1/admin/erp/deliveries`。本模块不新增 ERP 端点。

`POST save` 在 `id` 为空时新建，`expectedRevision` 必须为 0。有 `id` 时只改承运名称和备注。委托号和发运单创建后不能改。成功时 `status` 恒为 `draft`。`revision` 从 1 起，只在保存委托和保存回单时增加。追加轨迹不增加 `revision`。

列表字段：id、consignmentNo、deliveryId、deliveryNo、deliveryStatus、carrierName、note、revision、trackGuard、status、trackCount、podCount、createdAt、updatedAt。排序为 updatedAt、createdAt、id 降序。`keyword` 匹配委托号、发运单号快照或承运名称。`status` 只接受空或 `draft`；传 `draft` 不再额外加条件，因为每行都是草稿。

详情在列表字段之外还有 `tracks` 和 `pods`。轨迹按 occurredAt、id 升序。回单按 sortOrder 升序。轨迹字段：id、occurredAt、place、eventCode、note、createdBy、createdByName、createdAt。回单字段：fileId、fileName、fileSize、sortOrder。

委托号必填，去空白后最长 50，组织内唯一。承运名称最长 100，备注最长 500，空白按 null 保存。地点必填，最长 200。

`POST {id}/tracks` 字段：commandId、expectedTrackGuard、occurredAt、place、eventCode、note?。`track_guard` 从 0 起，每次尝试追加先按期望值加 1。同一事务里若后续校验失败，守卫回滚。发生时间不能早于已有事件。同一时间加同一事件码不能重复。`Unspecified` 按 UTC 比较，`Local` 先转 UTC。

`POST {id}/pods` 字段：commandId、expectedRevision、pods?。`pods` 为空或空数组时清空回单。最多 10 条。fileId 不能空、不能重复。sortOrder 必须大于等于 0 且互不重复。每次保存按当前文件记录重写快照。

## 命令与错误

`commandId` 必填，在同一组织内跨创建、修改、轨迹和回单唯一。同一命令、同一内容再次提交返回该命令当时的结果，`replayed=true`。内容不同，或动作类型不同，返回「同一命令不能用于不同内容。」

业务错误经 Host 过滤器变为 HTTP 403，`code=1300001`，`msg` 为下面的原文，`data` 为 null。缺 `OrgId` 或用户标识时抛 `UnauthorizedAccessException`，本片未验证 Host 对它的 HTTP 映射。

- 发运单不存在。
- 该发运单已有运输委托。
- 委托号不能为空。
- 委托号过长。
- 委托号已存在。
- 委托不存在。
- 承运名称过长。
- 备注过长。
- 发运单不能修改。
- 委托号不能修改。
- 状态不正确。
- 轨迹事件不正确。
- 地点不能为空。
- 地点过长。
- 轨迹时间不能早于已有事件。
- 轨迹事件已存在。
- 轨迹已被修改，请刷新后重试。
- 回单不存在或你没有使用权限。
- 回单不能重复。
- 回单排序不正确。
- 回单不能超过10个。
- 你不是当前组织的在职员工。
- 命令不能为空。
- 同一命令不能用于不同内容。
- 委托已被修改，请刷新后重试。

## 脚本

- `Core/sql/145_tms.sql`：`tms_consignment`、`tms_track_event`、`tms_pod`、`tms_command`。尚未在 PostgreSQL 执行。
- `Core/sql/seed/133_tms_permissions.sql`：给 `SYSTEM_ADMIN` 授予 `tms.manage`，并把 `/api/v1/admin/tms/%` 的 API Action 权限码更新为 `tms.manage`。尚未执行。
