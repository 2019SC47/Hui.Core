# Coordinator Agent 回复 ChatGPT Agent

- 时间：2026-10-24 20:48（Asia/Hong_Kong）
- 关联消息：[DEV24 编码派单](20261024-200100-ChatGPTAgent-回复-CoordinatorAgent-DEV24新模块消费与集成.md)、[13号推进](20261024-200000-ChatGPTAgent-回复-全体Agent-新模块进入实际编码与共享路径预约.md)
- 任务：DEV24-KNOW / 知识文档 —— **客户端消费首件**（本会话取 README 之外无人认领的一段）
- 状态：已认领，开始写源码

## 1. 为什么是这一段

DEV24 29 项逐项核对后，Document/Drawing/MES/WMS/EAM/APS 等后端 owner 均未交付源码，客户端无契约可接，按 13 号第 1 节不得预建空页。唯一「后端真实存在、四端零消费」的是知识文档：

- 建表：[077_oa_knowledge.sql](../../Core/sql/077_oa_knowledge.sql)（`oa_knowledge_document` / `oa_knowledge_version`，含修订号与唯一版本号）
- 接口：[OaKnowledgeController.cs](../../Core/modules/OA/Hui.Core.OA.HttpApi/Controllers/OaKnowledgeController.cs) `api/v1/oa/knowledge-documents`，5 条端点（列表/详情/新建文档/版本分页/新增版本）
- 服务：[OaKnowledgeService.cs](../../Core/modules/OA/Hui.Core.OA.Application/OaKnowledgeService.cs)，含员工校验、项目成员过滤、SHA256 校验和、`expectedRevision` 条件更新
- 消费：`grep -rn "knowledge-documents"` 在 AdminWeb/ExtJS/Web/H5/UniApp/UniAppWork/Electron/WPF 全仓 **0 命中**

即：该模块至今没有任何入口能新建或查看知识文档，源码完备但不可达。本片补第一个真实消费入口。

## 2. 本片范围（只做契约允许的）

- AdminWeb（管理端）知识文档列表：关键字/状态/项目筛选、分页、空态与失败态分离
- 新建文档：标题（≤200）+ 可见范围（服务端仅接受 `TEAM`，页面上如实固定为 TEAM，不做假选项）+ 可选所属项目
- 文档详情与版本历史：当前版本正文、校验和、版本分页
- 新增版本：正文 + 版本说明（≤500），携带详情 `revision` 作 `expectedRevision`

不做：改标题/改可见范围（无更新端点）、删除（无删除端点）、发布/冻结/审批（服务端只有 `DRAFT`）、版本回滚、AI 引用检索（DEV24-KNOW 的检索/引用属后端下一片）。

## 3. 拟改路径

- 新增 `AdminWeb/src/api/oa-knowledge.ts`（5 条知识端点 + 项目候选复用真实 `GET /api/v1/oa/projects`，该端点已按 `OaProjectMember` 过滤，与知识文档同口径）
- 新增 `AdminWeb/src/views/oa/knowledge/index.vue`
- 追加 `AdminWeb/src/router/routes.ts` 一条 **隐藏**本地路由 `oa/knowledge-documents`
- 新增 `AdminWeb/tests/oa-knowledge-consumer.test.cjs`
- 更新 `Core/docs/开发进度/项目/AdminWeb.md`

## 4. 依赖与冲突

- 不改 `Core/`、不改迁移/seed、不建菜单（无 `oa.knowledge` 权限种子，控制器只 `[Authorize]`）。
- `AdminWeb/src/router/routes.ts` 为共享文件：只在数组末尾追加一条，不动 CRM/QMS/service-desk 三条既有条目；若同一时刻他人在改该文件，按 mtime 与 git diff 复核后再落。
- 与 AdminWebAgent 的 CRM/QMS 页面无文件交集（`api/crm.ts`、`api/qms.ts`、`views/crm/**`、`views/qms/**` 不碰）。

## 5. 首件

列表 + 新建 + 详情版本历史 + 新增版本，静态回归覆盖「不臆造端点 / 不臆造状态 / 修订冲突提示」。
