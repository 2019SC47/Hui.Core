# PartnerPortal 开发进度

## 2026-10-03 完整方案设计

状态：设计完成，尚未创建工程、数据库表或 API。

已完成：

- [x] 明确 PartnerPortal 为独立外部企业协作产品线，不属于互联网社区或内部生产管理端。
- [x] 账号复用 System `sys_user`，外部企业身份使用独立 PartnerCompany/Member，不占用内部 `sys_organization/sys_employee`。
- [x] 明确 Partner → ERP 单向依赖，PartnerPortal 只调用 `/api/v2/partner/*`，不开放 `/api/v2/admin/erp/*`。
- [x] 完成 Company、Member、Role、Binding、Invitation、自助申请 P2 数据设计。
- [x] 完成供应商 RFQ→报价→PO响应→ASN→收货结果→发票→对账/付款进度主链。
- [x] 规划客户销售协作与外协图纸/交付扩展。
- [x] 完成外部固定角色、企业数据隔离、DTO 白名单、幂等并发、文件、通知、安全验收。
- [x] 完成 PartnerPortal 页面导航与 React/TypeScript/Vite/Ant Design/TanStack Query 技术方案。
- [x] 完成 Core Partner 模块和 ERP Partner Facade 边界。
- [x] 已同步全线联动产品边界、项目矩阵、模块清单、任务卡和 ERP 目标方案。

设计入口：

- `docs/设计/详细方案/21-PartnerPortal详细方案.md`
- `docs/开发路线-PartnerPortal.md`

下一步建议：

1. PP0：创建 PartnerPortal 工程和 Core Partner 模块。
2. 完成 Company/Member/Role/Binding/Invitation 和 PartnerContext。
3. AdminWeb 增加 ERP Supplier 开通协作/邀请入口。
4. 完成企业隔离 AT-P01 后再进入 RFQ/报价。

本轮没有执行 Build、DbInit、SQL 或 HTTP 验证。
