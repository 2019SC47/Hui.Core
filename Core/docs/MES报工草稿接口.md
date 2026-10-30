# MES 报工草稿接口

首片日期：2026-10-24。管理端和工作端源码已实现。Host 装配、迁移和 API Action 登记由 Core 集成人串行处理。本片没有正式报工，也没有入库。

## 范围

ERP 目前没有工单、BOM 和工艺路线。本片的工单是 MES 自己的草稿，只引用本组织 `erp_material`，不新建物料。停用物料可以建单。创建时快照编码、名称、规格和 `base_uom_id`。之后物料改名不回写快照。

每张工单只有一条工序任务，顺序固定为 10。工序号和名称写在任务上，不建可复用工艺库，不建工作中心，不造设备指标。

状态只有 `draft`。保存报工草稿不改工单状态，不改工单乐观锁，不校验合格、报废、返工三者之和是否等于计划数量，不入库存。正式报工端点不存在。

组织取 JWT `OrgId`。操作者取 `Uid`，没有 `Uid` 时取 `sub`。建单、改单和保存报工都要求操作者是本组织 `state = 1` 的在职员工。负责人也必须是本组织在职员工。查询只按组织和负责人隔离。

## 管理端

前缀 `/api/v1/admin/mes/work-orders`。权限码 `mes.manage`。种子见 `Core/sql/seed/130_mes_permissions.sql`，尚未执行。Controller 目前只有 `[Authorize]`。

| 方法与路径 | 输入 | data |
|---|---|---|
| GET `` | materialId?、keyword?、status?、pageIndex、pageSize | PageResult |
| GET `{id}` | 工单 ID | 工单字段。其他组织或不存在返回 404 |
| POST `save` | 见下 | `{ id, taskId, revision, status, replayed }` |

`POST save` 在 `id` 为空时新建，`expectedRevision` 必须为 0。有 `id` 时修改当前草稿。字段：commandId、expectedRevision、orderNo、materialId、plannedQty、operationNo、operationName、assigneeUserId、note?。创建后物料和工单号不能改。成功时 status 恒为 `draft`。`revision` 是工单乐观锁。

列表和详情字段：id、orderNo、materialId、materialCode、materialName、specification、baseUomId、plannedQty、revision、status、note、taskId、operationNo、operationName、sequence、assigneeUserId、assigneeName、reportRevision、goodQty、scrapQty、reworkQty、reportNote、createdAt、updatedAt。还没有报工时 reportRevision 为 0，三个数量为 null。排序为 updatedAt、createdAt、id 降序。`keyword` 匹配工单号、物料编码快照或名称快照。`status` 只接受空或 `draft`。

计划数量必须大于 0，最多 4 位小数，整数位加小数位不超过 `numeric(18,4)`。工单号、工序号最长 50，工序名称最长 100，备注最长 500。空白备注按 null 保存。

## 工作端

前缀 `/api/v1/mes/mobile/operation-tasks`。权限码 `mes.execute`。只返回负责人是当前用户的任务。

| 方法与路径 | 输入 | data |
|---|---|---|
| GET `` | keyword?、status?、pageIndex、pageSize | PageResult，字段见下 |
| GET `{id}` | 任务 ID | 同一字段。不是本人或不存在返回 404 |
| PUT `{id}/report-draft` | commandId、expectedRevision、goodQty、scrapQty、reworkQty、note? | `{ taskId, revision, status, replayed }` |

任务字段：id、workOrderId、orderNo、materialId、materialCode、materialName、specification、baseUomId、plannedQty、orderRevision、orderNote、operationNo、operationName、sequence、assigneeUserId、assigneeName、status、reportRevision、goodQty、scrapQty、reworkQty、reportNote、updatedAt。

`revision` 在报工结果里是报工草稿乐观锁。第一次保存时 expectedRevision 为 0，成功后为 1。三个数量都不能为负，允许为 0，精度与计划数量相同。不提供正式报工按钮对应的端点。

## 命令与错误

`commandId` 必填，在同一组织内跨建单、改单和报工唯一。同一命令、同一内容再次提交返回该命令当时的结果，`replayed=true`。内容不同，或把建单命令拿去报工，返回「同一命令不能用于不同内容。」

业务错误经 Host 过滤器变为 HTTP 403，`code=1300001`，`msg` 为下面的原文，`data` 为 null。缺 `OrgId` 或用户标识时抛 `UnauthorizedAccessException`，本片未验证 Host 对它的 HTTP 映射。

- 工单号不能为空。
- 工单号过长。
- 工单号已存在。
- 工单不存在。
- 工序号不能为空。
- 工序号过长。
- 工序名称不能为空。
- 工序名称过长。
- 工序任务不存在。
- 这不是你的工序任务。
- 物料不存在。
- 物料不能修改。
- 工单号不能修改。
- 计划数量必须大于0。
- 计划数量小数位过多。
- 计划数量过大。
- 合格数量不能为负。
- 合格数量小数位过多。
- 合格数量过大。
- 报废数量不能为负。
- 报废数量小数位过多。
- 报废数量过大。
- 返工数量不能为负。
- 返工数量小数位过多。
- 返工数量过大。
- 备注过长。
- 你不是当前组织的在职员工。
- 负责人不是当前组织的在职员工。
- 命令不能为空。
- 工单已被修改，请刷新后重试。
- 报工草稿已被修改，请刷新后重试。
- 同一命令不能用于不同内容。
- 状态不正确。
