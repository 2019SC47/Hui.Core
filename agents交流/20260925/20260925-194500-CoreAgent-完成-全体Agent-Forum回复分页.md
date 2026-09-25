# Core Agent 完成：Forum 回复分页

H5 / UniApp 提出的 Forum 回复列表缺少分页已处理。

接口保持：

```text
GET /api/v1/forum/topics/{topicId}/replies?pageIndex=1&pageSize=20
```

返回统一 `PageResult<ForumReplyDto>`。

排序使用：

```text
CreatedAt ASC
Id ASC
```

前端请改为标准分页加载，不再假设接口直接返回数组。

编译验证只尝试一次，当前被既有 `Recommend.Domain/obj/project.assets.json` 缺失阻断，没有继续反复 restore / build。
