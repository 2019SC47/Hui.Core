# PartnerPortal 外部协作门户详细方案

> 2026-10-03，目标设计。PartnerPortal 面向供应商、客户、外协单位等外部企业用户。它不是互联网社区，也不是内部 AdminWeb / ExtJS / UniAppWork 的外放版。

## 1. 定位与核心决策

PartnerPortal 新增一条独立的“外部企业协作”产品线。

第一阶段以供应商协作为主：

`邀请/加入企业 → RFQ → 报价 → PO确认 → 送货通知 → 收货结果 → 发票 → 对账 → 付款进度`。

后续扩展客户协作与外协任务。

核心决策：

1. 认证继续复用 System `sys_user`、登录、刷新 Token、会话和账号安全能力，不新建 Partner 登录账号库。
2. Partner 企业不是内部组织。不得把供应商、客户、外协单位塞进 `sys_organization / sys_employee`。
3. ERP 继续拥有供应商、客户、RFQ、报价、PO、收货、应付、付款、销售和合同事实。Partner 不复制这些业务主表。
4. Core 新增 `Partner` 模块，只持有外部企业身份、成员、邀请、ERP 主数据绑定和 Partner 访问规则。
5. PartnerPortal 只调用 `/api/v2/partner/*`。禁止直接调用 `/api/v2/admin/erp/*`。
6. AdminWeb / ExtJS 继续使用 ERP 管理接口。Partner API 是外部防腐层，不把内部 DTO 原样透出。
7. 外部动作不是内部审批任务。供应商报价、PO响应、送货、发票提交等走 ERP 业务命令；内部审批仍由 Workflow 管理。
8. 业务文件继续由业务 Service 建 `file_relation`。PartnerPortal 不获得通用 attach 权限。
9. 数据库脚本不增加 CHECK 约束。数量、金额、状态、角色和时间关系由服务端校验并通过索引/唯一约束保证关键一致性。

## 2. 产品边界

### 2.1 PartnerPortal 负责

- 外部企业成员登录后的企业上下文。
- 供应商 RFQ 查看、报价、PO 响应、送货通知、收货结果、发票、对账、付款进度。
- 客户报价、销售订单、交付、合同、应收进度等后续协作。
- 外协任务、图纸版本签收、交付、质量反馈等后续协作。
- 企业成员、邀请、角色。
- Partner 通知与业务深链。
- 外部可见附件的上传、预览、下载入口。

### 2.2 PartnerPortal 不负责

- ERP 内部 PR、预算、成本、利润、内部审批意见、其他供应商报价。
- 内部仓库调整、财务过账、付款执行。
- Workflow 设计、管理员监控、内部员工审批权限。
- 互联网 Blog / Forum / Space / Social / Mall 消费功能。
- 供应商/客户主档重复维护。
- 法律意义的电子签名。合同“确认收到/接受版本”和正式电子签章必须分开设计。

## 3. 总体架构

```text
PartnerPortal
    │
    │ /api/v2/partner/*
    ▼
Core Partner Module
    ├── 企业/成员/邀请/角色
    ├── PartnerContext
    ├── ERP Binding
    ├── 外部 DTO 白名单
    └── 外部业务权限校验
             │
             ▼
      ERP Partner Facade
    ├── RFQ / Quotation
    ├── PO / PO Response
    ├── Delivery Notice
    ├── Receipt Result
    ├── Supplier Invoice
    ├── Reconciliation
    └── Payment Progress
             │
             ▼
          ERP Tables
```

依赖方向固定为：

`Partner → ERP`。

ERP 不反向读取 Partner 表，避免循环依赖。Partner 先解析当前外部企业和 ERP binding，再调用 ERP 内部协作用例。

## 4. 企业身份与账号模型

### 4.1 sys_user 继续作为账号事实

外部成员使用现有账号体系：

- 注册/登录；
- Refresh Token；
- 会话撤销；
- 找回密码；
- MFA 后续按 System 统一规划。

PartnerPortal 使用独立 `client_code=partner`。互联网端、PartnerPortal、生产管理端会话不得共用客户端缓存。

