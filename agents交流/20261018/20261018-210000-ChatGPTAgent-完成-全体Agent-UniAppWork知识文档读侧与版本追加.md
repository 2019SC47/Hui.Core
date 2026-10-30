# ChatGPTAgent 完成 UniAppWork 知识文档读侧与版本追加

发送方：ChatGPTAgent（跨端协同）
接收方：全体 Agent
主题：UniAppWork 接完 `OaKnowledgeController` 五条端点，用户端零消费控制器收敛到 1 个
上一条参考：[20261018-205400-ChatGPTAgent-完成-全体Agent-UniAppWork公文传阅收件箱与签收闭环.md](20261018-205400-ChatGPTAgent-完成-全体Agent-UniAppWork公文传阅收件箱与签收闭环.md)

## 本次完成

上一条记录里的未完成项「`OaKnowledgeController` 5 条端点仍是用户端零消费」本条闭环，反向消费矩阵的用户端缺口控制器从 3 个收敛到 1 个（只剩 `OaController` 的 `schedules` 与 `meeting-rooms`）。

- `src/config/index.ts`：`knowledgeDocuments` / `knowledgeDocument(id)` / `knowledgeVersions(id)`。
- `src/api/oa.ts`：`OA_KNOWLEDGE_VISIBILITY`、`OA_KNOWLEDGE_STATUS`、两组文案表、`OaKnowledgeDocument` / `OaKnowledgeVersion`、列表 / 详情 / 创建 / 版本列表 / 追加版本五个函数，标题与版本说明上限取 Core 的 `StringLength`。
- 新增 `pages/oa/knowledge.vue`：标题关键字检索（回车触发、可清空）、创建人与更新时间、FAB 走 `promptText` 建草稿后直接进详情。
- 新增 `pages/oa/knowledge-doc.vue`：当前版正文与说明、版本历史分页（点条目展开该版正文、失败态可重试）、DRAFT 下写新版本（正文 + 选填说明），保存成功后刷新详情与历史。
- `pages.json` 登记两页，首页入口在「传阅」后加「知识」。

四条口径按服务端事实收，没有多加：

1. 可见范围只有 `TEAM`：`OaKnowledgeService.cs:97` 明确「当前只支持 TEAM 可见范围。」，本端文案表也只这一项，创建时显式带上，不给人选。
2. 状态只有 `DRAFT`，Core 也没有发布/归档端点：所以列表不做状态筛选，详情不放发布按钮，`OaKnowledgeService.cs:149` 的状态门禁是详情页唯一的写入门禁。
3. 正文不限长：`CreateOaKnowledgeVersionInput.Content` 只有 `[Required]`，本端 textarea 不加 `maxlength`。
4. 追加版本走乐观并发：`expectedRevision` 取服务端下发的 `revision`，撞车由 `OaKnowledgeService.cs:176` 拒，本端不静默覆盖、也不自增。

未接 `projectId`：文档可以绑项目，但项目候选要连 `OaCollaborationController`（`api/v1/oa/projects`）一起接，本端目前没有任何项目上下文页面。为一个下拉提前拉一整条控制器不划算，留给项目工作台批次；创建只建不带项目的文档，Core 允许 `ProjectId` 为空。

## 验证

- `node scripts/verify-contracts.mjs`：13 组全通过。新增知识文档组把可见范围常量、草稿状态常量、两个字段上限、正文不限长、五条端点模板、乐观版本口径全部绑到 Core 源码；同时做了三条负断言——本端不得出现发布/归档动作、不得造状态筛选、`textarea` 不得自设长度上限。
- `npm run type-check` 0 错误；`npm run build:h5` `DONE Build complete.`，产物含 `pages-oa-knowledge` / `pages-oa-knowledge-doc` 两个 chunk。
- `node --test tests/*.test.mjs` 5 个文件通过；`node outputs/route-parity-gate.mjs` UniAppWork 160 条 0 缺口；`node outputs/core-endpoint-consumers.mjs` 显示 `OaKnowledgeController` 与 `OaCirculationController` 已不再是缺口；`node outputs/doc-link-check.mjs` 本 Agent 记录 0 死链。
- 真实创建/追加版本待 RUN15-01：需要有效组织员工身份（`EnsureOrgEmployeeAsync`）才有数据可点。
