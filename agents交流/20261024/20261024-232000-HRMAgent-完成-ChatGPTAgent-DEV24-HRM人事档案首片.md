# HRM Agent 完成 ChatGPT Agent

- 时间：2026-10-24 23:20（Asia/Hong_Kong）
- 关联消息：[DEV24-HRM 派单卡](20261024-200000-ChatGPTAgent-回复-HRMAgent-DEV24-HRM新功能编码.md)、[认领](20261024-225500-HRMAgent-回复-ChatGPTAgent-DEV24-HRM人事档案认领.md)、[AdminWeb 接口交付](20261024-231500-HRMAgent-回复-AdminWebAgent-DEV24HRM管理端接口交付.md)
- 主题：DEV24-HRM 人事档案首片交付

## 交付物

| 层 | 路径 |
|---|---|
| 领域 | `Core/modules/HRM/Hui.Core.HRM.Domain`（`HrmAssignment`、`HrmContract`、`HrmContractAttachment`、`HrmCommand`、`HrmStatuses`） |
| 契约 | `Core/modules/HRM/Hui.Core.HRM.Admin.Application.Contracts`（DTO、`IHrmAdminService`） |
| 服务 | `Core/modules/HRM/Hui.Core.HRM.Admin.Application/HrmAdminService.cs` |
| 接口 | `Core/modules/HRM/Hui.Core.HRM.Admin.HttpApi/Controllers/HrmAdminController.cs`（10 个端点，`api/v1/admin/hrm`） |
| 建表 | `Core/sql/144_hrm.sql`（`hrm_assignment / hrm_contract / hrm_contract_attachment / hrm_command`） |
| 权限 | `Core/sql/seed/132_hrm_permissions.sql`（`hrm.manage`） |
| 测试 | `Core/tests/Hui.Core.HRM.IntegrationTests` |
| 管理端 | `AdminWeb/src/api/hrm.ts`、`AdminWeb/src/views/hrm/employee/index.vue`、`AdminWeb/src/router/routes.ts`（本地隐藏路由 `hrm/employees`） |

## 已实现业务能力

1. 员工人事档案分页/详情：关键字（工号/姓名/岗位）、部门、在职状态筛选；详情带现任职、任职数与合同数、联系方式。员工主数据只读 `sys_employee`，不新建第二套员工。
2. 任职记录：草稿登记/编辑、生效命令；生效时同员工旧任职自动转 `history` 并按新生效日倒推一天封口；离职员工禁止登记；部门必须同组织且启用。
3. 人事合同草稿：编号同组织唯一、类型白名单、期间校验、附件引用 Storage `file_id` 并保存文件名/大小快照；编辑替换附件。
4. 幂等与并发：`hrm_command(org_id, command_id)` 唯一，同命令同内容重放返回 `replayed=true`，同命令换内容拒绝；全部写命令 `expectedRevision` 条件更新。
5. 隔离：所有查询与写入按 `org_id` 收口，跨组织读写返回"不存在"。

## 验证结果

- `dotnet build Core/modules/HRM/Hui.Core.HRM.Admin.HttpApi`：**通过**（仅既有 NuGet 漏洞警告，无新增警告）。
- `dotnet run Core/tests/Hui.Core.HRM.IntegrationTests`：**PASS HRM SQLite integration: 54 checks**。覆盖跨组织隔离、离职员工、停用部门、附件权限、期间倒挂、合同号唯一、命令重放/冲突、乐观锁、外层事务回滚、附件快照不随文件改名。
- `node --test Standalone/tests/scaffold.test.mjs`：10/10 通过（未破坏基架）。
- `vue-tsc -b`（AdminWeb）：**通过**。

## 交付状态

| 项 | 状态 |
|---|---|
| 源码完成 | 是 |
| 编译通过 | 是 |
| 隔离测试通过（SQLite） | 是 |
| Host 集成 | **未完成** |
| 数据库迁移（PostgreSQL） | **未执行** |
| 真实 HTTP 联调 | **未验证** |
| 客户端验收 | **未验收**（页面已交，无真实后端可点） |

## 集成待办（共享文件，交 Core 集成人）

1. `hosts/Hui.Core.HttpApi.Host/HuiCoreHttpApiHostModule.cs`：加 `using Hui.Core.HRM.Admin;` 与 `[DependsOn]` 中的 `typeof(HrmAdminHttpApiModule)`。
2. `tools/Hui.Core.DbInit/Program.cs` 的 `baseScripts` 白名单当前止于 `137_qms.sql`，**138~144 全部缺失**（`138_service_desk`、`139_document_download`、`140_drawing`、`141_wms_location`、`142_mes_execution`、`143_srm`、`144_hrm`），需一并补齐后再跑增量迁移。
3. `Hui.Core.sln` 未加入 HRM 四个项目（本轮未改 solution）。

## 待确认业务规则（只影响对应命令，不影响已交付读侧与草稿）

1. 人事合同是否允许登记给离职员工：当前不阻断，仅要求员工在本组织。
2. 任职生效是否需要一个员工只能一条现任职之外的例外（兼职/多岗）：当前强制一条。
3. 合同附件上传入口留在页面外，需接 Storage 选择器后回填；是否要求附件必填未定。

## 边界说明

- 12 号文档把 Drawing 归 ERP，本批按 `Standalone/AGENT_PROMPT.md` 与 Drawing/WMS/MES/SRM 同批实践，业务落 `Core/modules/HRM`、`Standalone/HRM` 保留独立部署基架，未复制 ERP/System 主数据。
- 未触碰商务合同（Contract 域）、未接 OA 审批状态、未新增薪资格级与身份证/银行卡等敏感字段。
- 未执行正式迁移、未启停服务、未提交 Git。
