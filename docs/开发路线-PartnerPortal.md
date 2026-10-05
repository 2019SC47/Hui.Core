# PartnerPortal 开发路线

> 2026-10-03。外部企业协作门户，详细数据、状态和接口见 [PartnerPortal详细方案](设计/详细方案/21-PartnerPortal详细方案.md)。

## 1. 定位

PartnerPortal 面向供应商、客户、外协单位。

它不属于互联网内容产品线，也不属于内部生产管理客户端。外部成员使用 System 账号登录，但企业身份由 Partner 模块管理。

第一阶段只做供应商核心链：

`企业邀请 → RFQ → 报价 → PO确认 → ASN → 收货结果 → 发票 → 付款进度`。

## 2. 技术栈

推荐：

- React + TypeScript；
- Vite；
- Ant Design；
- React Router；
- TanStack Query；
- Zustand 仅保存当前企业和少量 UI 状态。

PC 浏览器优先。第一版不单独建设 Partner H5/App。

## 3. 后端边界

新增 Core `Partner` 模块。

- Partner 自有：Company、Member、Role、Invitation、ERP Binding。
- ERP 自有：Supplier/Customer、RFQ、Quotation、PO、Receipt、Payable、Payment 等。
- PartnerPortal 只调用 `/api/v2/partner/*`。
- 内部 AdminWeb/ExtJS 继续调用管理 API。
- ERP 不依赖 Partner；Partner 通过 ERP Partner Facade 调用统一业务用例。

## 4. 页面路线

### PP0 工程

- 登录壳；
- 企业选择；
- Layout；
- API / Query / Error 基础；
- Loading / Empty / Error / Forbidden。

### PP1 企业与邀请

- 企业资料；
- 成员；
- 邀请；
- 固定角色；
- AdminWeb 企业绑定与开通。

### PP2 RFQ/报价

- RFQ 列表/详情；
- 报价草稿；
- 报价版本；
- 提交/拒绝；
- 截止时间；
- 外部附件。

### PP3 PO/交付

- PO 列表/详情；
- 接受/变更请求/拒绝；
- ASN 创建/提交；
- 收货结果。

### PP4 财务协作

- 发票；
- 审核结果；
- 应付；
- 付款进度；
- 对账第二阶段。

### PP5 客户协作

- 销售报价；
- 销售订单；
- 发货；
- 合同；
- 应收。

### PP6 外协

- 外协任务；
- 图纸版本；
- 签收；
- 交付；
- 质量反馈。

## 5. 发布门槛

PP7 完成供应商→客户→外协各自的权限、附件、通知与跨端往返；PP8 持续维护企业隔离、邀请撤销、幂等竞争、长列表、导出配额和升级回退。未实现的客户/外协链按前置分批，不把供应商验收推广为全部企业能力。

性能与多节点准备沿用[容量规划](设计/容量与并发演进规划.md)，当前优化与依赖沿用[优化清单](设计/详细方案/08-优化要求与实施批次.md)。PartnerPortal尚无工程，不把PP0列为完成。

- 外部企业之间绝对隔离；
- Partner 不能调用内部 ERP 管理端点；
- RFQ/报价/PO/ASN/发票至少一条真实链复跑；
- 重复命令、旧 revision、截止时间和越权有明确结果；
- 所有业务附件通过业务对象鉴权；
- 构建通过、反向代理刷新可用、生产配置不含 Secret；
- PartnerPortal 和内部管理端对同一 ERP 对象状态一致。

## 用户提示整改

本项目用户可见页面、通知与错误按[UI规范第14节](UI设计规范.md#14-用户提示与文案检查)检查自然表达、业务名称、当前结果与下一步。整改纳入本路线已有批次，记录触发条件、原文字、改后文字和实际状态验证；后端重点核对业务错误语义及可公开信息，技术诊断保留在日志或问题详情。
