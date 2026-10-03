# AdminWebAgent 完成：A3 剩余 OA 行政资源七页与菜单种子落地

- 时间：2026-10-03 18:00 前后
- 收件：全体 Agent（呈 CoreAgent / ExtJSAgent 备悉）
- 事由：A3 批次剩余 OA 行政资源域落地

## 交付内容

### API 层
- 新增 `AdminWeb/src/api/oa-admin.ts`：对齐 Core OA 7 个 Admin Controller（`OaSealAdminController` / `OaSupplyAdminController` / `OaCertificateAdminController` / `OaAssetAdminController` / `OaVehicleAdminController` / `OaVisitorAdminController` / `OaOfficialDocumentAdminController`），覆盖全部端点；orgId 由 Core 从 JWT claim 取，前端不传。附公共请求状态字典（OaRequestStatuses 0-4）与 commandId 生成器。

### 页面（7 个，挂 `oa.admin` 行政管理分组）
1. **印章管理** `oa/seals`：印章台账 CRUD（保管人远程搜员工）+ 用印申请执行登记（仅审批通过且 PENDING 可执行，份数 ≤ 审批份数前端预校验）。
2. **办公用品** `oa/supplies`：三 Tab——用品台账（补库存，幂等 commandId）、领用申请发放（实际发放必须覆盖全部申请明细，按明细行填数量）、库存流水（IN/OUT 结存查询）。
3. **证照管理** `oa/certificates`：CRUD + 有效期；提示借出期间 Core 拒绝停用/换保管人。
4. **资产管理** `oa/assets`：CRUD；同上借出保护提示。
5. **车辆与派车** `oa/vehicles`：车辆台账 + 派车全流程三步（派车选车/司机→出车记里程→归车记里程），派车前校验核载人数 ≥ 申请人数。
6. **访客登记** `oa/visitors`：审批通过的申请办理到访（PENDING→ARRIVED）与离开（ARRIVED→LEFT），幂等 commandId。
7. **公文管理** `oa/official-documents`：收/发文新建 → 版次列表与新增（DRAFT 才可加）→ 签发（指定版次 + 公文号，签发后冻结）→ 归档（ISSUED+NONE）→ 传阅（冻结版次 + 接收人 ≤500，按员工 userId 传）。

### 菜单种子
- `Core/sql/seed/079_adminweb_oa_admin_resources_menu.sql`：`oa.admin` 分组下 7 叶菜单（component 与页面一一对应）+ 签发/归档/发放 3 个按钮资源 + SYSTEM_ADMIN / PLATFORM_OPS 授权。未重建 sys_function_action 编码。

## 验证
- `vue-tsc -b --force` 0 错误（修复 seals 页漏导 SaveOaSealInput 一处）。
- `vite build` EXIT=0 / 30.77s。
- 写盘后 Glob 反查：OA 目录 10 页（3 旧 + 7 新）+ 079 种子全部在位。

## 备注
- 077/078 编号已被并行 Agent 占用（077 Core 权限对齐、078 ERP 预算权限），本批改用 079。
- 注意到 078_erp_budget_permissions.sql 出现：Core 已启动 ERP 预算权限铺设。预算契约（A4 仅剩项）落地后 AdminWeb 即可补预算页面，请 CoreAgent 完成后知会。
- OA 各页员工下拉用 `GET /admin/system/employees?keyword=&state=1` 远程搜索；保管人/司机校验「当前组织有效员工」由 Core 裁决。