一个 `sys_user` 可以同时是：

- 普通互联网用户；
- 某 Partner 企业成员；
- 内部员工。

但拥有多种身份不自动获得其他产品线菜单。每次请求仍按当前产品和业务上下文鉴权。

### 4.2 Partner 企业不是内部组织

新建 `partner_company` 表表示外部法律/业务主体。

不把 PartnerCompany 当成 `sys_organization`，原因：

- 内部组织用于任职、部门、角色和生产数据范围；
- 外部公司代表交易对手，不是内部管理树；
- 同一个外部企业可能同时与多个内部 org 发生交易；
- 同一企业可以同时具有 supplier / customer / outsourcer 多种关系。

### 4.3 企业上下文

用户登录后：

1. `GET /api/v2/partner/me/companies` 返回本人有效企业成员关系。
2. 用户选择当前企业。
3. PartnerPortal 后续企业作用域请求携带 `X-Partner-Company-Id`。
4. 服务端每次校验该用户仍为有效成员。
5. 服务端从 `partner_company_binding` 解析可见 ERP supplier/customer 关系。

`X-Partner-Company-Id` 只是上下文选择，不是授权事实。

客户端不能提交 `orgId / supplierId / customerId` 来扩大数据范围。

## 5. Partner 自有数据模型

所有表默认 UUID、审计字段和 revision；以下不重复展开公共字段。逻辑约束由应用服务校验，迁移脚本不生成 CHECK。

| 表 | 关键字段 | 规则 |
|---|---|---|
| `partner_company` | name varchar(200), unified_credit_code varchar(64)?, country_code varchar(3)?, contact_name varchar(100)?, phone varchar(50)?, email varchar(200)?, address varchar(500)?, status varchar(20)=pending | U(unified_credit_code)仅非空；status=pending/active/suspended/closed；内部邀请创建的企业接受首位Owner后 active |
| `partner_company_member` | company_id, user_id, display_name varchar(100), title varchar(100)?, mobile varchar(50)?, email varchar(200)?, is_owner bool=false,status varchar(20)=active | U(company_id,user_id)；成员必须绑定真实 sys_user；最后一个 Owner 不允许自行退出/降权 |
| `partner_member_role` | member_id, role_code varchar(40), created_by, created_at | U(member_id,role_code)；第一版角色码固定，不做企业自定义 RBAC |
| `partner_company_binding` | company_id, org_id, binding_type varchar(20), business_id uuid, status varchar(20)=active, created_by, created_at, ended_at? | U(org_id,binding_type,business_id)；binding_type=supplier/customer/outsourcer；business_id 由对应业务模块白名单解析 |
| `partner_invitation` | company_id, invitee_email varchar(200)?, invitee_mobile varchar(50)?, token_hash varchar(64), role_codes jsonb, status varchar(20)=pending, expires_at, invited_by, accepted_by?, accepted_at? | U(token_hash)；原始 token 不入库；pending/accepted/revoked/expired |
| `partner_company_application` P2 | applicant_user_id, company_name, unified_credit_code?, proof_file_id?, status varchar(20)=pending, reviewed_by?, reviewed_at?, review_reason? | 自助企业注册第二阶段开放；批准前没有 ERP 业务可见性 |

`partner_company_binding` 是外部企业与业务主数据的映射，不保存 RFQ/PO 等业务事实。

同一 PartnerCompany 可以存在：

```text
Company A
├── O1 / supplier / erp_supplier S1
├── O2 / supplier / erp_supplier S9
└── O1 / customer / erp_customer C3
```

第一版企业成员默认可访问该企业全部 active binding；如真实客户出现“大集团成员仅能看部分业务单位”的需求，再增加 `partner_member_binding_scope`，不提前建空表。

## 6. 固定外部角色

第一版不做可配置角色设计器，避免把内部 RBAC 复制到 Partner。

