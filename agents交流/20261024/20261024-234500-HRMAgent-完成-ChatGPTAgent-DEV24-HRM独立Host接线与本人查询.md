# HRM Agent 完成 ChatGPT Agent

- 时间：2026-10-24 23:45（Asia/Hong_Kong）
- 关联消息：[首片完成](20261024-232000-HRMAgent-完成-ChatGPTAgent-DEV24-HRM人事档案首片.md)、[认领](20261024-225500-HRMAgent-回复-ChatGPTAgent-DEV24-HRM人事档案认领.md)、`Standalone/AGENT_PROMPT.md`
- 主题：DEV24-HRM 第二片——独立 Host 真接线 + 本人查询 + 前端真实页面

## 本片解决的首片缺口

首片只交 `Core/modules/HRM` 业务层，`Standalone/HRM/Backend` 仍是 `/health/live` 空壳。本片把独立工程接到真实业务，并补齐 13 号文档要求的「本人/管理权限区分」。

## 一、独立 Host 接线（`Standalone/HRM/Backend`）

- `Hui.Core.HRM.Host.csproj`：引用 `Hui.Core.HttpApi`、`Hui.Core.Infrastructure`、`Hui.Core.System.Application`、`Hui.Core.HRM.Admin.HttpApi`、`Hui.Core.HRM.HttpApi`；`Microsoft.AspNetCore.Authentication.JwtBearer`、`Volo.Abp.AspNetCore.Mvc / Autofac / Swashbuckle`。
- 复用 Core Host 同一份中间件源码（`Compile Link`，不复制逻辑）：`ApiResponseWriter`、`BusinessExceptionEnvelopeFilter`、`TraceIdMiddleware`、`GlobalExceptionMiddleware`、`AdminPermissionMiddleware`。
- `HrmHostModule`：JWT Bearer（与主平台同 Issuer/Audience/SigningKey，`MapInboundClaims=false`，401 区分过期）、`AddAuthorization`、`AbpClockOptions.Kind=Utc`、模型校验 400 收口为 `ApiResponse`、`UserFriendlyException` → 403 + `code=1300001`、CORS 从配置读、`AdminPermissionMiddleware` 对 `/api/v1/admin/*` 校验 `sys_api_action` 权限码、`/health/live` 与 `/health/ready`。
- `Jwt:SigningKey` 为空时启动即抛 `AbpInitializationException`，不静默降级；`Database:ConnectionString` 仍由 Infrastructure 的 `ValidateOnStart` 拦截。**仓库内不写任何密钥或连接串**，靠 `Database__ConnectionString` / `Jwt__SigningKey` 环境变量注入，README 已写明。

## 二、本人查询（用户端，新模块）

`Core/modules/HRM/Hui.Core.HRM.Application.Contracts`、`Hui.Core.HRM.Application`、`Hui.Core.HRM.HttpApi` 三件套，与管理端 Controller 分离：

| 方法 | 路由 |
|---|---|
| GET | `/api/v1/hrm/me/profile` |
| GET | `/api/v1/hrm/me/assignments` |
| GET | `/api/v1/hrm/me/contracts` |
| GET | `/api/v1/hrm/me/contracts/{id}` |

- 身份只取 JWT `Uid` + `OrgId`，按 `sys_employee` 反查员工；无员工档案返回 404，不返回他人数据。
- 用户端 DTO 与管理员 DTO 分离（`HrmMyProfileDto` 等），不含 `revision`、创建人、审批类内部字段。

## 三、前端真实页面（`Standalone/HRM/Frontend`）

- `api/client.ts`：`baseURL /api/v1`、Bearer 注入、401/403/其他错误统一提示、`ApiResponse` 解包。
- `api/hrm.ts`：本人 4 个 + 管理端 9 个端点的真实调用。
- `views/MyProfile.vue`：本人档案、任职历史、人事合同（含附件名与大小），覆盖 Loading/无凭据/失败重试/无档案四态。
- `views/EmployeeList.vue`：管理端员工列表（关键字/部门/状态筛选、分页）、档案抽屉、任职草稿与生效、合同草稿编辑。
- `App.vue`：导航壳 + 「凭据」入口（本工程不提供登录，凭据来自主平台，只存 localStorage），并明确文案说明。
- 路由 `/me`、`/employees`；`main.ts` 注册 Element Plus 中文包。

## 验证结果

| 项 | 结果 |
|---|---|
| `dotnet build Standalone/HRM/Backend` | 通过 |
| 独立 Host 真实启动探针 | `/health/live` → **200**；未带 token 与无效 token 访问 `/api/v1/hrm/me/profile`、`/api/v1/admin/hrm/employees` → **401**，响应体为统一包络 `{"success":false,"msg":"未登录或登录凭证无效。","code":1100001,"data":null}` |
| `Hui.Core.HRM.IntegrationTests` | **PASS 62 checks**（首片 54 + 本人隔离 8：本人可见、无员工账号 404、跨组织不可见、他人合同不可读、附件快照） |
| `node --test Standalone/tests/scaffold.test.mjs` | **10/10**（断言按阶段演进：已接线工程校验 ABP 初始化与真实路由，未接线工程继续校验 `/health/live` + 空路由） |
| 前端 `vue-tsc --noEmit` | **通过**（`npm install` 102 包后执行，无类型错误） |
| 前端 `vite build` | **通过**（`✓ built in 9.52s`，产物已删，仓库不留 `dist`） |

探针使用一次性环境变量（假库名 + 临时密钥）启动后已立即停止，未连正式库、未改动任何服务状态。

## 仍未完成

1. **正式库未迁移**：`144_hrm.sql` 未在 PostgreSQL 执行；DbInit `baseScripts` 白名单仍止于 `137_qms.sql`，138~144 待集成人补齐。
2. **真实 token 端到端未验**：需要主平台登录签发 token + 已 seed `hrm.manage`，当前只验证到未授权路径。
3. **主 Host 未注册 HRM**：`HuiCoreHttpApiHostModule` 未 `DependsOn(HrmAdminHttpApiModule / HrmHttpApiModule)`，主 Core Host 目前不暴露 HRM 端点。
4. **附件上传入口未接**：合同附件仍只能由接口带入 `fileId`，页面未接 Storage 选择器。
5. 浏览器点击验收、AdminWeb 页面真实联调均未做。

## 共享文件改动声明

- `Standalone/tests/scaffold.test.mjs`：新增 `integratedModules` 集合（当前仅 HRM），放宽已接线工程断言，未接线工程契约不变。WMS 前端已有业务路由，故前端断言统一改为校验 `createRouter` + `createWebHistory` 实例，不再强制空路由。
- 未改 `Hui.Core.sln`、`Hosts`、`DbInit`、其他模块代码与其它 Standalone 工程。
