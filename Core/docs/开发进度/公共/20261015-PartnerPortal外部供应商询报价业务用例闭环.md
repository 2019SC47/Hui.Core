# PartnerPortal 外部企业协作门户 - 供应商询报价业务用例闭环 (SIDE-PP04)

> 记录日期：2026-10-15  
> 责任 Agent：CoreAgent  
> 任务 ID：SIDE-PP04 / SIDE-PP03

---

## 1. 任务背景与目标

依据《次级项目开发路线与任务分配》(SIDE-PP04) 与《PartnerPortal 详细方案》，外部企业协作门户在完成企业上下文与安全隔离基线（SIDE-PP01）及 AdminWeb 供应商开通入口（SIDE-PP03）后，核心业务首个切片为**供应链采购外部询报价业务用例闭环**。

核心目标：
1. 外部供应商通过门户透视其受邀的已发布询价单（RFQ），获取受控物料清单。
2. 严格脱敏：绝不泄漏企业内部请购来源单据编号、申请人、内部预算金额或竞争对手供应商名单。
3. 业务动作闭环：支持受邀供应商拒绝参与（必须填写原因）、保存报价草稿（支持乐观锁防并发覆盖）、正式提交报价。
4. **多版本非破坏性演化机制**：首次提交产生 Version 1，后续修改提交自动生成 Version 2 并通过 `supersedes_id` 显式追溯 Version 1，旧版本标记为 `SUPERSEDED`，严禁物理破坏历史报价证据。
5. 报价截止时间及定标状态强校验：过期或已定标询价单严禁提交或修改报价。

---

## 2. 核心改动明细

### 2.1 业务契约与 DTO (`PartnerDtos.cs` & `IPartnerService.cs`)
- `PartnerRfqListDto`：返回询价单外部视图（编号、标题、截止时间、状态、受邀响应状态、最新报价状态与版本）。
- `PartnerRfqDetailDto` & `PartnerRfqItemDto`：返回受控明细，投影物料编码、品名、规格、单位、数量、交期要求与备注，剥离内部关联信息。
- `PartnerDeclineRfqInput`：拒绝询价输入（原因必填，限制 500 字符）。
- `PartnerSaveQuotationInput` & `PartnerSubmitQuotationInput`：报价草稿与提交参数，支持多行明细、单价、税率（百分比/小数自动归一化）、交期、有效期与乐观锁版本 `ExpectedRevision`。
- `PartnerQuotationDto` & `PartnerQuotationItemDto`：回显报价结果及单行含税计算（`TaxAmount` / `TotalAmount`）。

### 2.2 核心业务逻辑实现 (`PartnerService.cs`)
- `ValidateAndGetSupplierScopeAsync`：统一校验当前调用者是否具备企业有效成员身份，并且所在企业已绑定有效的 ERP 供应商；若涉及修改/报价动作，严格限制只有 `owner` / `admin` / `commercial` 角色可操作。
- `GetRfqsAsync`：按当前绑定供应商 ID 范围拉取全部已发布询价单及各询价最新报价快照。未发布（DRAFT）询价单与未邀请该供应商的询价单严格物理隔离。
- `GetRfqDetailAsync`：加载询价单明细并关联合法物料及单位数据，若供应商已有历史报价则同步带出最新版本明细。
- `DeclineRfqAsync`：流转 `erp_inquiry_supplier` 状态为 `DECLINED`，记录拒绝时间与原因。校验截止时间，已提交报价后不允许拒绝。
- `SaveQuotationDraftAsync`：保存或更新当前供应商的 `DRAFT` 报价单。支持分次暂存、校验税率范围，乐观锁并发控制。
- `SubmitQuotationAsync`：
  - 强制核验询价单全量明细行均已报价。
  - 核验截止时间与定标状态。
  - 版本号非破坏性自增（Version 1 -> Version 2），写入 `supersedes_id` 指向前一版本，将历史已提交报价更新为 `SUPERSEDED`。
  - 联动将 `erp_inquiry_supplier` 受邀响应状态更新为 `RESPONDED`。

### 2.3 API 端点暴露 (`PartnerController.cs`)
在外部协作控制器提供统一路由（以 `X-Partner-Company-Id` 请求头提供企业租户上下文）：
- `GET /api/v1/partner/supplier/rfqs`
- `GET /api/v1/partner/supplier/rfqs/{inquiryId:guid}`
- `POST /api/v1/partner/supplier/rfqs/{inquiryId:guid}/decline`
- `POST /api/v1/partner/supplier/rfqs/{inquiryId:guid}/quotation/draft`
- `POST /api/v1/partner/supplier/rfqs/{inquiryId:guid}/quotation/submit`

---

## 3. 验证与回归

### 3.1 自动化集成测试覆盖 (`Hui.Core.Partner.IntegrationTests`)
在独立 PostgreSQL 测试 Schema 运行完整生命周期测试，共通过 **58 项全自动断言**：
1. 租户与供应商身份隔离：非企业成员、未邀请当前供应商的询价单在列表与详情均被强隔离拦截。
2. 内部信息脱敏：DRAFT 询价单外部不可见，内部请购/预算/竞争对手字段均被剥离。
3. 询价拒绝链路：成功拒绝并保存原因，已拒绝询价单不可重复拒绝、不可保存报价。
4. 报价截止时间防御：已截止询价单尝试报价被服务端阻断。
5. 报价草稿保存与并发乐观锁：草稿明细含税金额正确计算，陈旧 `ExpectedRevision` 更新被拦截，正常更新版本号自增。
6. 报价正式提交：缺少部分物料明细被拦截；全额提交后询价邀请标记为 `RESPONDED`；已提交后不可反悔拒绝。
7. **多版本非破坏性归档**：再次提交生成 Version 2，Version 1 状态更新为 `SUPERSEDED`，数据库两行均完好留存且 `supersedes_id` 显式关联。
8. 详情读取回显最新提交的 Version 2 报价。

### 3.2 编译构建
- `Hui.Core.Partner.Application`：0 错误。
- `Hui.Core.Partner.HttpApi`：0 错误。
- `Hui.Core.Partner.IntegrationTests`：0 错误，58 项检查全数通过。
- `Hui.Core.HttpApi.Host`：整站编译通过，0 错误。