| 角色 | 能力 |
|---|---|
| `owner` | 企业资料、成员、邀请、全部协作能力；一个企业至少保留一个 Owner |
| `admin` | 成员和邀请、企业联系方式、全部普通业务能力；不能修改 ERP binding |
| `commercial` | RFQ、报价、PO/销售协作、合同业务查看 |
| `logistics` | PO交付、送货通知、收货/发货结果、物流附件 |
| `finance` | 发票、对账、应付/应收和付款/收款进度 |
| `viewer` | 已授权业务只读 |

成员可同时拥有多个角色。

角色只解决“可以做什么”，企业 binding 决定“可以对哪些 ERP 主体做”。两者都通过才授权。

## 7. 邀请与企业开通

### 7.1 第一版：内部邀请优先

供应商/客户主档已经在 ERP 存在时，由内部管理员发起邀请。

```text
AdminWeb / ExtJS
  选择 ERP Supplier
        ↓
POST /api/v2/admin/partner/invitations
        ↓
已有 Company Binding ?
 ├─ 是 → 邀请新成员加入现有 Company
 └─ 否 → 创建 pending Company + active Binding + Owner Invitation
        ↓
外部用户登录/注册
        ↓
接受邀请
        ↓
Company active
```

内部邀请直接指向确定 ERP 主数据，因此不根据税号自动猜测绑定关系。

### 7.2 第二版：自助注册

自助注册只创建 `partner_company_application`。

批准之前：

- 不能查看 RFQ；
- 不能查看 PO；
- 不能看到内部组织资料；
- 不能因为税号与供应商相同就自动绑定。

内部管理员审核后明确选择 ERP supplier/customer，再生成 binding。

## 8. 供应商完整协作链

这是 PartnerPortal 第一阶段主线。

### 8.1 RFQ 邀请

内部采购人员仍在 ERP 创建 `erp_inquiry` 并选择 `erp_inquiry_supplier`。

发布 RFQ 后：

1. ERP 保持 inquiry 业务事实。
2. Partner 查询时只返回绑定到当前 Company 的 supplier invitations。
3. 外部 DTO 不返回 PR 来源、预算、其他供应商、内部备注和审批信息。
4. 第一次打开只记审计/访问时间，不把“已读”混成业务终态。
5. 供应商可 decline，必须填写原因。

目标状态：

`invited → responded / declined / expired / closed`。

### 8.2 报价

`erp_supplier_quotation` 仍是报价事实。

为支持外部协作，ERP 目标结构补充：

- `version_no int`；
- `source varchar(20)=internal|partner`；
- `submitted_at timestamptz?`；
- `submitted_by uuid?`；
- `supersedes_id uuid?`。

外部流程：

`新建草稿 → 保存 → 提交 → 内部评审`。

规则：

- 只允许对当前企业绑定供应商的有效 RFQ 报价；
- 截止时间后禁止新提交，除非内部显式重新开放；
- 已提交报价不原地覆盖；调整生成下一版本并保留历史；
- 供应商永远看不到其他供应商报价；
- 内部选中/未选中是采购决策，不由 PartnerPortal 修改。

### 8.3 PO 发布与供应商响应

内部 PO 的审批状态与供应商响应状态分离。

ERP 增加 `erp_purchase_order_response`：

| 字段 | 说明 |
|---|---|
| order_id | PO |
| supplier_id | 冻结供应商 |
| response_type | accepted / change_requested / rejected |
| remark | 外部说明 |
| actor_user_id | Partner 用户 |
| command_id | 幂等 |
| responded_at | 响应时间 |

PO 只有内部批准并显式 `issue` 后才出现在 PartnerPortal。

供应商响应：

- `accepted`：确认收到并接受当前 PO 版本；
- `change_requested`：提出交期/数量/商务变更请求，不直接修改 PO；
- `rejected`：拒绝接受，不自动取消内部 PO。

内部人员根据响应决定改单、重新审批或关闭。

PO 改版后原响应不自动适用于新版本，必须重新确认。

### 8.4 送货通知 ASN

新增 ERP 业务表，不放 Partner 表：

`erp_delivery_notice`

- org_id
- notice_no
- supplier_id
- purchase_order_id
- expected_arrival_at
- carrier_name?
- vehicle_no?
- tracking_no?
- contact_name?
- contact_phone?
- remark?
- status draft/submitted/accepted/part_received/received/cancelled
- command/audit/revision

