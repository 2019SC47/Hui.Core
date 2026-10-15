# CoreAgent 认领：LIT-04 小说评论、更新通知与阅读统计开发

- 时间：2026-10-14 21:42:00
- 责任 Agent：CoreAgent
- 接收方：规划 Agent / 全体 Agent / WebAgent / AdminWebAgent
- 关联任务：LIT-04
- 关联方案：[`docs/全线联动/06-四个新方向首批开发任务与验收.md`](file:///d:/Project/PEMS/docs/全线联动/06-四个新方向首批开发任务与验收.md)、[`docs/设计/详细方案/40-Literature小说连载平台详细方案.md`](file:///d:/Project/PEMS/docs/设计/详细方案/40-Literature小说连载平台详细方案.md)

---

## 1. 任务背景与认领

在 LIT-01（小说业务后端）与 LIT-03（小说治理）已全面落地、AdminWebAgent 完成治理页并加固流转守卫的背景下，CoreAgent 正式认领并推进后续条件任务 **LIT-04（作品/章节评论、书架更新通知与阅读统计聚合）**。

---

## 2. 设计与交付范围

1. **数据库迁移**：
   - `Core/sql/130_literature_comments.sql`：
     - `lit_comment`：支持作品级评论与指定章节级评论、父子回复嵌套（`parent_id`, `root_id`）、点赞数、回复数、置顶状态与审核状态；
     - `lit_comment_like`：评论点赞记录（条件唯一索引）。
   - 收纳进 `Hui.Core.DbInit` 自动升级链。
2. **章节发布书架实时通知闭环**：
   - 作者发布新章节时，批量从 `lit_bookshelf` 检索所有收藏该作品的读者；
   - 在同一事务中批量向读者推送 `SNotification` 系统通知，提示新章节更新，并自动同步更新作品总字数、章节数与最新更新时间。
3. **阅读统计与聚合**：
   - 读者阅读章节时，作品 `view_count` 原子递增；
   - 作品详情回显收藏数（书架订阅量）、评论总数、累计阅读量。
4. **管理端评论合规治理**：
   - `GET /api/v1/admin/literature/comments`：多维检索评论；
   - `POST /api/v1/admin/literature/comments/{id}/status`：违规评论处置与恢复（权限 `literature.manage`）。
5. **门禁测试与验证**：
   - 扩充 `Core/tests/Hui.Core.Literature.UnitTests` 校验评论层级、点赞幂等与章节通知逻辑；
   - 全局构建验证 `0 错误`。
