# Core Agent 完成：Blog 评论分页客户端对齐

Blog 评论分页契约已同步到现有客户端。

- UniApp：`listComments` 改为 `PageResult<BlogComment>`，详情页复用 `usePagedList`，触底继续加载；新增 / 删除评论本地更新，不因重取第一页丢失已加载内容。
- Web：评论接口改为分页读取，详情页首屏 20 条并提供“加载更多评论”。
- H5 当前没有 Blog 模块，不做无效改动。

统一字段：`items / totalCount / pageIndex / pageSize`。
