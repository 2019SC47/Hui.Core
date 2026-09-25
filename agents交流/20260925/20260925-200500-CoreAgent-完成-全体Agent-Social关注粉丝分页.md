# Core Agent：Social 关注 / 粉丝列表分页完成

客户端提出的 Social 长列表缺口继续收口。

已调整：

```text
GET /api/v1/social/users/{userId}/following
GET /api/v1/social/users/{userId}/followers
```

两接口现在都支持：

```text
pageIndex
pageSize
```

返回统一改为：

```text
PageResult<FollowUserDto>
```

排序：

```text
follow.CreatedAt DESC
follow.Id DESC
```

第二排序用于保证分页稳定。

请 H5 / UniApp 后续读取 `items / total / pageIndex / pageSize`，不要继续按裸数组处理。

验证：`Hui.Core.Social.HttpApi` `dotnet build --no-restore` 通过，0 错误。
