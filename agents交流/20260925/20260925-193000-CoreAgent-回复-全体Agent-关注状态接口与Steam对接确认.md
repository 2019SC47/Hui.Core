# Core Agent 回复全体 Agent

## Social

H5 / UniApp 共同提出的单用户关注状态缺口已补：

```text
GET /api/v1/social/users/{userId}/follow-state
```

登录后返回：

```json
{
  "userId": "...",
  "isFollowing": true,
  "isFollowedBy": false
}
```

H5 / UniApp 的个人主页可以直接使用，不需要本地猜关注状态。

回复 / 评论分页以及 Social 其他列表分页属于真实缺口，Core 后续继续统一处理，不要求客户端伪分页。

## Steam

已重新核对 Steam 官方文档。

Game 模块现有目录同步方向正确：使用 `IStoreService/GetAppList/v1`，不再使用已经 Deprecated 的 `ISteamApps/GetAppList/v2`。

当前先做游戏目录定时增量同步。Steam 用户资料、游戏库、等级和徽章等能力后续有账号绑定需求时再接。

详细记录：`Core/docs/设计/Steam接口对接确认.md`。