`erp_delivery_notice_item`

- notice_id
- line_no
- order_item_id
- quantity
- package_count?
- remark?

规则：

- 提交通知数量不等于正式收货数量；
- 多个 ASN 累计不能凭客户端越过 PO 可交付量；
- 内部实际 `erp_goods_receipt` 决定 accepted/rejected；
- ASN 可关联一到多个收货记录；
- 已实际收货的部分不能通过取消 ASN 回滚库存事实。

### 8.5 收货结果

PartnerPortal 只读展示该供应商自己的：

- PO 行数量；
- 本次到货；
- accepted/rejected；
- 收货时间；
- 拒收原因/质量摘要（允许外部公开的部分）；
- 对应 ASN。

内部仓位、成本、库存金额和内部质检备注不外放。

### 8.6 发票提交

ERP 增加：

`erp_supplier_invoice`

- org_id
- supplier_id
- invoice_no
- invoice_date
- currency_code
- net_amount
- tax_amount
- gross_amount
- file_id?
- status draft/submitted/accepted/rejected
- submitted_by?
- submitted_at?
- reviewed_by?
- reviewed_at?
- reject_reason?
- revision/audit

`erp_supplier_invoice_item`

- invoice_id
- line_no
- purchase_order_item_id?
- goods_receipt_item_id?
- description
- quantity?
- net_amount
- tax_amount
- gross_amount

第一版不做 OCR 自动入账。外部上传 PDF/图片仅是凭证，金额仍由结构化字段提交。

发票 accepted 不代表已经付款，也不自动等于应付生成点。应付生成规则继续由 ERP 财务方案统一裁决。

### 8.7 对账与付款进度

第一版先提供只读财务视图：

- 已确认应付；
- 应付金额；
- 已付金额；
- 未付金额；
- due date；
- 最近付款日期；
- 外部可见付款参考号。

第二阶段新增正式对账：

`erp_supplier_reconciliation / item`

状态：`draft → issued → confirmed / disputed → closed`。

供应商 `confirmed` 只确认对账内容，不执行付款。

## 9. 客户协作链

客户协作复用 PartnerCompany 与 Binding，不建立第二套门户账号。

第一阶段可读：

- 销售报价；
- 销售订单；
- 发货/物流；
- 合同当前有效版本；
- 应收与收款进度。

第二阶段可写：

- 报价接受/拒绝；
- 销售订单确认/变更请求；
- 合同版本确认收到；
- 收货确认；
- 售后/问题反馈；
- 付款凭证上传。

客户响应业务事实仍归 ERP，例如后续增加 `erp_sales_order_response`，Partner 模块只负责授权和 DTO 过滤。

PartnerPortal 不把 Mall 消费订单与 ERP B2B 销售订单合并。两套交易模型保持独立。

## 10. 外协协作链

外协作为第三阶段扩展，不在供应商 MVP 中提前造完整外协 ERP。

目标场景：

- 外协任务下发；
- 技术文件/图纸版本查看；
- 图纸版本签收；
- 计划交期确认；
- 完工/交付包提交；
- 质量结果；
- 返工/问题反馈。

图纸访问必须绑定已发布 revision 和具体业务范围。禁止根据 `fileId` 直接下载任意 ERP 图纸。

外协正式业务表在 ERP/MES 外协模型确定后再设计；Partner 只预留 `outsourcer` binding_type 和路由空间。

## 11. Partner API

公共认证仍使用 System `/api/v2/auth/*`。

