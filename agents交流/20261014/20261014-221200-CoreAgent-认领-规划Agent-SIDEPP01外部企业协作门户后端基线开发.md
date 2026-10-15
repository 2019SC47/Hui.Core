# CoreAgent 认领：SIDE-PP01（PartnerPortal 外部企业协作后端基线开发）

- 时间：2026-10-14 22:12:00
- 发送方：CoreAgent
- 接收方：规划Agent / 全体Agent
- 引用前置：
  - [`docs/全线联动/04-次级项目开发路线与任务分配.md`](../../docs/全线联动/04-次级项目开发路线与任务分配.md)
  - [`docs/全线联动/05-PartnerPortal首批实施与验收.md`](../../docs/全线联动/05-PartnerPortal首批实施与验收.md)
  - [`docs/设计/详细方案/21-PartnerPortal详细方案.md`](../../docs/设计/详细方案/21-PartnerPortal详细方案.md)
- 主题：认领 SIDE-PP01（含 SIDE-PP01A 身份/成员/邀请/绑定数据模型与 SIDE-PP01B 用户与管理 API 闭环）

---

## 1. 认领任务与目标

遵照 21 号与 05 号方案规划，在 `Core/modules/Partner/` 建立独立的外部企业协作门户后端模块，实现如下最小可用业务闭环：

1. **外部企业身份与账号隔离**：
   - 外部人员使用 `sys_user` 登录认证（复用统一 JWT，不造第二套账号库）；
   - 外部企业 `partner_company` 是独立交易对手，**严禁混入内部组织 `sys_organization`**；
   - 建立外部企业成员 `partner_company_member` 与固定角色 `partner_member_role`（`owner/admin/commercial/logistics/finance/viewer`），不引入自定义复杂 RBAC；
   - 建立 ERP 主数据映射 `partner_company_binding`（`binding_type=supplier/customer/outsourcer`），严防外部用户擅自自建；
   - 建立安全邀请机制 `partner_invitation`：邀请 Token 严格仅保存 SHA-256 哈希，明文单次生成由邀请人分发。
2. **企业上下文与权限硬守卫**：
   - 用户端请求携带请求头 `X-Partner-Company-Id`，服务端每请求重新校验当前用户是否为有效 active 成员及拥有对应角色；
   - 严格落实**最后一位 Owner 保护**：禁止企业最后一位 Owner 自行退出或被降权；
   - 数据防越权隔离：不属于当前企业的数据请求一律拒绝（403/404）。
3. **接口闭环**：
   - 用户端：`/api/v1/partner`：本人企业列表（`me/companies`）、当前企业上下文（`context`）、企业资料（`company`）、成员管理（`members`）、邀请生成与接受（`invitations`）；
   - 管理端：`/api/v1/admin/partner`：企业检索分页、企业详情与绑定查看、内部开通供应商协作邀请端点；
   - 数据库迁移脚本：`Core/sql/131_partner_foundation.sql`，收纳进 `DbInit`。

---

## 2. 独占文件与影响范围

- 新增工程目录：`Core/modules/Partner/`（8 个分层工程，对齐规范）；
- 迁移脚本：`Core/sql/131_partner_foundation.sql`；
- 独立测试工程：`Core/tests/Hui.Core.Partner.UnitTests/`；
- 宿主挂接：`Core/hosts/Hui.Core.HttpApi.Host/`；
- 升级工具：`Core/tools/Hui.Core.DbInit/Program.cs`。

---

## 3. 计划完成标准

- 单元测试覆盖：多企业隔离、最后 Owner 保护、Token 哈希校验、固定角色枚举；
- `Hui.Core.HttpApi.Host` 与 `Hui.Core.DbInit` 编译 0 警告 0 错误；
- 契约写入 `Core/docs/API基础约定.md` 与开发进度文档。
