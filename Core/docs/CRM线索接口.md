# CRM线索与跟进接口

首片日期：2026-10-24。源码已实现，Host装配、迁移、API Action登记由Core集成人串行处理。当前仅提供管理端API，不将管理接口直接用于互联网端或未经设计的工作端个人视图。

## 权限与范围

路由前缀 `/api/v1/admin/crm`，统一权限 `crm.manage`。持该权限的内部用户可管理当前组织的线索，并非仅负责人本人；如需要本人移动跟进，另建用户端服务/Controller并明确数据范围。

组织只从已认证 `OrgId` claim读取，操作者取 `Uid/sub`；输入不接受组织/创建人覆盖。负责人必须是本组织 `State=1` 的员工。历史负责人/跟进人的姓名在当前组织内批量回填，不跨组织反查。

## 精确路由与字段

| 方法与路径 | 输入 | data |
|---|---|---|
| GET `leads` | pageIndex/pageSize、keyword?、ownerUserId? | PageResult<CrmLeadDto> |
| GET `leads/{id}` | 线索ID | CrmLeadDto；本组织不存在返回404 |
| POST `leads/save` | SaveCrmLeadInput | `{id,revision}` |
| GET `owners/options` | pageIndex/pageSize、keyword? | PageResult<{userId,employeeNo,name}> |
| GET `leads/{id}/activities` | pageIndex/pageSize | PageResult<CrmActivityDto> |
| POST `leads/{id}/activities` | AddCrmActivityInput | `{id,leadRevision,replayed}` |

SaveCrmLeadInput：`id?`、`expectedRevision?`、`title`（必填，200）、`companyName`（必填，200）、`contactName?`（100）、`contactPhone?`（50）、`ownerUserId`（必填）、`description?`（2000）。新增revision从1开始；编辑必须传详情返回的expectedRevision，条件更新成功后递增。冲突拒绝整次覆盖，保留服务端原内容。

CrmLeadDto：id/title/companyName/contactName/contactPhone/ownerUserId/ownerName/description/revision/createdAt/updatedAt。列表与详情不返回orgId等可被客户端当写入上下文的字段。

AddCrmActivityInput：`commandId`（非空UUID）、`expectedRevision`（线索当前版本）、`content`（必填，2000）、`occurredAt`（ISO8601带时区，非空）。同命令同规范化内容、发生时间、操作者与原版本重试返回原结果；更换上述参数拒绝。跟进记录只追加，不提供编辑/删除接口。

CrmActivityDto：id/content/occurredAt/createdBy/createdByName/createdAt。跟进列表分页，不把全部历史嵌入线索详情。发生时间保存为UTC并规范到PostgreSQL微秒精度；不是客户端时间戳版本锁。

## 前端接线

AdminWeb先做线索列表、编辑抽屉和跟进侧栏。负责人远程分页选项使用owners/options，不拉取全部组织员工。保存失败保留表单；版本冲突提示刷新核对，不能强行覆盖。新增跟进在一次提交的重试中复用同commandId，成功后用leadRevision刷新线索版本，再回读跟进。

本片无商机/客户转换、赢单、删除、批量导入、ERP客户或订单生成端点。不要臆造这些路径，也不要复用save模拟状态流转。

## Core集成清单

- Host引用 `Hui.Core.CRM.Admin.HttpApi.csproj`，Module依赖 `Hui.Core.CRM.Admin.CrmAdminHttpApiModule`。
- DbInit按项目现行方式登记 `136_crm.sql` 和CRM的 `CrmLead/CrmActivity`（如当前DbInit仍使用实体装配）。权限种子为 `seed/125_crm_permissions.sql`；ApiAction首次同步默认映射此路由前缀到crm.manage，重复同步保留人工配置。
- Solution按需要加入四个业务工程与专项测试。客户端页面落地前不先建空菜单；菜单/角色授权由客户端与Core约定。
- 本Agent没有改这些共享入口。种子只给SYSTEM_ADMIN登记crm.manage，不自动扩大其他已有角色权限。

## 验证边界

模块及专项工程Build成功；SqlSugar SQLite临时独立库与仓库IUnitOfWork实现通过34项检查，覆盖CRUD/分页、组织隔离、负责人资格、版本冲突、顺序命令重放、参数冲突、外层事务/故障回滚与控制器claim。

SQLite测试不证明PostgreSQL多连接竞争。已实现revision冲突后重查同command的逻辑，但真实PG并发重放、136脚本执行/重放、Host/JWT、普通角色403和页面均待集成验收。未执行正式迁移、seed或Git提交。