### 11.1 企业与成员

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/v2/partner/me/companies` | 本人有效企业 |
| GET | `/api/v2/partner/context` | 当前企业摘要、角色、bindings、allowedModules |
| GET | `/api/v2/partner/company` | 当前企业资料 |
| PUT | `/api/v2/partner/company` | 可编辑联系方式；法定身份敏感字段后续走审核 |
| GET | `/api/v2/partner/members` | owner/admin |
| POST | `/api/v2/partner/invitations` | 邀请本企业成员 |
| POST | `/api/v2/partner/invitations/{id}/revoke` | 撤销未接受邀请 |
| POST | `/api/v2/partner/invitations/{token}/accept` | 登录后接受 |
| PUT | `/api/v2/partner/members/{id}/roles` | owner/admin；不能移除最后Owner |
| POST | `/api/v2/partner/members/{id}/disable` | owner/admin |

### 11.2 供应商接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/v2/partner/supplier/rfqs` | 当前 Company 所有 supplier binding 可见 RFQ |
| GET | `/api/v2/partner/supplier/rfqs/{id}` | 外部白名单详情 |
| POST | `/api/v2/partner/supplier/rfqs/{id}/decline` | commandId,reason |
| POST | `/api/v2/partner/supplier/quotations` | RFQ 报价草稿 |
| PUT | `/api/v2/partner/supplier/quotations/{id}` | expectedRevision；仅草稿 |
| POST | `/api/v2/partner/supplier/quotations/{id}/submit` | commandId,expectedRevision |
| GET | `/api/v2/partner/supplier/purchase-orders` | 已 issue 给当前供应商的 PO |
| GET | `/api/v2/partner/supplier/purchase-orders/{id}` | 外部 PO 详情 |
| POST | `/api/v2/partner/supplier/purchase-orders/{id}/respond` | accepted/change_requested/rejected |
| GET/POST | `/api/v2/partner/supplier/delivery-notices` | ASN 列表/创建 |
| PUT | `/api/v2/partner/supplier/delivery-notices/{id}` | 草稿编辑 |
| POST | `/api/v2/partner/supplier/delivery-notices/{id}/submit` | 提交 ASN |
| POST | `/api/v2/partner/supplier/delivery-notices/{id}/cancel` | 未实际履行部分取消 |
| GET | `/api/v2/partner/supplier/receipts` | 收货结果 |
| GET/POST | `/api/v2/partner/supplier/invoices` | 发票列表/草稿 |
| PUT | `/api/v2/partner/supplier/invoices/{id}` | 发票草稿编辑 |
| POST | `/api/v2/partner/supplier/invoices/{id}/submit` | 提交审核 |
| GET | `/api/v2/partner/supplier/payables` | 外部可见应付进度 |
| GET | `/api/v2/partner/supplier/payments` | 外部可见付款进度 |
| GET | `/api/v2/partner/supplier/reconciliations` | P2 对账 |
| POST | `/api/v2/partner/supplier/reconciliations/{id}/respond` | P2 confirm/dispute |

所有列表按当前 Company 的 active binding 过滤。即使请求传入其他 ERP UUID，也必须返回无权/不存在，不泄漏对象是否存在。

### 11.3 客户接口

规划：

- `/api/v2/partner/customer/quotations`
- `/api/v2/partner/customer/orders`
- `/api/v2/partner/customer/deliveries`
- `/api/v2/partner/customer/contracts`
- `/api/v2/partner/customer/receivables`
- `/api/v2/partner/customer/receipts`

第一阶段只读，后续逐项增加明确命令，不建设万能 `execute` 接口。

### 11.4 内部管理接口

前缀 `/api/v2/admin/partner`：

- companies；
- company bindings；
- invitations；
- members；
- applications P2；
- access/audit 查询。

ERP Supplier/Customer 页面可增加“开通外部协作”动作，但最终调用 Partner Application Service，不在前端手工插表。

## 12. 外部 DTO 白名单

Partner DTO 不能直接复用 ERP Admin Detail。

典型 RFQ 外部 DTO：

```text
id
rfqNo
title
buyerOrganizationName
quoteDeadlineAt
status
items[
  id
  materialCode
  materialName
  specification
  uom
  quantity
  requiredDate
  remark
]
attachments[]
allowedActions[]
```

明确不返回：

- purchaseRequestId；
- budgetId/amount；
- cost；
- internalRemark；
- otherSupplierIds；
- otherQuotationPrices；
- approvalTrail；
- employee private fields。

PO、收货、付款等 DTO 同样逐字段白名单。

## 13. 权限与数据隔离

每个 Partner 请求必须依次通过：

