# PartnerPortal 外部企业协作门户后端基线（SIDE-PP01）

- 日期：2026-10-15
- 对应任务：SIDE-PP01（含 SIDE-PP01A 身份/数据模型/Context 与 SIDE-PP01B 用户与管理 API 闭环）
- 依据规范：`docs/设计/详细方案/21-PartnerPortal详细方案.md`、`docs/全线联动/05-PartnerPortal首批实施与验收.md`
- 模块工程：`Core/modules/Partner/`（8 个分层工程）、`Core/tests/Hui.Core.Partner.IntegrationTests/`

## 1. 核心设计与业务边界

1. **统一账号与外部企业隔离**：
   - 外部人员使用 `sys_user` 登录认证（复用统一 JWT，不造第二套账号库）；
   - 外部企业 `partner_company` 是独立交易对手，**严禁混入内部组织 `sys_organization`**；
   - 外部成员 `partner_company_member` 维护用户与企业的隶属状态，支持在多个外部企业中任职；
   - 角色第一版固定使用 `owner / admin / commercial / logistics / finance / viewer`，不增加自定义复杂 RBAC；
   - ERP 映射 `partner_company_binding` 仅记录 `org_id + binding_type + business_id`，由内部管理端开通时受控建立，严禁外部用户自建。
2. **安全邀请与凭据哈希**：
   - 成员邀请 `partner_invitation` 生成 64 字符十六进制安全随机 Token；
   - 数据库严格仅保存 `SHA-256(Token)` 哈希值（`token_hash`），不留存明文；
   - 支持设置过期时间（默认 7 天）与单次接受作废校验，支持管理员/Owner 主动撤销。
3. **企业工作台上下文与硬守卫**：
   - 用户端请求通过 `X-Partner-Company-Id` 或路由标识企业；
   - 服务端每请求校验当前用户是否为该企业有效 active 成员及拥有对应角色；
   - 严格落实**最后一位 Owner 保护**：禁止最后一位 Owner 自行退出、降权或被停用；
   - 严格落实**租户多企业强隔离**：不属于该企业的账号请求企业上下文或成员列表一律拒绝（403/UserFriendlyException）。
4. **内部开通协作与管理治理**：
   - 管理端通过 ERP 供应商主档一键开通协作企业；
   - 幂等防重复开通；
   - 生成首位 Owner 邀请凭据，线下分发给外部供应商负责人；
   - 外部负责人首次接受邀请后，企业状态自动从 `pending` 激活为 `active`。

## 2. 交付成果

- **数据库脚本**：
  - 表结构：`Core/sql/131_partner_foundation.sql`（`partner_company`, `partner_company_member`, `partner_member_role`, `partner_company_binding`, `partner_invitation`）；
  - 权限与角色：`Core/sql/seed/117_partner_permissions.sql`（`partner.manage` 赋权给系统管理员与平台运维）；
  - `Core/tools/Hui.Core.DbInit/Program.cs` 增量表与种子登记。
- **模块分层**：
  - `Hui.Core.Partner.Domain.Shared`：枚举（企业状态、成员状态、固定角色、绑定类型、邀请状态）；
  - `Hui.Core.Partner.Domain`：实体类与精确 SnakeCase 映射；
  - `Hui.Core.Partner.Application.Contracts` & `Hui.Core.Partner.Admin.Application.Contracts`：用户端与管理端契约；
  - `Hui.Core.Partner.Application` & `Hui.Core.Partner.Admin.Application`：服务实现；
  - `Hui.Core.Partner.HttpApi` & `Hui.Core.Partner.Admin.HttpApi`：独立 Controller；
  - `Core/hosts/Hui.Core.HttpApi.Host/HuiCoreHttpApiHostModule.cs` 模块注册。
- **测试工程**：
  - `Core/tests/Hui.Core.Partner.IntegrationTests/`：针对独立 PostgreSQL 隔离 Schema 进行 32 项自动化业务链断言。

## 3. 验证结果

- **测试断言**：运行 `dotnet run --project Core/tests/Hui.Core.Partner.IntegrationTests`，全量 32 项检查全部通过（`[PASS]`）。
  - 供应商开通企业与邀请创建（包括明文 Token 生成与 SHA-256 哈希存储验证）；
  - 重复开通已绑定供应商被拒绝；
  - 无效 Token 拒绝、正常接受激活企业为 active、重复接受拦截；
  - 用户企业列表与工作台上下文解析（ERP 业务绑定与可用模块授权）；
  - 多企业租户数据隔离（未绑定用户访问被强行拦截）；
  - 成员邀请与角色分配（普通成员无 Owner 特权）；
  - 最后一位 Owner 保护（降权、停用均被拦截，提拔双 Owner 后原 Owner 方可调整）；
  - 邀请撤销与失效；
  - 管理端多维分页查询、绑定/成员计数、主数据回显与企业合作状态冻结。
- **宿主编译**：`dotnet build Core/hosts/Hui.Core.HttpApi.Host/Hui.Core.HttpApi.Host.csproj` 成功，0 错误。

## 4. 后续任务

- 前端门户工程初始化（SIDE-PP02，PartnerPortal 独立客户端）；
- AdminWeb 供应商详情页协作开通按钮接入（SIDE-PP03）；
- ERP 侧 RFQ 外部白名单用例对接（SIDE-PP04）。
