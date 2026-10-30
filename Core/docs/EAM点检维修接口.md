# EAM 点检维修接口

首片日期：2026-10-26。管理端源码与 SQLite 隔离测试（64 项）已实现，Host 装配、迁移、API Action 登记由 Core 集成人串行处理，尚未执行。

## 范围

设备台账、点检记录、维修记录。设备主数据为本模块自建 `eam_equipment`（编码同组织唯一），未引用 OA 资产（`oa_asset` 是行政资产台账，设备专业属性与关联规则未定）；后续确定关联规则后可加资产引用字段，当前不建。

- 组织取 JWT `OrgId`；写入操作者取 `Uid`，缺 `Uid` 时取 `sub`；写入要求该用户是本组织 `state = 1` 的在职员工，查询只按组织隔离。
- 点检结果只做登记，不回写设备状态；「异常转维修」等规则未定，无对应命令。
- 维修状态由 `repairedAt` 推导（有值 = `repaired` 已修复，空 = `open` 待修），不是独立生效命令；维修关闭审批、设备停机/启用规则未定，未提供。
- 不做：备件、工单、MES/WMS 联动、二维码、图片上传。

## 管理端 `/api/v1/admin/eam`

权限码 `eam.manage`（`Core/sql/seed/135_eam_permissions.sql`，未执行），Controller 目前只有 `[Authorize]`。分页 `pageIndex`/`pageSize`。成功包络 `{ success:true, msg:"success", code:0, data }`。

| 方法与路径 | 输入 | data |
|---|---|---|
| GET `equipments` | keyword?、enabled?、pageIndex、pageSize | PageResult |
| POST `equipments/save` | 见下 | `{ id, revision, replayed }` |
| GET `inspections` | equipmentId?、result?、inspectedFrom?、inspectedTo?、pageIndex、pageSize | PageResult |
| GET `inspections/{id}` | 点检 ID | 点检字段。他组织或不存在返回 404 |
| POST `inspections/save` | 见下 | 点检字段（含新 revision） |
| GET `repairs` | equipmentId?、status?、pageIndex、pageSize | PageResult |
| GET `repairs/{id}` | 维修 ID | 维修字段。他组织或不存在返回 404 |
| POST `repairs/save` | 见下 | 维修字段（含新 revision） |

设备列表项：id、code、name、enabled、remark?、revision、createdBy、createdByName?、createdAt、updatedAt。排序 updatedAt、createdAt、id 降序；`keyword` 匹配编码与名称。

`POST equipments/save`：id 空=新建（expectedRevision 必须 0），id 有值=修改。字段：commandId、expectedRevision、code、name、enabled、remark?。code 1～50 字且同组织唯一（修改时可改编码，同样查重），name 1～200 字。commandId 同组织唯一；同命令同内容重放返回 `replayed=true`，同命令不同内容报「同一命令不能用于不同内容。」；版本不符报「设备已被修改，请刷新后重试。」

点检列表项：id、equipmentId、equipmentCode、equipmentName（创建时快照，设备改名不回写）、inspectedAt、result、abnormalRemark?、revision、createdBy、createdByName?、createdAt、updatedAt。按 inspectedAt 降序。`result` 只允许 `normal`/`abnormal`；`inspectedFrom`/`inspectedTo` 含两端，倒挂报「点检日期范围不正确。」。

`POST inspections/save`：id 空=新建（expectedRevision 必须 0），id 有值=修改。字段：equipmentId、inspectedAt（必填）、result、abnormalRemark?（≤500 字，异常时也允许为空）、expectedRevision。设备必须属于本组织（停用设备仍可登记）；创建时快照设备编码、名称；设备创建后不可修改（报「设备不能修改。」）；版本不符报「点检记录已被修改，请刷新后重试。」

维修列表项：id、equipmentId、equipmentCode、equipmentName（快照）、status、faultDesc、repairedAt?、result?、revision、createdBy、createdByName?、createdAt、updatedAt。排序 updatedAt、createdAt、id 降序。`status` 只允许 `open`（repairedAt 为空）/`repaired`（repairedAt 有值），筛选即按 repaired_at 判空，库中不存状态列。

`POST repairs/save`：id 空=新建（expectedRevision 必须 0），id 有值=修改。字段：equipmentId、faultDesc（1～2000 字）、repairedAt?（补记修复时间后状态自动流转为 `repaired`）、result?（≤500 字）、expectedRevision。设备必须属于本组织且不可修改；版本不符报「维修记录已被修改，请刷新后重试。」

## 错误

业务错误 HTTP 403、`code=1300001`、`msg` 为下列原文；缺 `OrgId`/用户标识抛 `UnauthorizedAccessException`（Host 映射未验）：

- 命令不能为空。／同一命令不能用于不同内容。
- 设备编码已存在。／设备不存在。／设备已被修改，请刷新后重试。／设备不能修改。
- 编码不能为空。／编码过长。／名称不能为空。／名称过长。／备注过长。
- 点检时间不能为空。／点检结果不正确。／点检日期范围不正确。／异常备注过长。／点检记录已被修改，请刷新后重试。／点检记录不存在。
- 故障描述不能为空。／故障描述过长。／维修结果过长。／维修状态不正确。／维修记录已被修改，请刷新后重试。／维修记录不存在。
- 你不是当前组织的在职员工。

## 待定规则（不阻断本片）

- 设备与 OA 资产/ERP 资产的关联方式。
- 点检异常转维修的流转命令、点检项目与计划。
- 维修关闭审批、设备停机/启用生效命令。
- 以上确定前，仅提供上述登记与查询能力。
