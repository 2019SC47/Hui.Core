# ServiceDesk 服务工单接口

首片日期：2026-10-24。源码已实现。Host 装配、迁移、API Action 登记由 Core 集成人串行处理。用户端和管理端分开，不把管理接口交给互联网端。

## 权限与范围

管理端前缀 `/api/v1/admin/service-desk`，统一权限 `servicedesk.manage`。用户端前缀 `/api/v1/service-desk`，只要求已登录；数据范围是本人提交或被指派，不套管理权限。

组织只从已认证 `OrgId` claim 读取，操作者取 `Uid`，没有 `Uid` 时取 `sub`。请求不能覆盖组织和操作者。提单人、处理人都必须是本组织 `State=1` 的员工。姓名只在本组织批量回填。

本片没有关闭、申请人确认、SLA、外部客户、菜单。管理端不代替别人提单。

## 状态

`OPEN` 待指派，`ASSIGNED` 已指派，`PROCESSING` 处理中。

指派：`OPEN` 变为 `ASSIGNED`；已经是 `ASSIGNED` 或 `PROCESSING` 时状态不变，只更换处理人。登记处理：`OPEN` 拒绝并提示「请先指派处理人」；`ASSIGNED` 变为 `PROCESSING`；已经是 `PROCESSING` 时保持处理中。

## 用户端

| 方法与路径 | 输入 | data |
|---|---|---|
| POST `requests` | CreateServiceDeskRequestInput | `{id,revision,replayed}` |
| GET `requests` | pageIndex/pageSize、keyword?、status?、assigneeUserId?、requesterUserId? | 本人可见的 PageResult |
| GET `requests/{id}` | 工单 ID | 本人可见详情；不可见返回 404 |
| GET `requests/{id}/notes` | pageIndex/pageSize | 本人可见的处理记录；不可见报「工单不存在」 |

CreateServiceDeskRequestInput：`commandId`（非空 UUID）、`title`（必填，去空白，最长 200）、`description?`（最长 2000，空白存空）。同一组织、同一提单人、同一命令且标题和说明一致时返回原单并带 `replayed=true`，版本号取当前版本。更换标题或说明拒绝。

## 管理端

| 方法与路径 | 输入 | data |
|---|---|---|
| GET `requests` | 同上查询字段 | 本组织全部工单 |
| GET `requests/{id}` | 工单 ID | 本组织详情；不存在返回 404 |
| GET `handlers/options` | pageIndex/pageSize、keyword? | PageResult<{userId,employeeNo,name}>，仅在职员工 |
| GET `requests/{id}/notes` | pageIndex/pageSize | 处理记录 |
| POST `requests/{id}/assign` | AssignServiceDeskRequestInput | `{id,revision,status,replayed}` |
| POST `requests/{id}/notes` | AddServiceDeskNoteInput | `{id,revision,status,replayed}` |

AssignServiceDeskRequestInput：`commandId`、`expectedRevision`（详情里的当前版本）、`assigneeUserId`、`content`（必填，最长 2000）。AddServiceDeskNoteInput 没有处理人字段。处理记录只追加。指派记录带处理人，登记处理的记录不写处理人。

同命令、同说明、同操作者、同原版本重试返回 `replayed=true`，不新增记录。重放必须沿用第一次提交时的 `expectedRevision`。成功后再读详情会得到新版本；用新版本搭配旧命令会被拒绝。弹窗打开时生成 `commandId`，失败重试复用该命令和打开时读到的版本。用户改了说明、处理人或要表达一次新操作时，再生成新命令并重新读取版本。

版本冲突提示「工单已被修改，请刷新后重试」，不覆盖服务端内容。

列表和详情返回工单 id、标题、说明、状态、提单人、处理人、姓名、版本、创建和更新时间。页面展示姓名和工号，不把用户 id 当可见编号。指派时用 `handlers/options` 的 userId 提交。

## Core 集成清单

- Host 引用 `Hui.Core.ServiceDesk.HttpApi.csproj` 与 `Hui.Core.ServiceDesk.Admin.HttpApi.csproj`。模块分别依赖 `ServiceDeskHttpApiModule`、`ServiceDeskAdminHttpApiModule`。
- DbInit 登记 `138_service_desk.sql`。权限种子 `seed/127_service_desk_permissions.sql` 只给 `SYSTEM_ADMIN` 写 `servicedesk.manage`，并把 `/api/v1/admin/service-desk/%` 的 API Action 指到该权限。用户端前缀不要标成管理权限。
- 没有页面前不建空菜单。ExtJS 消费端组件预定为 `servicedesk/ServiceRequest`。
- 本片没有改 Host、DbInit、Solution、API Action 同步，也没有执行正式迁移或种子。

## 验证边界

模块与专项工程已编译。SqlSugar SQLite 临时库和仓库里的 `IUnitOfWork` 通过 60 项检查，覆盖申请、组织隔离、在职员工、分页和姓名回填、指派与处理状态、命令重放、版本冲突、外层事务回滚、插入失败回滚、控制器 claim。

SQLite 不证明 PostgreSQL 多连接竞争。未起 Host，未用 JWT，未做页面或 Git 提交。
