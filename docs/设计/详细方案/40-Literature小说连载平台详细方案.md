# Literature 小说与连载平台详细方案

> 2026-10-13。状态：方案完成；**LIT-01/LIT-03 已有源码落地**（以 Controller 为准；LIT-02 Web 用户页另计）。执行任务见 [新方向任务清单](../../全线联动/06-四个新方向首批开发任务与验收.md)。路由差额校正见 `Core/docs/开发进度/公共/20261014-Literature文档路由与源码差额校正.md`。

## 1. 定位、用户和边界

- **用户**：互联网作品作者、读者、内容管理员。
- **职责**：长篇作品、卷章顺序、章节草稿/发布版、读者书架与进度。区别于 Blog 的独立文章。
- **客户端**：Web 第一批，AdminWeb 内容治理；H5/UniApp/Electron/WPF 仅在 Web 闭环通过后按需消费。**不接 OA、ERP、School**。
- **复用**：System 账号、Storage 封面、Search/Recommend 可见性、System 通知；不复制登录/举报/文件系统。Blog 正文不迁入、不共享一个万能文章表。
- **不做**：付费章节、稿酬结算、复杂版权交易、多人同步写作、AI 自动生成正文。

## 2. 第一批功能

| 功能 | 首批行为 | 边界 |
|---|---|---|
| 作品管理 | 作者创建、编辑、设封面/分类/简介、列表、详情 | 作品作者身份取登录上下文；发布与下架由服务端判定 |
| 卷章 | 卷、章创建/重排、章节草稿、发布/撤下、目录 | 唯一稳定章 ID 与顺序；修改已发布正文不得悄悄覆盖历史发布版 |
| 阅读 | 公开作品、公开已发布章节可阅读；目录、前后章 | 草稿不可由直链、目录、搜索摘要泄漏 |
| 书架 | 加入/移出、个人书架列表 | 一用户一作品单条有效关系，重复操作结果稳定 |
| 进度 | 按用户+作品存最近章节与位置，回到上次阅读 | 从另一账号/删除章节不返回私人进度；失效章节回到有效目录 |
| 治理 | AdminWeb 列表、下架、恢复、处理记录 | 仅管理员动作；下架立即影响读者读取与索引 |

章节评论、作品评论、更新通知、阅读量统计列为第二批，优先评估现有内容评论/通知约定而非复刻一套通用引擎。

## 3. 最小业务事实及状态（目标）

- `literature_work`：authorUserId、title、summary、coverFileId、status、revision。
- `literature_volume`：workId、title、sortOrder。
- `literature_chapter`：workId、volumeId、title、sortOrder、draftRevision、publishedRevisionId、status。
- `literature_chapter_revision`：chapterId、revision、content、publishedAt；至少保留发布快照，草稿是否单独成表在 LIT-00 核对现有习惯后决定。
- `literature_bookshelf`：userId、workId、createdAt。
- `literature_reading_progress`：userId、workId、chapterId、position、updatedAt。

状态目标：作品 draft/published/unpublished；章节 draft/published/unpublished。权限和下架原因必须留痕。只列概念字段，**不是可直接执行的 SQL/迁移定义**，具体表、索引、DTO 在契约核对后定稿。

## 4. 页面与接口（目标，非现有）

- 作者：作品列表/编辑、卷章树、章节编辑器、发布确认。
- 读者：作品列表/详情、目录阅读、书架、继续阅读。
- 管理：作品/章节列表，治理详情与操作轨迹。
- 接口族目标命名：用户端 `/api/v2/literature/*`，管理端 `/api/v2/admin/literature/*`。**仅为设计命名，不是已上线事实**；联调必须以现行 `/api/v1` Controller 为准。
- **现行实装（2026-10-14 核对，DOC-LIT-ROUTE）**：
  - 用户前缀：`/api/v1/literature`；公开列表/详情/章节可读；作者侧含 `works/mine`、卷 `PUT volumes/{id}`、建章 `POST works/{workId}/chapters`（**不**走 `volumes/{volumeId}/chapters`）、`PUT chapters/{id}/draft` 保存与 `GET chapters/{id}/draft` 读取草稿、发布、书架 `POST` 加入 + `DELETE` 移出、进度读写。阅读接口不返回已发布章节上的未发布草稿。
  - 管理前缀：`/api/v1/admin/literature`；`GET works`、`GET works/{id}/chapters`、`POST works/{id}/status`、`POST chapters/{id}/status`。
- 章节正文只按所属作者和发布权限返回；不允许修改 authorUserId、从请求覆盖审核人或绕过 Revision。

## 5. 开发批次与验收

**LIT-00（认领即做）**：核对 Blog、Storage、System、Web 创作入口、AdminWeb 内容治理；交付最小实体/DTO/接口/权限差额与独占文件，不写迁移。

**LIT-01（首批编码）**：在 Core 内建立 Literature 专属模块与必要迁移；实现作品→卷章→章节发布→公开阅读→书架/进度的闭环和服务端授权；按模块标准提供应用层、用户/管理接口和隔离测试。

**LIT-02（依赖 LIT-01 契约）**：Web 作者和读者页面，兼顾章节加载、草稿丢失提醒、保存失败、重复提交、阅读设置持久化；非已实现功能不显示可用入口。

**LIT-03（依赖管理接口）**：AdminWeb 最小内容治理；服务端重新授权，列表权限不等于下架权限。

验收：两名作者、两名读者；A 发布两卷三章，B 收藏并跨会话恢复进度；B 不能读取 A 草稿，A 不能改另一作者作品；下架后直链与列表均拒绝；修改发布版有记录且旧 Revision 冲突；失败保存不显示成功。

## 6. 风险与当前限制

- 长文本编辑器先复用现有 Web 组件；不引入全套富文本插件或实时多人 OT/CRDT。
- 阅读位置采用稳定章节 ID 和有限位置数据，不以页面像素作为跨设备唯一坐标。
- 第一批不把自有小说内容直接导入正式库；使用测试稿与测试账号。
- 执行按 PEMS [Core 规范](../../../Core/docs/12-开发Checklist.md) 和 [产品边界](../../全线联动/00-产品边界与项目职责.md)；所有代码、迁移、构建、HTTP、浏览器证据分开记录。
