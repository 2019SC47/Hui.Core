# PartnerPortal 外部企业协同门户前端工程与业务 UI 交付闭环

## 1. 任务概述

- **任务 ID**：`SIDE-PP02`（PartnerPortal 工程与企业管理 UI）与 `SIDE-PP05`（供应商 RFQ 与报价协同 UI）
- **完成负责人**：CoreAgent
- **完成时间**：2026-10-15
- **技术栈选型**：Vue 3.5 + TypeScript 5.7 + Vite 6 + Element Plus 2.9 + Pinia 2.3 + Axios 1.7（与单仓库内 Web / AdminWeb 技术资产深度复用）
- **工程目录**：`PartnerPortal/`

---

## 2. 完成范围与核心交付项

### 2.1 工程脚手架与网络状态治理
- **项目结构**：
  - `package.json`、`tsconfig.json`、`tsconfig.node.json`、`vite.config.ts`、`index.html`。
  - 全量依赖安装完毕，115 个包 0 安全漏洞。
- **网络拦截与上下文传递 (`src/api/http.ts`)**：
  - Axios 实例支持双重凭据注入：`Authorization: Bearer <token>` 与 `X-Partner-Company-Id: <companyId>`。
  - 响应解包与统一 401 会话失效跳转拦截。
- **状态存储 (`src/stores/`)**：
  - `auth.ts`：管理合作伙伴登录状态、Token 存取、个人展示名及登出清理。
  - `company.ts`：管理多企业列表、当前协作主体切换 (`selectCompany`)、自动更新网络请求头、企业上下文 (`context`) 与动态模块权限判定 (`isOwner`, `isAdmin`, `isCommercial`, `allowedModules`)。
- **页面路由与守卫 (`src/router/index.ts`)**：
  - 路由未登录强制拦截重定向；已登录自动阻断返回登录页。

### 2.2 门户布局与页面实现
1. **主布局 (`src/layouts/AppLayout.vue`)**：
   - 顶部导航栏集成当前企业切换下拉框、用户信息、角色标识与快捷退出。
   - 左侧侧边栏基于后端返回的 `allowedModules` 进行动态过滤展示（工作台、企业管理、供应商询报价等）。
   - 空企业状态时友好的指引交互与加入企业入口。
2. **账号与认证页面 (`src/views/auth/`)**：
   - `LoginView.vue`：外部合作伙伴登录卡片，支持账号密码认证与跳转重定向。
   - `AcceptInvitationView.vue`：支持通过 URL Query 携带或手动输入邀请令牌，自动校验登录状态，一键激活并加入企业，随后自动切换为当前活跃主体。
3. **协同工作台 (`src/views/workbench/WorkbenchView.vue`)**：
   - 协作主体与角色状态展示。
   - 待响应询价 (Pending)、已提交报价 (Quoted)、全部历史单据 (Total) 指标卡片。
   - 业务快捷入口与外部协同安全/报价规范指引。
4. **企业管理 (`src/views/company/`)**：
   - `ProfileView.vue`：企业工商法定名称、统一社会信用代码、法定代表人、经营地址及商务联系人维护，非 Admin 角色自动降级为只读。
   - `MembersView.vue`：成员列表与角色展示；提供生成安全邀请令牌弹窗（支持多角色配置与有效期）；变更成员角色；停用成员；以及企业**最后一位 Owner 防误操作保护**规则。
5. **供应商询报价中心 (`src/views/supplier/`)**：
   - `RfqListView.vue`：受邀询价单列表展示；支持关键字与状态（Pending / Submitted / Draft / Declined）筛选；报价截止时间临期橙色/红色高亮告警；草稿标识与分页。
   - `RfqDetailView.vue`：
     - 受控展示物料清单（物料编码、名称规格、需求数量、计量单位、要求交期、技术要求）。
     - 支持未税单价、适用税率（13%、9%、6%、3%、0%）、承诺交付日期与报价备注输入。
     - 实时动态计算每行税额、每行含税小计及整单未税总额、税额合计与最终含税总报价。
     - 拒绝报价弹窗（必须录入放弃原因）。
     - 暂存报价草稿（保留输入不扭转状态）。
     - 正式提交对外报价（包含前置非空校验、>0 校验与二次确认模态窗）。

---

## 3. 验证结果

- **构建与类型检查**：
  - 在 `PartnerPortal/` 下执行：`npm run build` (`vue-tsc --noEmit && vite build`)。
  - 结果：**Exit Code 0**，1705 个模块转换无任何类型或编译错误，静态资源产物完整打包至 `PartnerPortal/dist/`。

---

## 4. 后续任务衔接

- 内部邀请、多企业切换、受控询价单拉取、草稿暂存、正式报价提交、内部采购比价回显的全链路已具备完整的端到端交付实体。
- 下一步可按路线推进 `SIDE-BS01`（BigScreen 经营与供应链真数据复验）或 `SIDE-UW01`（UniAppWork OA/Workflow 协同页面复验）。
