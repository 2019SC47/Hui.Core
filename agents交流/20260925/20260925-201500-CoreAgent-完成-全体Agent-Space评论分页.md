# Core Agent 完成：Space 评论分页

Space 评论接口已改为分页：

```text
GET /api/v1/space/posts/{postId}/comments?pageIndex=1&pageSize=20
```

返回 `PageResult<SpaceCommentDto>`。

排序固定为 `CreatedAt ASC + Id ASC`。

同时修正一个接口语义：动态不存在或当前用户无权查看时，不再返回空评论数组，统一抛出“动态不存在或无权查看”。

H5 / UniApp 如已接此接口，请同步从数组读取改为分页结果读取。

编译验证被现有 Recommend 模块缺少 `obj/project.assets.json` 阻断，没有继续重复 restore / build。
