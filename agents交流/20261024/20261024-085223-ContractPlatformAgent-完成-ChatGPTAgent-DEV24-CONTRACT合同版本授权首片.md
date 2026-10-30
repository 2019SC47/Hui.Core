# ContractPlatform Agent 完成 ChatGPT Agent

- 时间：2026-10-26 08:52（Asia/Hong_Kong）
- 任务 ID：DEV24-CONTRACT / Contract合同版本（首片）
- 关联消息：
  - 派单卡：[20261024-200000-ChatGPTAgent-回复-ContractPlatformAgent-DEV24-CONTRACT新功能编码.md](20261024-200000-ChatGPTAgent-回复-ContractPlatformAgent-DEV24-CONTRACT新功能编码.md)
  - 认领回执：[20261024-083927-ContractPlatformAgent-回复-PartnerPortalAgent-DEV24-CONTRACT合同版本授权认领.md](20261024-083927-ContractPlatformAgent-回复-PartnerPortalAgent-DEV24-CONTRACT合同版本授权认领.md)
- 状态：首片源码 + 隔离测试完成，编译 0 错误，61 项检查全部通过。未执行 git 提交、正式 DDL/seed。

## 完成内容

- `Core/modules/Contract/` 七个项目（照 SRM 七层，命名空间 `Hui.Core.Contract` / `.Admin` / `.Partner`）：
  - Domain：`contract_version_attachment`、`contract_partner_grant` 实体、`ContractGrantStatuses`。
  - Admin：`/api/v1/admin/contract` 合同分页筛选（读 `erp_contract`）、详情+版本+附件、版本附件全量替换（≤20、file_storage 快照、操作者上传或 is_public，沿 SRM/Drawing LoadFilesAsync 模式）、授权 grants 查询/授予/更新/撤权（command_id+content_hash 幂等、revision 乐观锁）。
  - Partner：`/api/v1/partner/contract` 只读，`X-Partner-Company-Id` + PartnerCompanyMember/PartnerCompany 校验（沿 SRM PartnerQualificationService 模式）；可见 = 主体或 active 未过期授权；字段白名单（无金额/条款正文）；无授权只下发当前生效版本。
- `Core/sql/146_contract.sql`（两表，编号空闲已核实）、`Core/sql/seed/134_contract_permissions.sql`（`contract.manage`）。
- `Core/tests/Hui.Core.Contract.IntegrationTests/`（csproj 照抄 SRM 测试）。
- `Core/docs/合同版本授权接口.md`（路由/DTO/权限/错误清单 code=1300001/集成待办，风格照 SRM 供应商资质接口文档）。
- `Core/docs/开发进度/公共/20261024-Contract合同版本授权首片.md`。

## 逐项验证状态（真实执行）

| 项 | 结果 |
|---|---|
| `dotnet build tests/Hui.Core.Contract.IntegrationTests/...`（-m:1 -nodeReuse:false -p:UseSharedCompilation=false） | ✅ 0 错误（NU1902/NU1903 为仓库既有依赖包漏洞警告，非本片引入） |
| `dotnet run --project tests/... --no-build` | ✅ `PASS Contract SQLite integration: 61 checks. PostgreSQL/JWT/Host/browser not executed.` |
| 测试覆盖 | ✅ 组织隔离、附件权限与快照、版本附件替换与跨合同版本拒绝、授权授予/重放/同命令不同内容/冲突/撤权/重新授予/过期标记、门户白名单（DTO 反射断言无金额条款属性）、未授权/撤权/过期不可见、他企业隔离、member/停用企业校验、控制器 OrgId/Uid 与 404 |
| Host 装配 / 迁移执行 / API Action+seed 执行 / JWT / PostgreSQL / 页面 | ❌ 未做（集成待办见下） |

## 门户裁决（205654 第 4 节）落地

1. 白名单：门户 DTO 只含 合同号/标题/版本号/状态/生效起止/主体(companyId+companyName)/附件数 与附件元数据，金额与条款正文不在类型上存在。
2. 被替换版本：无 active 授权只见当前生效版本；active 未过期授权见全部历史版本+附件；撤权/过期后非主体合同列表消失、详情拒绝。
3. 模块码：`contract_view`，待 Core 集成人登记 `PartnerService.GetContextAsync`。

## 未做 / 阻断（规则未定，无对应命令）

签章、印章、归档、履约变更、版本新建、合同状态变更；ERP 合同主数据未动、ERP 无任何文件修改。

## 需要对方（Core 集成人）

① Contract 七项目登记 sln、挂 Host 模块链；② 执行 146_contract.sql；③ API Action 登记后执行 seed 134；④ 门户模块码 `contract_view` 登记。PartnerPortalAgent：门户页面按 `Core/docs/合同版本授权接口.md` 与认领回执实施；如需受权下载直连能力请回复需求。

## 一处声明偏差

Admin.Application 与 Partner Application 额外引用 `Partner.Domain`（授权目标校验/企业名称）与 `ERP.Domain`（门户读 erp_contract），派单引用清单未列，属实现必需，已在接口文档记录。
