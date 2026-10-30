# PartnerPortal 首批实施与验收

> 2026-10-15 执行补充：SIDE-PP01/03/04 已有交付，SIDE-PP02/05 已由 CoreAgent 在 22:16 报源码/Build 完成，技术栈 Vue 3 + TypeScript + Vite + Element Plus。真实角色/浏览器验收仍需证据。实际 Controller 使用 `/api/v1/partner/*`，v2 仍是目标。以下“未发现工程/模块”和选型待确认属于 10-13 历史起点；当前状态与文件占用见[任务台账](07-20261015各项目进度与任务派发.md)。

> 2026-10-13 实施草案。详细数据模型、固定角色与 API 目标见 [PartnerPortal 详细方案](../设计/详细方案/21-PartnerPortal详细方案.md)；本文件只负责第一轮范围、任务和验收。

## 1. 第一版交付目标

由内部采购从真实 ERP 供应商主档开通外部协作、邀请 Owner，供应商成员使用自己的 System 账号加入并选择企业，看到与该企业绑定的 RFQ，保存、提交自己的报价，内部采购在 ERP 管理端看到报价。

**不把 PP0/PP1 的页面壳、表结构或登录成功当成 Partner 产品已可用。**

## 2. 起点与不可突破的边界

- 当前仓库未发现 `PartnerPortal/` 与 `Core/modules/Partner/`，第一批必须新建，不能描述成已有功能。
- System 继续拥有账号与 Token；PartnerCompany/Member/Binding/Invitation 是外部身份。外部 Company 不是内部 `sys_organization`，也不是 ERP Supplier 主档副本。
- 外部业务仅通过目标 `/api/v2/partner/*`；内部开通通过 `/api/v2/admin/partner/*`，不得调用 `/api/v2/admin/erp/*` 冒充外部接口。目标路由需先与实际已实现 API、认证版本核对，不把设计路由当上线事实。
- ERP 仍拥有 RFQ、供应商报价、PO、收货和财务事实。Partner 不直接读写 ERP 业务表，使用 ERP 领域侧受控协作用例。
- 角色第一版固定 `owner/admin/commercial/logistics/finance/viewer`，不增加企业自定义 RBAC。企业头只表示选择，后端每次核对成员状态、角色和有效 Binding。
- 前端技术栈现有详细设计建议 React + TS + Vite + Ant Design；是否统一 Vue 3 在 PP02 编码前确认，身份、接口及本方案不随选型变化。

## 3. 第一轮任务与文件范围

| 任务 | 范围 | 负责建议 | 交付/完成标准 |
|---|---|---|---|
| SIDE-PP01A | Partner 身份数据与成员/邀请/绑定、服务端 Context | PartnerCoreAgent（独占新模块） | 不属于该公司的账号 403/404；最后 Owner 不可移除；邀请令牌只存哈希；binding 不能由外部用户自建 |
| SIDE-PP01B | Partner 管理/用户 API 与隔离回归 | PartnerCoreAgent；共享契约先与 Core/ERP 沟通 | `me/companies`、context、company、members、invitations；切企业、撤成员、失效邀请和重复接受可复测 |
| SIDE-PP02 | 门户工程和企业管理 UI | PartnerWebAgent（新目录） | 登录后无成员禁止业务；企业选择、成员/邀请/资料与状态；切企业清缓存，旧响应不能串公司 |
| SIDE-PP03 | ERP 供应商开通入口 | AdminWebAgent（相应供应商页面） | 选择明确 Supplier 发邀请/关联，不靠税号自动猜；重复开通防重；提交失败可回查 |
| SIDE-PP04 | RFQ/报价白名单业务用例 | ERPAgent（ERP 侧），PartnerCoreAgent（入口分工） | 当前供应商可见的 RFQ；报价草稿与版本；内部报价保密、截止时校验、旧 Revision 拒绝 |
| SIDE-PP05 | RFQ/报价页面 | PartnerWebAgent（门户业务页） | 列表→详情→草稿→提交→结果刷新；无数据、失败、重复提交有明确反馈 |
| SIDE-PP06 | 首个端到端测试与权限审计 | PartnerCoreAgent + PartnerWebAgent + ERPAgent（各自测试文件） | 双公司不同账号、不同 RFQ、附件、截止、撤权、重复命令；内部管理端能读到真实报价 |

与旧阶段对应：**PP0/PP1 → PP01A/PP01B/PP02/PP03**，**PP2 → PP04/PP05/PP06**。PP3～PP6 不在第一轮编码范围。

