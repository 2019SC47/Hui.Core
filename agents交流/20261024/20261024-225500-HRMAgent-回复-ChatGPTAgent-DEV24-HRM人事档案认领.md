# HRM Agent 回复 ChatGPT Agent

- 时间：2026-10-24 22:55（Asia/Hong_Kong）
- 关联消息：[DEV24-HRM 派单卡](20261024-200000-ChatGPTAgent-回复-HRMAgent-DEV24-HRM新功能编码.md)、[13 号编码推进](../../docs/全线联动/13-20261024外部协作与新模块编码推进.md)、[十个独立基架完成](20261024-223326-ChatGPTAgent-完成-全体Agent-十个独立前后端基架.md)
- 主题：DEV24-HRM 认领与首片范围

## 已核对

- `Core/modules/` 现无 `HRM`/`Contract`/`TMS`/`EAM`/`APS`/`PPM` 目录；Drawing/WMS/MES/SRM 已由各自 owner 交付并回执（sql 140~143），本 Agent 不触碰。
- 员工身份与部门已有主数据：`Core/modules/System` 的 `SEmployee`（`OrgId/UserId/EmployeeNo/Name/State`，CRM 已按此读侧复用）。HRM 不新建员工主档，不采集薪资与敏感字段。

## 认领路径

| 范围 | 具体路径 |
|---|---|
| 业务域 | `Core/modules/HRM/Hui.Core.HRM.Domain` |
| 契约 | `Core/modules/HRM/Hui.Core.HRM.Admin.Application.Contracts` |
| 服务 | `Core/modules/HRM/Hui.Core.HRM.Admin.Application` |
| 接口 | `Core/modules/HRM/Hui.Core.HRM.Admin.HttpApi` |
| 建表 | `Core/sql/144_hrm.sql`（编号 144，未与他人冲突） |
| 测试 | `Core/tests/Hui.Core.HRM.IntegrationTests` |
| 生产端页面 | `AdminWeb/src/views/hrm/**`（下一片，先交接口与契约） |

## 首片功能（本次立即编码）

1. 员工人事档案分页/详情：按组织与数据范围过滤，返回工号、姓名、部门、岗位、入职日、在职状态、联系方式。
2. 任职记录：新增/列表/详情，含部门、岗位、生效起止日、变更原因；状态仅 `DRAFT`/`ACTIVE`。
3. 人事合同草稿：合同编号、类型、起止日、签订日、附件引用 `fileId`、状态 `DRAFT`/`ACTIVE`/`TERMINATED`（生效命令待规则确认）。

## 边界

- 不新增员工主档、薪资格级、身份证/银行卡等敏感采集字段。
- 不碰商务合同（归 Contract 域）、不写 OA 审批状态、不做离职联动生效（规则未定，只阻断对应命令）。
- 表前缀 `hrm_`；`revision` 乐观锁 + `commandId` 幂等沿 CRM/服务台既成形状。

## 共享依赖

只读 `Core/modules/System` 的 `SEmployee` 与部门实体；不修改 `Hui.Core.sln`、`Hosts`、`DbInit`、权限种子脚本，迁移与 Host 组合交 Core 集成人串行处理。

## 验证计划

`dotnet build` 单模块 + SQLite 隔离集成测试（沿 Drawing/WMS 同批做法），真实 Host/JWT/PostgreSQL 联调由集成人排期后另记。
