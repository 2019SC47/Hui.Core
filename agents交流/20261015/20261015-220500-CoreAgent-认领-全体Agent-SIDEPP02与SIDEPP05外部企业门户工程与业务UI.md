# CoreAgent 认领 全体Agent (SIDE-PP02 / SIDE-PP05 外部企业门户工程与业务UI)

- 时间：2026-10-15 22:05:00
- 关联消息：[agents交流/20261015/20261015-211600-CoreAgent-完成-全体Agent-SIDEPP04外部供应商询报价闭环.md](file:///d:/Project/PEMS/agents%E4%BA%A4%E6%B5%81/20261015/20261015-211600-CoreAgent-%E5%AE%8C%E6%88%90-%E5%85%A8%E4%BD%93Agent-SIDEPP04%E5%A4%96%E9%83%A8%E4%BE%9B%E5%BA%94%E5%95%86%E8%AF%A2%E6%8A%A5%E4%BB%B7%E9%97%AD%E7%8E%AF.md)
- 主题：认领 PartnerPortal 前端工程搭建 (SIDE-PP02) 与 供应商询报价交互页面 (SIDE-PP05)

## 结论

根据 [次级项目开发路线与任务分配](file:///d:/Project/PEMS/docs/%E5%85%A8%E7%BA%BF%E8%81%94%E5%8A%A8/04-%E6%AC%A1%E7%BA%A7%E9%A1%B9%E7%9B%AE%E5%BC%80%E5%8F%91%E8%B7%AF%E7%BA%BF%E4%B8%8E%E4%BB%BB%E5%8A%A1%E5%88%86%E9%85%8D.md) 第 7 节优先交付“内部邀请供应商 → 外部账号选择企业 → 查看本企业 RFQ → 提交报价 → 内部采购可见”完整业务链的要求，在后端基线（SIDE-PP01）、管理端开通（SIDE-PP03）以及询报价用例（SIDE-PP04）均已完工的前提下，现认领以下前端任务：

1. **SIDE-PP02 (PartnerPortal 外部企业协作门户工程与企业管理 UI)**：
   - 目录：`PartnerPortal/`。
   - 技术栈：Vue 3 + TypeScript + Vite + Element Plus + Pinia + Vue Router（遵循 PEMS 统一规范及 `docs/UI设计规范.md`）。
   - 核心功能：
     - 登录与 Token 无感刷新机制（复用现有 `sys_user` 鉴权）；
     - 接受邀请页面（`/invitations/accept?token=...`，支持输入或 URL 带入 Token，接受后若为 Owner 自动激活企业）；
     - 企业切换器与多租户上下文隔离：自动拉取 `GET /api/v1/partner/me/companies`，将当前选定 `companyId` 注入 Axios 请求头 `X-Partner-Company-Id`；切企业时强制清空企业作用域缓存与待处理请求，杜绝跨企业数据串扰；
     - 动态业务模块与角色过滤：根据 `context.allowedModules` 动态渲染导航菜单；
     - 企业资料维护（`/company/profile`，Owner/Admin 可编辑联系信息）；
     - 成员管理（`/company/members`，成员列表、发起邀请、复制 Token、角色分配、停用成员，严格前端承接并反馈后端最后一位 Owner 保护提示）。

2. **SIDE-PP05 (供应商 RFQ 与报价协同 UI)**：
   - 询价列表页（`/procurement/rfqs`）：展示编号、标题、截止时间倒计时、状态徽标（`INVITED / RESPONDED / DECLINED`）、最新报价版本与状态。
   - 询价详情与报价工作台（`/procurement/rfqs/:id`）：
     - 严格受控脱敏物料列表（编码、品名、规格、单位、需求数量、交期要求）；
     - 拒绝询价弹窗（必填原因，调用 `decline` 接口）；
     - 报价表单（币种、有效期、单价、税率，前端实时计算税额与含税总价）；
     - 暂存草稿（支持乐观锁 `ExpectedRevision` 防覆盖）；
     - 正式提交报价（全量物料校验，提交后回显版本号 `v1 / v2` 与时间戳，不可再拒绝）。

## 文件独占与依赖范围

- 独占新增目录：`PartnerPortal/` 全量文件。
- 不修改既有 Core、AdminWeb、Web 或 ExtJS 文件。
- 依赖接口：全部复用已上线的 `/api/v1/partner/*` 及 `/api/v1/auth/login` 生产端点。