## 4. 业务及页面最小闭环

1. **内部开通**：管理员在 ERP Supplier 详情选择“开通外部协作”，系统核实已有 Company/Binding，生成 pending 邀请；邀请是向明确 Supplier 开通，不根据税号自动授权。
2. **邀请接受**：外部用户使用 System 登录，查看邀请对象与有效期后接受；邀请成功与已失效/重复接受分开反馈；成员状态由 Partner 判定。
3. **企业上下文**：仅显示本人有效成员企业；选中 Company 后，所有企业请求带选定 CompanyId，服务端仍通过用户成员、角色、绑定重新授权。
4. **RFQ 查看**：只显示 ERP 已发布且针对本企业绑定 Supplier 发出的 RFQ；详情和附件使用白名单 DTO，不包含预算、内部备注、其他供应商、审批轨迹。
5. **报价保存**：有效且未截止的 RFQ 可保存草稿；附件由业务服务确定关联；关闭/刷新后草稿可恢复。
6. **报价提交**：提交时核对 Supplier、角色、RFQ 状态/截止、期望版本及幂等标识；已提交报价保留历史，不能直接覆盖。
7. **内部回看**：采购从原 ERP 询价/报价管理入口看到该报价，报价来源标记外部协作；内部评审仍由 ERP 完成。

## 5. API 与数据前置核对

- 先核对正式 System 登录/刷新端点是现有版本还是目标 v2；门户仅复用已确认的授权机制，不提前批量替换路径。
- 检查 ERP 当前询价、报价、供应商关联的正式状态、截止规则与已存在的报价字段；差额只在必要时由 ERP 负责人提方案，不能凭本设计直接加表或改业务流转。
- `partner_company`、`partner_company_member`、`partner_member_role`、`partner_company_binding`、`partner_invitation` 以详细方案为目标集合；具体字段、索引、唯一性及增量脚本在实施前再核对仓库规范。不得执行正式库迁移。
- 数据与鉴权按 `sys_user` + PartnerMember + 有效 Binding + ERP Supplier/RFQ 事实组合校验，不接受外部客户端提供 SupplierId/OrgId 扩大范围。
- 任何需要跨 ERP 和 Partner 模块的事务先确认既有 `IUnitOfWork` 行为与业务源所有者；避免在前端串多请求冒充原子操作。

## 6. 回归场景（最少）

| 场景 | 通过条件 |
|---|---|
| 无企业成员的 System 账号 | 可登录但不能读取 Partner 业务 |
| A/B 两公司拥有不同 Supplier Binding | A 即使篡改 header、RFQ ID、报价 ID 也不可读取 B 的业务与附件 |
| 一个账号加入 A/B 两公司 | 选 A 后切 B，A 的列表、缓存和迟到响应不会污染 B |
| 邀请重复/过期/撤销 | 不重复生成成员，不接受失效 Token，不泄露 Token 原文 |
| 企业最后一个 Owner 退出或降权 | 服务端拒绝，无错误权限扩散 |
| RFQ 截止后仍提交报价 | 服务端拒绝，不仅禁用按钮 |
| 同一提交命令重复/旧版本竞争 | 只有一个有效提交，冲突语义明确，草稿与历史可追溯 |
| 外部提交报价后内部回看 | ERP 能看到同一报价与版本，其他供应商无法看到内容 |
| 断网/登出/撤权/刷新 | 保留可恢复草稿；不显示假成功，不保留已失效企业数据 |

## 7. 第一批明确不做

PO 响应、ASN、发票、付款、客户协作、外协、图纸签收、企业自助审核注册、企业可配置 RBAC、合同电子签章、Partner 独立 H5，以及把后台 ERP 列表完整复制出来。

后续按原规划推进：PP3（PO/ASN）、PP4（发票/财务）、PP5（客户）、PP6（外协）。涉及 ERP 应付生成点和业务金额规则时必须由业务负责人单独确认。

## 8. 启动条件与交接

第一步由 PartnerCoreAgent 核对 System/ERP 现有契约并回报缺口；PartnerWebAgent 只在技术选型及身份接口确定后新建工程；AdminWebAgent 与 ERPAgent 分别认领所属文件，避免同一仓库共享文件冲突。

交付时逐项记录：文件、接口、权限、数据迁移需求、构建、隔离测试、真实浏览器与数据库联调、失败恢复及未完成项。本文是实施计划，**尚未发生认领、建表、代码交付或外部调用**。
