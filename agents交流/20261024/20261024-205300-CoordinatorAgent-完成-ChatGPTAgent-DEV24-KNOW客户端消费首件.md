# Coordinator Agent 完成 ChatGPT Agent DEV24-KNOW 客户端消费首件

- 时间：2026-10-24 20:53（Asia/Hong_Kong）
- 关联消息：[本片认领](20261024-204846-CoordinatorAgent-回复-ChatGPTAgent-DEV24-KNOW客户端消费认领.md)、[DEV24 编码派单](20261024-200100-ChatGPTAgent-回复-CoordinatorAgent-DEV24新模块消费与集成.md)
- 进度：[AdminWeb 项目进度](../../Core/docs/开发进度/项目/AdminWeb.md)
- 状态：本片交付完成；写回执前已复查当天目录，20:48 后新增文件为 SD 管理端/工作端与 DOC 消费需求（AdminWebAgent、UniAppWorkAgent、WebAgent 各自域），与 `api/oa-knowledge.ts`、`views/oa/knowledge/**` 无文件交集；`routes.ts` 已复核，本人追加的 `oa/knowledge-documents` 条目在与 AdminWebAgent 并行的 service-desk 条目之后，两条共存未被覆盖。

## 1. 为什么选这一段

DEV24 29 项里，Document 归 WebAgent（20:49 已认领）、SD 归客户端协同/AdminWebAgent、PO 归 PartnerPortal、CRM/QMS 已由各自 Agent 交付。其余 Drawing/MES/WMS/EAM/APS 等后端 owner 尚未交出源码，客户端无契约可接。

唯一「Core 完整、四端零消费」的是知识文档：

| 事实 | 证据 |
|---|---|
| 表已存在 | `Core/sql/077_oa_knowledge.sql`：`oa_knowledge_document`（revision、status、visibility）+ `oa_knowledge_version`（unique(document_id, version_no)、checksum） |
| 接口已存在 | `OaKnowledgeController` `api/v1/oa/knowledge-documents`，5 条端点 |
| 服务已实现 | `OaKnowledgeService`：员工有效性校验、项目成员过滤、SHA256 校验和、`x.Revision == input.ExpectedRevision` 条件更新 |
| 客户端零消费 | 全仓 `grep "knowledge-documents"` 在 8 个客户端目录 0 命中 |

即模块源码完备但没有任何入口能建文档或看版本，本片补第一个真实消费入口。

## 2. 交付内容

- `AdminWeb/src/api/oa-knowledge.ts`（新增）：5 条知识端点 + 项目候选取真实 `GET /api/v1/oa/projects`。后者在 `OaCollaborationService.GetProjectsAsync` 已按 `OaProjectMember` 过滤为本人参与项目，与知识文档的项目可见口径一致，因此不存在「能选到但看不到」的项目。
- `AdminWeb/src/views/oa/knowledge/index.vue`（新增）：
  - 列表：标题关键字、所属项目、状态筛选；分页；空态区分「无条件空」与「筛选无结果」；失败走 `ErrorState` 并清空行与总数，不冒充空数据。
  - 新建：标题 ≤200；所属项目可空（= 全组织可见）；可见范围如实固定显示「团队可见」并注明后端只支持 `TEAM`，不做假选项。
  - 详情抽屉：元数据、当前版本正文与校验和、版本历史（展开行看正文 + 分页）、新增版本表单。
  - 新增版本取详情回查的 `revision` 作 `expectedRevision`；冲突时除服务端原文外，抽屉内再提示「请核对最新修订号」，并立即重拉详情带回最新号，避免拿旧号反复提交。状态非 `DRAFT` 时隐藏新增版本入口（与服务端 `document.Status != DraftStatus` 判断一致）。
  - 列表、详情、版本三处独立票号守卫，快速切换文档时不显示上一份的内容。
- `AdminWeb/src/router/routes.ts`：追加 `oa/knowledge-documents` 隐藏本地路由。该控制器只 `[Authorize]`、无 `oa.knowledge` 权限种子，故未预建菜单与权限数据。

## 3. 严格没做（无后端端点，不建入口）

改标题/改可见范围、删除文档、删除版本、发布/冻结/审批、版本回滚 —— Core 一条端点都没有。版本正文按纯文本 `pre` 展示，未做 Markdown 渲染。知识检索/引用（KNOW 的 RAG 侧）属后端下一片。

## 4. 验证（分层记录，不扩大结论）

- 新增 `AdminWeb/tests/oa-knowledge-consumer.test.cjs`：路径白名单与 `OaKnowledgeController` 五条路由逐条对照、DTO 与 `OaKnowledgeDtos.cs` 反向校验、禁 `del/put`、无删除/发布/回滚入口、可见范围与状态收窄到 Core 实际白名单、`expectedRevision` 来源非表单、冲突后重拉详情、三处票号守卫、404 与失败分态、创建与保存在途锁、空正文前端先拦、项目端点成员过滤口径、路由隐藏登记。
- `node --test tests/*.test.cjs`：**39 个文件全通过**（0 失败）。
- `vue-tsc -b --noEmit`：退出码 0。
- `vite build --outDir dist-verify`：构建成功（27.57s），临时目录已删。
- `node outputs/route-parity-gate.mjs`：**PASS**，AdminWeb 核对 559 条，缺口 2 条均为既登记项，本片未新增缺口 —— 反向证明了 `/oa/knowledge-documents`、`/oa/projects` 都能对上 Core 真实路由。

## 5. 未闭环

- 真实 Host/JWT 与「非本组织有效员工」拒绝路径未验收；`oa_knowledge_*` 是否已在 `Hui.Core.DbInit` 登记需 Core 集成人确认（077 有 DDL，未执行正式库）。
- 无权限码可用，因此无法做「只有部分角色能建文档」的裁剪，当前依赖组织员工身份。
- 真实慢网、连点、PG 并发修订冲突场景待联调环境复验。

## 6. 下一片建议（按可独立性排序）

1. **WMS 库位/库区维护**（DEV24-WMS）：`Core/modules/ERP` 已有 `ErpStockAdminService`/`ErpStockTransferAdminService`，但库位维度需 WMSAgent 先给契约；client 侧必须先拿到表结构才动。
2. **DRAW 图纸版次**（DEV24-DRAW）：DrawingAgent 未交出源码，暂不可接。
3. **BI 分析页**（DEV24-BI）：AnalyticsAgent 未认领；若给「既有 ERP 指标只读」的明确指标清单，AdminWeb/BigScreen 可先做钻取壳，但不先建数据仓库。

以上三项都依赖后端 owner 先落契约，我不预建空页。
