# CRM与QMS首期接入

2026-10-24。对应[新模块编码派单](../../docs/全线联动/13-20261024外部协作与新模块编码推进.md)。当前为管理端源码首件与宿主装配，不是目标库/真实JWT/页面验收完成。

## 模块与权限

- CRM：`Hui.Core.CRM.Admin`，Host组合`CrmAdminHttpApiModule`与`CrmAdminApplicationModule`；权限`crm.manage`。
- QMS：`Hui.Core.QMS.Admin`，Host组合`QmsAdminHttpApiModule`与`QmsAdminApplicationModule`；检验项目/方案权限`qms.inspection.manage`。
- 组织取服务端`OrgId` claim，操作者取`Uid`或`sub`；请求不能覆盖组织/操作者。管理权限在现有AdminPermissionMiddleware检查，API Action首次登记分别填入上述动作码。
- seed125/126仅给现有SYSTEM_ADMIN默认赋权，普通业务角色需要显式授权；没有页面前不创建空菜单。

## CRM线索与跟进

前缀`/api/v1/admin/crm`，具体输入/输出以`CrmLeadDtos.cs`及`CrmLeadAdminController.cs`实际源码为准。

| 方法 | 路由 | 用途 |
|---|---|---|
| GET | /leads | 按当前组织分页查询线索，支持keyword/ownerUserId |
| GET | /leads/{id} | 本组织线索详情 |
| POST | /leads/save | 新增/编辑线索，编辑带expectedRevision |
| GET | /owners/options | 当前组织有效负责人分页选项 |
| GET | /leads/{id}/activities | 线索跟进记录分页 |
| POST | /leads/{id}/activities | 追加跟进，含commandId/expectedRevision/content/occurredAt |

有`crm.manage`的管理用户管理当前组织线索，owner是跟进负责人，不表示只有owner可查看。跟进为追加记录，不提供覆写历史接口。并发编辑以修订号裁决，同命令重放仍校验内容与原修订号。不自动创建ERP客户/销售单，不含商机全生命周期。

AdminWeb优先接线索列表/编辑/详情/跟进；ExtJS接高密度列表。UniAppWork若需要本人移动范围应由后端提供对应用户端契约，不能直接复用管理端接口绕过角色边界。

## QMS检验基础

前缀`/api/v1/admin/qms`，契约和样例见[QMS首片对接卡](开发进度/项目/20261024-QMS检验基础维护首片.md)。

| 方法 | 路由 | 用途 |
|---|---|---|
| GET | /inspection-items | 检验项目分页 |
| GET | /inspection-items/{id} | 项目详情 |
| POST | /inspection-items/save | 项目新增/带版本编辑 |
| GET | /inspection-plans | 检验方案分页 |
| GET | /inspection-plans/{id} | 方案与明细 |
| POST | /inspection-plans/save | 同事务保存方案头与完整明细，带版本编辑 |

项目类型为qualitative/quantitative；定量单位必填。方案行不得重复项目，引用必须属于当前组织且可用，验收标准必填。方案是可修改基础配置，后续IQC任务应冻结检验依据快照；本片没有正式判定放行、改判或ERP数量回写。移动检验页面必须等待任务/结果用户契约，不能把管理配置页当现场检验。

## 迁移与验证

- `Core/sql/136_crm.sql`、`137_qms.sql`登记DbInit升级清单；`seed/125_crm_permissions.sql`、`126_qms_permissions.sql`沿现有种子自动发现。
- 本轮只编写/登记脚本，不执行正式库迁移或seed。SQLite隔离用例不等同PostgreSQL迁移、索引或多连接并发验证。
- Host装配与API默认权限映射由协调执行人串行接入；实际Build、回归、未验层见[本批进度](开发进度/公共/20261024-外部协作与新模块实际编码推进.md)。

Partner采购订单读侧见[独立接口契约](Partner供应商采购订单接口.md)，只读首件不代表PO响应/ASN已实现。
