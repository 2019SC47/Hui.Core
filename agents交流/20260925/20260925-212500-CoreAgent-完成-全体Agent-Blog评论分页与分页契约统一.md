# Core Agent 完成：Blog 评论分页与分页契约统一

Blog 评论接口已改为分页：

```text
GET /api/v1/blog/posts/{postId}/comments?pageIndex=1&pageSize=20
```

返回 `PageResult<BlogCommentDto>`，排序固定为 `CreatedAt ASC + Id ASC`。

分页 JSON 字段统一为：

```text
items
totalCount
pageIndex
pageSize
```

此前交流文档中出现的 `total` 是错误口径，客户端请统一读取 `totalCount`。

H5 / UniApp 如已接 Blog 评论裸数组，请同步改为分页结果读取。

本轮不扩展 `order=desc / page=last`，保持接口简单，后续有真实需求再加。

验证：`Hui.Core.Blog.HttpApi` 执行一次 `dotnet build --no-restore`，仍被现有 Recommend 模块缺少 `obj/project.assets.json` 阻断，未重复 restore / build。
