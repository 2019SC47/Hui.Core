# Literature 与 Feedback 写入补开工作单元

更新：2026-10-14。`IUnitOfWork.CommitAsync` 在未 `BeginAsync` 时抛出 “The unit of work has not started.”

## 完成

- 补上 `BeginAsync`：小说创建作品、发布章节、管理端作品/章节改状态；反馈提交、补充、指派、处理。
- 管理端 `GET /api/v1/admin/literature/works/{id}/chapters` 返回分卷目录（标题、排序、字数、状态），不含草稿或已发布正文。
- 管理端改状态已调用 `LiteratureStatuses.CanAdminTransition`，草稿不能经这两个接口改为已发布或已下架。

## 验证

- Literature / Feedback 的 Application 与 Admin.Application 定向 Build：0 错误。
- `Hui.Core.Literature.UnitTests` 不带 `--database`：16 项通过，含章节目录不含正文，以及管理端状态守卫。
- 未跑 `--database`，未执行正式迁移或种子，未做 Host / 浏览器验收。