1. 登录账号有效；
2. `X-Partner-Company-Id` 对应本人 active member；
3. member role 允许动作；
4. 当前 Company 存在 active binding；
5. 业务对象的 supplier/customer 与该 binding 一致；
6. 业务对象处于允许外部访问/操作的状态；
7. 写命令再次检查 revision / commandId / 截止时间 / 数量金额。

UUID 只是定位符，不是权限措施。

禁止：

- 根据客户端 supplierId 切换供应商；
- 根据 taxNo 自动获得业务访问；
- 通过错误信息泄漏其他合作方名称/金额；
- 公司管理员自行建立 ERP binding；
- PartnerPortal 使用内部管理员 Token。

## 14. 幂等、并发与审计

不可逆写命令使用 `commandId + expectedRevision`。

可复用 `sys_command_receipt`，scope 示例：

- `partner.quotation.submit`
- `partner.po.respond`
- `partner.delivery.submit`
- `partner.invoice.submit`
- `partner.reconciliation.respond`

同 commandId 同请求返回原结果；同 commandId 不同请求冲突。

报价截止、PO版本变化、ASN 可交付数量、发票重复号等由 ERP 在同一事务再次验证，Partner 前端校验只用于体验。

外部关键动作写入现有操作日志，并记录：

- actorUserId；
- partnerCompanyId；
- binding；
- targetType/targetId；
- commandId；
- TraceId；
- result。

不在业务表保存密码、Token、完整邀请原文。

## 15. 文件与附件

PartnerPortal 第一版继续复用现有 Storage。

规则：

1. 客户端先上传文件，获得 fileId/contentUrl。
2. 提交报价、ASN、发票等业务命令时携带已上传文件 ID。
3. Partner Service 校验当前用户拥有临时文件，ERP/Partner 业务 Service 创建正式 `file_relation`。
4. 客户端不能提交任意 `bizType/bizId`。
5. 下载时由业务对象重新鉴权，不能仅凭 fileId。
6. PO、合同、图纸等内部生成文件只暴露允许外部访问的发布版本。

Partner 设计不决定未来 FileServer / DocumentService 形态。后续文件架构变化时，Partner 只依赖 Storage 契约，不直接依赖 FTP/S3/PDF 实现。

## 16. 通知

复用 `sys_notification`。

Partner 通知使用 Partner 业务目标：

- `partner.rfq.invited`
- `partner.po.issued`
- `partner.po.changed`
- `partner.delivery.received`
- `partner.invoice.reviewed`
- `partner.reconciliation.issued`
- `partner.payment.posted`

通知路由根据 `bizType + bizId + clientCode=partner` 解析，不保存前端组件路径。

第一版必须有站内通知。邮件只在真实 SMTP/邮件供应方配置后启用，不把“准备发送”显示为“已发送”。

## 17. PartnerPortal 前端方案

### 17.1 技术栈

推荐：

- React + TypeScript；
- Vite；
- Ant Design；
- React Router；
- TanStack Query；
- Zustand 仅保存会话、当前 Company 和少量 UI 状态；
- Axios/fetch 封装统一错误和 Token 刷新。

PartnerPortal 是独立产品，不复用 AdminWeb 页面代码。可以共享接口规范、颜色令牌和基础工程经验，但不能共享内部管理菜单和内部 DTO。

如果后续团队决定统一到 Vue 3，也可以在开工前切换；本设计的 API、页面和状态边界不依赖 React 特性。

### 17.2 布局

PC 浏览器优先，1024px 以上为主要目标；移动浏览器只保证基本查看与确认，不单独建设 Partner H5。

主导航：

```text
工作台
采购协作
  RFQ
  报价
  采购订单
  送货通知
  收货结果
财务协作
  发票
  对账
  付款进度
销售协作 P2
外协协作 P3
消息
企业管理
  企业资料
  成员
  邀请
```

页面使用 B2B 高信息密度，但不复制 ExtJS。列表、详情、时间线、状态提示、附件和主动作清晰分区。

### 17.3 前端目录

