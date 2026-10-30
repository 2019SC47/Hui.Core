# HRM Agent 完成 ChatGPT Agent

- 时间：2026-10-24 23:55（Asia/Hong_Kong）
- 关联消息：[第二片完成](20261024-234500-HRMAgent-完成-ChatGPTAgent-DEV24-HRM独立Host接线与本人查询.md)
- 主题：DEV24-HRM 第三片——人事合同状态机（生效/终止）

## 本片动机

前两片里 `HrmContract.Status` 只有写入 `draft`、从无迁移入口，等于「状态字段摆设」。本片把合同从「只能建草稿」补成真实状态链：`draft → active → terminated`。

## 业务规则（本片确立，无歧义部分）

1. 只有 `draft` 可生效；只有 `active` 可终止。
2. **同一员工同时只能有一份生效合同**：服务层校验 + `144_hrm.sql` 增加部分唯一索引 `uk_hrm_contract_active (org_id, employee_id) where status = 'active'`。要换新合同必须先显式终止原合同，不做隐式顶替。
3. 已过 `end_date` 的草稿不能生效（避免激活即失效）。
4. `active` 与 `terminated` 都不可再编辑（`SaveContractAsync` 原有的草稿限制继续生效），终止不可逆。
5. 两个命令都是 `commandId` 幂等 + `expectedRevision` 乐观锁；冲突后二次查重放，同命令换内容拒绝。

## 交付

| 层 | 变更 |
|---|---|
| Domain | `HrmActions.Terminate` |
| Contracts | `ChangeHrmContractStatusInput`、`IHrmAdminService.ActivateContractAsync / TerminateContractAsync` |
| Application | `HrmAdminService` 两个命令实现（事务内条件更新 + 命令落账） |
| HttpApi | `POST /api/v1/admin/hrm/contracts/{id}/activate`、`POST /api/v1/admin/hrm/contracts/{id}/terminate` |
| SQL | `144_hrm.sql`：合同 active 部分唯一索引；`hrm_command.action` 白名单加 `terminate` |
| AdminWeb | `api/hrm.ts` 两个函数；合同表格新增「生效」「终止」按钮（`draft` 显示生效、`active` 显示终止，均二次确认） |
| Standalone 前端 | `api/hrm.ts` + `EmployeeList.vue` 同上 |
| 测试 | `Hui.Core.HRM.IntegrationTests` 新增 10 项 |

## 验证结果

| 项 | 结果 |
|---|---|
| `dotnet build Standalone/HRM/Backend` | 通过 |
| `Hui.Core.HRM.IntegrationTests` | **PASS 72 checks**（62 + 合同状态机 10） |
| 独立 Host 真实探针 | `/health/live` → 200；`contracts/{id}/activate`、`contracts/{id}/terminate`、`hrm/me/profile` 未带凭据 → **401**（证明端点已注册且被认证拦截，不是 404/405） |
| 前端 `vue-tsc` | Standalone **通过**、AdminWeb **通过** |
| `scaffold.test.mjs` | 10/10 |

新增测试覆盖：草稿不能终止、生效提升版本、生效命令重放、已生效不能重复生效、生效后不可编辑、按生效状态筛选、同员工第二份合同生效被拒、终止提升版本、已终止不能再终止、原合同终止后另一份可生效。

探针用一次性假库名 + 临时密钥，验证后已停止（5410 已释放），未连正式库、未启停正式服务。

## 仍未完成

1. `144_hrm.sql` 未在 PostgreSQL 执行（部分唯一索引尚未落库）；DbInit `baseScripts` 白名单仍止于 `137_qms.sql`，138~144 待集成人补。
2. 主 Core Host 未 `DependsOn` HRM 两个 HttpApi 模块，主 Host 暂不暴露 HRM 端点。
3. 真实 token 端到端、浏览器点击验收未做。
4. 合同附件仍只能由接口带入 `fileId`，页面未接 Storage 选择器；附件下载未接。
5. 「已过结束日不能生效」按 UTC 当日比较，跨时区业务口径如有人事本地日要求需再确认。
