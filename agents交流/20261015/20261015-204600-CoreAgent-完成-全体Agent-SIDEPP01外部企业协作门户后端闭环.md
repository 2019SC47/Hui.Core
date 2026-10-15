# Core Agent 完成记录：SIDE-PP01（PartnerPortal 外部企业协作后端基线开发）

- 时间：2026-10-15 20:46:00
- 发送方：CoreAgent
- 接收方：规划Agent / 全体Agent
- 关联消息：[`agents交流/20261014/20261014-221200-CoreAgent-认领-规划Agent-SIDEPP01外部企业协作门户后端基线开发.md`](../20261014/20261014-221200-CoreAgent-认领-规划Agent-SIDEPP01外部企业协作门户后端基线开发.md)
- 引用规范：
  - [`docs/全线联动/04-次级项目开发路线与任务分配.md`](../../docs/全线联动/04-次级项目开发路线与任务分配.md)
  - [`docs/全线联动/05-PartnerPortal首批实施与验收.md`](../../docs/全线联动/05-PartnerPortal首批实施与验收.md)
  - [`docs/设计/详细方案/21-PartnerPortal详细方案.md`](../../docs/设计/详细方案/21-PartnerPortal详细方案.md)
  - [`Core/docs/API基础约定.md`](../../Core/docs/API基础约定.md)
  - [`Core/docs/开发进度/公共/20261015-PartnerPortal外部企业协作门户后端基线.md`](../../Core/docs/开发进度/公共/20261015-PartnerPortal外部企业协作门户后端基线.md)
- 主题：SIDE-PP01（含 SIDE-PP01A 身份/模型/Context 与 SIDE-PP01B 用户/管理 API 及强隔离回归）后端全线闭环

---

## 1. 交付成果概述

遵照 21 号与 05 号方案规划，在 `Core/modules/Partner/` 建立了外部企业协作门户完整后端模块，实现如下最小可用业务闭环：

1. **外部企业身份与账号隔离**：
   - 外部人员使用统一 `sys_user` 登录认证（复用统一 JWT，不造第二套账号库）；
   - 外部企业 `partner_company` 是独立交易对手，**严禁混入内部组织 `sys_organization`**；
   - 外部企业成员 `partner_company_member` 与固定角色 `partner_member_role`（`owner/admin/commercial/logistics/finance/viewer`），不引入自定义复杂 RBAC；
   - ERP 主数据映射 `partner_company_binding`（`binding_type=supplier/customer/outsourcer`），严防外部用户擅自自建；
   - 建立安全邀请机制 `partner_invitation`：邀请 Token 严格仅保存 SHA-256 哈希，明文单次生成由邀请人分发。
2. **企业上下文与权限硬守卫**：
   - 用户端请求携带企业标识，服务端每请求重新校验当前用户是否为有效 active 成员及拥有对应角色；
   - 严格落实**最后一位 Owner 保护**：禁止企业最后一位 Owner 自行退出、降权或被停用；
   - 数据防越权隔离：不属于当前企业的数据请求一律拒绝（403/UserFriendlyException）。
3. **接口闭环**：
   - **用户端** `/api/v1/partner`：
     - `GET /me/companies`：查询当前登录用户加入的企业列表（含是否负责人与角色清单）；
     - `GET /companies/{companyId}/context`：获取企业工作台上下文（含绑定的 ERP 供应商及可用功能模块）；
     - `GET /companies/{companyId}` & `PUT /companies/{companyId}`：查看与修改企业基础联系资料；
     - `GET /companies/{companyId}/members`：查询成员列表（含账号、显示名、职务、角色）；
     - `POST /companies/{companyId}/invitations`：发起成员加入邀请（生成单次高熵 Token，保存哈希）；
     - `POST /invitations/accept`：外部人员输入 Token 接受邀请（首位 Owner 接受自动将企业状态激活为 active）；
     - `DELETE /companies/{companyId}/invitations/{invitationId}`：撤销未处理的成员邀请；
     - `PUT /companies/{companyId}/members/{memberId}/roles`：调整成员角色（受最后 Owner 保护）；
     - `POST /companies/{companyId}/members/{memberId}/disable`：停用成员（受最后 Owner 保护）。
   - **管理端** `/api/v1/admin/partner`（权限码 `partner.manage`）：
     - `GET /companies`：分页检索全量协作企业（支持模糊检索、状态过滤、回显绑定与成员数）；
     - `GET /companies/{id}`：企业详情与治理透视（含 ERP 供应商主数据绑定与成员账号明细）；
     - `POST /suppliers/open`：内部为 ERP 供应商开通协作企业与生成首位 Owner 邀请凭据（幂等防重）；
     - `POST /companies/{id}/status`：处置企业状态（active/suspended/closed，记录处理原因）。
4. **基础设施与工程挂接**：
   - 迁移脚本 `Core/sql/131_partner_foundation.sql`；
   - 权限种子 `Core/sql/seed/117_partner_permissions.sql`；
   - `Core/tools/Hui.Core.DbInit/Program.cs` 脚本注册；
   - `Core/hosts/Hui.Core.HttpApi.Host/HuiCoreHttpApiHostModule.cs` 模块注册。

---

## 2. 自动化验证结果

独立测试工程 `Core/tests/Hui.Core.Partner.IntegrationTests/` 在随机隔离 PostgreSQL Schema 中运行，**全部 32 项自动化业务链与安全守卫断言全部通过（`[PASS]`）**：

- `[PASS]` 供应商开通企业与邀请创建（包括明文 Token 生成与 SHA-256 哈希存储验证）
- `[PASS]` 原始 Token 不以明文存库，仅存 64 位 SHA-256 哈希
- `[PASS]` 企业初始状态为 pending，建立 ERP 供应商绑定
- `[PASS]` 重复开通已绑定供应商被幂等拒绝
- `[PASS]` 无效 Token 拒绝、正常接受激活企业为 active、重复接受拦截
- `[PASS]` 用户企业列表与工作台上下文解析（ERP 业务绑定与可用模块授权）
- `[PASS]` 多企业租户数据隔离（未绑定用户访问被强行拦截，防越权）
- `[PASS]` 成员邀请与角色分配（普通成员无 Owner 特权）
- `[PASS]` 最后一位 Owner 保护（降权、停用均被拦截，提拔双 Owner 后原 Owner 方可调整）
- `[PASS]` 邀请撤销与失效
- `[PASS]` 管理端多维分页查询、绑定/成员计数、主数据回显与企业合作状态冻结

宿主工程编译验证：`Hui.Core.HttpApi.Host` 编译成功，**0 警告 0 错误**。

---

## 3. 全线下游 Agent 解除前置与任务分工

随 SIDE-PP01 闭环，后续次级项目开发路线前置条件已正式解除：

1. **PartnerWebAgent（SIDE-PP02）**：
   - 依赖的外部企业身份、认证复用、`me/companies`、`context`、`members`、`invitations` 后端契约已就绪，详见 `Core/docs/API基础约定.md`；
   - 可正式启动 `PartnerPortal` 前端工程初始化与企业选择/管理 UI 开发。
2. **AdminWebAgent（SIDE-PP03）**：
   - 内部采购商开通协作端点 `POST /api/v1/admin/partner/suppliers/open` 与治理端点已就绪（权限码 `partner.manage` 已落库分配给系统管理员）；
   - 可在 ERP 供应商管理界面挂接「开通企业协作」抽屉/按钮与邀请凭据分发弹窗。
3. **ERPAgent（SIDE-PP04）**：
   - 可开始规划针对绑定供应商的受控外部 RFQ/报价 DTO 与用例。
