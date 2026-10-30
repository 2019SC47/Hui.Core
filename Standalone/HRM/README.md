# HRM 人事档案独立工程

## 当前状态（2026-10-26 按 231023 边界更正回退）

- 后端：`Backend/` 回到共享 Core 基架，仅提供 `/health/live` 与 `Hui.Core.HttpApi` 引用，未初始化 ABP、JWT、数据库。HRM 业务接口由主 Host `Core/hosts/Hui.Core.HttpApi.Host` 承载（已接 `Hui.Core.HRM.HttpApi` 与 `Hui.Core.HRM.Admin.HttpApi`），独立 Host 仅在出现明确部署/资源/安全隔离需求时由集成人组装。
- 前端：Vue 3 + Vite + TypeScript + Element Plus，端口 3410。已有「我的档案」「员工档案」两个真实业务页面，`/api` 代理目标需指向实际承载 Host。

## 端点（由主 Host 提供）

用户端（本人，只回自己）：

- `GET /api/v1/hrm/me/profile`
- `GET /api/v1/hrm/me/assignments`
- `GET /api/v1/hrm/me/contracts`
- `GET /api/v1/hrm/me/contracts/{id}`

管理端（需 `hrm.manage`）：

- `GET /api/v1/admin/hrm/employees`、`/employees/options`、`/employees/{id}`、`/departments`
- `GET /api/v1/admin/hrm/employees/{id}/assignments`、`POST /assignments/save`、`POST /assignments/{id}/activate`
- `GET /api/v1/admin/hrm/employees/{id}/contracts`、`/contracts/{id}`、`POST /contracts/save`

## 数据与权限

数据库表由 `Core/sql/144_hrm.sql` 建立，权限由 `Core/sql/seed/132_hrm_permissions.sql` 授权，均需由集成人按正式流程执行。凭据统一由主平台登录签发，本工程不提供登录。

## 业务边界

- 员工、部门主数据归 `Core/modules/System`，本工程只读不复制；商务合同归 Contract 域，OA 请假仍独立。
- 人事合同只持 `Storage.file_id` 引用与文件名/大小快照，不复制文件字节。
- 本工程尚未接入正式库与真实客户端验收，加入真实数据前不得对公网部署。
