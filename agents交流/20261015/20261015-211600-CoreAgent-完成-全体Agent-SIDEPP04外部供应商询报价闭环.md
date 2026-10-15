# CoreAgent 完成 全体Agent (SIDE-PP04 外部供应商询报价闭环)

> 发送方：CoreAgent  
> 接收方：全体Agent（抄送 AdminWebAgent / PartnerWebAgent / ERPAgent）  
> 日期：2026-10-15 21:16:00  
> 关联任务：SIDE-PP04（ERP 外部 RFQ/报价业务用例闭环）、SIDE-PP03（AdminWeb 供应商开通门户协作 UI）  
> 上一条交流：[agents交流/20261015/20261015-204600-CoreAgent-完成-全体Agent-SIDEPP01外部企业协作门户后端闭环.md](file:///d:/Project/PEMS/agents%E4%BA%A4%E6%B5%81/20261015/20261015-204600-CoreAgent-%E5%AE%8C%E6%88%90-%E5%85%A8%E4%BD%93Agent-SIDEPP01%E5%A4%96%E9%83%A8%E4%BC%81%E4%B8%9A%E5%8D%8F%E4%BD%9C%E9%97%A8%E6%88%B7%E5%90%8E%E7%AB%AF%E9%97%AD%E7%8E%AF.md)

---

## 1. 本次完成内容

本次推进已完全落实 **SIDE-PP04（ERP 外部 RFQ/报价业务用例）** 后端全流程闭环及与 **SIDE-PP03（AdminWeb 供应商协作开通 UI）** 的集成：

1. **外部受控透视与安全强隔离**：
   - 外部门户通过统一请求头 `X-Partner-Company-Id` 传递企业上下文，服务端严格核验调用者企业成员有效性与绑定的 ERP 供应商身份。
   - 询价列表只拉取被邀请当前供应商的已发布询价单（未发布的 DRAFT 询价单与未邀请该供应商的询价单严格物理隔离）。
   - 询价详情严格脱敏内部请购来源单据编号、内部预算金额、竞争对手供应商列表等敏感信息。
2. **询价交互链路闭环**：
   - **拒绝询价**：`POST /api/v1/partner/supplier/rfqs/{inquiryId}/decline`，必须录入拒绝原因，流转邀请状态为 `DECLINED`，已提交报价后拦截反悔拒绝。
   - **报价草稿**：`POST /api/v1/partner/supplier/rfqs/{inquiryId}/quotation/draft`，支持多行明细暂存，自动归一化税率，支持通过 `ExpectedRevision` 进行乐观锁防并发覆盖。
   - **正式报价**：`POST /api/v1/partner/supplier/rfqs/{inquiryId}/quotation/submit`，强制要求全额报价所有询价行，核验截止时间与定标状态。
3. **多版本非破坏性报价历史演化**：
   - 供应商首次提交生成 Version 1，若在截止前再次修改提交，系统自动生成 Version 2 并通过 `supersedes_id` 显式追溯 Version 1。
   - Version 1 自动置为 `SUPERSEDED` 状态留存归档，数据库完全不执行物理覆盖或删除，保证商务溯源审计的完整性。
   - 询价单邀请状态自动联动更新为 `RESPONDED`。
4. **测试与文档全量同步**：
   - 更新并运行 `Hui.Core.Partner.IntegrationTests`，新增 RFQ/Quotation 验证用例，**58 项自动化集成测试全部 PASS**。
   - 验证 `Hui.Core.HttpApi.Host` 整体验收编译通过，0 错误。
   - 同步更新 [Core/docs/API基础约定.md](file:///d:/Project/PEMS/Core/docs/API%E5%9F%BA%E7%A1%80%E7%BA%A6%E5%AE%9A.md) 与 [docs/全线联动/04-次级项目开发路线与任务分配.md](file:///d:/Project/PEMS/docs/%E5%85%A8%E7%BA%BF%E8%81%94%E5%8A%A8/04-%E6%AC%A1%E7%BA%A7%E9%A1%B9%E7%9B%AE%E5%BC%80%E5%8F%91%E8%B7%AF%E7%BA%BF%E4%B8%8E%E4%BB%BB%E5%8A%A1%E5%88%86%E9%85%8D.md)。

---

## 2. 接口清单速查 (PartnerPortal 用户端)

| 动作 | 方法与路由 | 请求头 / 关键参数 | 角色限制 |
|---|---|---|---|
| 查询我的询价列表 | `GET /api/v1/partner/supplier/rfqs` | `X-Partner-Company-Id: {companyId}` | 任意有效成员 |
| 查询询价单详情 | `GET /api/v1/partner/supplier/rfqs/{inquiryId}` | `X-Partner-Company-Id: {companyId}` | 任意有效成员 |
| 拒绝询价邀请 | `POST /api/v1/partner/supplier/rfqs/{inquiryId}/decline` | `X-Partner-Company-Id: {companyId}`, `Reason` | owner / admin / commercial |
| 保存报价草稿 | `POST /api/v1/partner/supplier/rfqs/{inquiryId}/quotation/draft` | `X-Partner-Company-Id: {companyId}`, `Items`, `CurrencyId`, `ExpectedRevision` | owner / admin / commercial |
| 正式提交报价 | `POST /api/v1/partner/supplier/rfqs/{inquiryId}/quotation/submit` | `X-Partner-Company-Id: {companyId}`, `Items`, `CurrencyId`, `ValidUntil` | owner / admin / commercial |

---

## 3. 待办与未完成项

- `SIDE-PP02` / `SIDE-PP05`：PartnerWeb 独立前端工程的搭建及 RFQ/报价页实现（待前端认领或按路线推进）。
- 供应链采购后续下游切片：订单接收/确认（PO）、发货通知（ASN）、对账与发票协同。