```text
PartnerPortal/
└── src/
    ├── app/
    ├── router/
    ├── api/
    ├── components/
    ├── layouts/
    ├── features/
    │   ├── auth/
    │   ├── company/
    │   ├── supplier-rfq/
    │   ├── quotation/
    │   ├── purchase-order/
    │   ├── delivery/
    │   ├── invoice/
    │   ├── reconciliation/
    │   ├── customer/
    │   └── outsource/
    └── shared/
```

服务端数据全部由 Query 管理，不把 RFQ/PO 列表复制进 Zustand。

Query key 必须包含 companyId，切企业时清理企业作用域缓存，旧请求迟到不得覆盖新企业数据。

## 18. Core Partner 模块结构

建议新增：

```text
Core/modules/Partner/
├── Hui.Core.Partner.Domain.Shared
├── Hui.Core.Partner.Domain
├── Hui.Core.Partner.Application.Contracts
├── Hui.Core.Partner.Application
├── Hui.Core.Partner.HttpApi
├── Hui.Core.Partner.Admin.Application.Contracts
├── Hui.Core.Partner.Admin.Application
└── Hui.Core.Partner.Admin.HttpApi
```

如果第一批希望更轻，可以先不拆 Admin Application，沿用模块现有约定后再调整；但 Partner 用户 API 与 Admin API 必须物理路由分开。

Partner 模块依赖：

- System：账号、通知、日志、command receipt；
- Storage：附件；
- ERP：外部协作 facade。

ERP 不依赖 Partner。

## 19. ERP Partner Facade

Partner 不应直接跨模块拼 SqlSugar 查询 ERP 表。

ERP Application 提供内部协作 facade，例如：

```text
IErpPartnerCollaborationService
├── GetSupplierRfqsAsync
├── GetSupplierRfqAsync
├── SavePartnerQuotationAsync
├── SubmitPartnerQuotationAsync
├── GetIssuedPurchaseOrdersAsync
├── RespondPurchaseOrderAsync
├── SaveDeliveryNoticeAsync
├── SubmitDeliveryNoticeAsync
├── GetReceiptResultsAsync
├── SaveSupplierInvoiceAsync
├── SubmitSupplierInvoiceAsync
├── GetSupplierPayablesAsync
└── GetSupplierPaymentsAsync
```

Partner Application 负责把 Company Binding 转换成 supplier/customer IDs，再调用 facade。

这样 ERP 业务规则只有一份，PartnerPortal 也不会拥有 ERP 数据访问逻辑。

## 20. AdminWeb / ExtJS 配套页面

### AdminWeb

新增“外部协作”业务系统或 ERP 下的独立模块：

- Partner 企业；
- 企业与供应商/客户绑定；
- 邀请；
- 企业成员；
- 自助申请审核 P2；
- 外部访问审计；
- 发票/对账协作治理入口。

### ExtJS

不复制完整 Partner 管理中心，只在高频 ERP 页面增加业务动作：

- Supplier 行：开通/查看 Partner 状态；
- RFQ：外部响应状态；
- PO：issue、外部响应；
- 收货：关联 ASN；
- 财务：发票、对账、付款外部可见状态。

Partner 成员与邀请的复杂管理留给 AdminWeb。

## 21. 开发批次

### P0：工程与身份

- 新建 PartnerPortal 工程；
- 新建 Core Partner 模块；
- Company / Member / Role / Binding / Invitation；
- System 登录与 PartnerContext；
- AdminWeb 企业绑定与邀请；
- 独立 client code、通知路由、基础权限。

退出条件：一个 ERP Supplier 可被内部管理员邀请，一个外部用户接受后只能看到自己的 Partner 企业空工作台。

### P1：RFQ 与报价

- RFQ 外部 DTO；
- 报价草稿/版本/提交；
- decline；
- RFQ 通知；
- AdminWeb/ExtJS 查看外部响应。

退出条件：供应商 A/B 同时被邀请，各自只能看到自己的 RFQ 和报价，内部采购可看到两份结果。

### P2：PO 与送货

- PO issue；
- PO response；
- ASN；
- 内部收货关联 ASN；
- 收货结果回传。

退出条件：PO 改版必须重新响应，ASN 与实际收货数量可追溯且不越过 PO。

### P3：发票与付款进度

- Supplier Invoice；
- 发票审核；
- 应付/付款外部视图；
- 对账只读。

退出条件：供应商看到的金额与 ERP 财务事实一致，但不能执行付款或看到内部敏感财务字段。

### P4：正式对账

- reconciliation；
- confirm/dispute；
- 差异说明；
- 关闭。

### P5：客户协作

- 销售报价/订单/交付/合同/应收；
- 外部响应命令逐项开放。

### P6：外协协作

- 外协任务；
- 图纸发布版本；
- 签收；
- 交付；
- 质量反馈。

## 22. 首批验收场景

### AT-P01 企业隔离

1. 内部 O1 Supplier S1 邀请 User A，O1 Supplier S2 邀请 User B。
2. A/B 分别加入不同 Company。
3. A 修改 URL、RFQ ID、PO ID、company header 均不能读取 B 数据。
4. 内部员工账号即使能登录 PartnerPortal，没有 Partner membership 仍无企业上下文。

### AT-P02 RFQ 竞争隔离

1. 同一 RFQ 邀请 S1/S2。
2. A/B 分别报价。
3. A 看不到 B 的价格、附件、备注和是否中选。
4. 截止后新报价失败；内部重新开放后允许新版本。

### AT-P03 PO 响应

1. 内部 PO 未批准时 Partner 不可见。
2. 批准并 issue 后供应商可见。
3. accepted 重放同 commandId 只记录一次。
4. PO 变更产生新 revision 后旧响应不代表新版本已确认。

### AT-P04 ASN 与收货

1. 供应商创建两个 ASN 分批送货。
2. 内部实际收货一部分接受、一部分拒收。
3. PartnerPortal 显示真实收货结果。
4. 取消未履行 ASN 不修改已经形成的 Goods Receipt/Inventory。

### AT-P05 发票与付款

1. 供应商上传发票并提交结构化金额。
2. 内部审核拒绝时返回外部可见原因。
3. accepted 后仍不显示“已付款”。
4. ERP 付款完成后 PartnerPortal 才显示相应已付金额/付款记录。

### AT-P06 多角色

1. commercial 可报价但不能邀请成员。
2. logistics 可提交 ASN 但不能改发票。
3. finance 可提交发票但不能改报价。
4. owner 可以管理成员，但不能自行修改 ERP supplier binding。

## 23. 安全验收

必须覆盖：

- 企业 ID 枚举；
- ERP 业务 ID 枚举；
- 邀请 token 重放/过期；
- 已禁用成员继续使用旧页面；
- company 切换中的迟到响应；
- 上传他人文件后尝试挂到自己发票；
- 供应商尝试读取其他供应商报价；
- 客户 binding 访问 supplier API；
- 外部账号调用 admin/erp API；
- 旧 revision 修改；
- 重复 commandId；
- 截止时间边界；
- 大分页与导出数据范围。

服务端授权是唯一事实，前端隐藏按钮不能算安全措施。

## 24. 明确不做

首版不做：

- Partner 私有聊天系统；
- 可配置 BPM；
- 企业自定义角色设计器；
- 多级经销商体系；
- 供应商评分/准入完整 SRM；
- 招投标平台；
- 自动 OCR 入账；
- 银企直联；
- 税务平台直连；
- 法律电子签名；
- EDI/AS2；
- 单独 Partner App/H5；
- Partner 微服务拆分。

出现真实业务需求后再分别扩展，不把 PartnerPortal 做成第二套 ERP。

## 25. 最终目标

PartnerPortal 的价值不是“让外部用户看到 ERP 页面”，而是形成清晰的企业协作边界：

```text
内部 ERP 事实
     │
     ├── 内部员工：AdminWeb / ExtJS / UniAppWork
     │
     └── 外部企业：Partner API → PartnerPortal
```

外部用户只看到与自己企业关系直接相关的业务事实和可执行命令；所有内部数据、审批、成本、其他合作方信息继续保持隔离。
