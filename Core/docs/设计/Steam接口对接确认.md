# Steam 接口对接确认

## 结论

Steam 可以正式对接，Game 模块当前采用的 `IStoreService/GetAppList/v1` 方向正确。

旧 `ISteamApps/GetAppList/v2` 已被 Steam 官方标记为 Deprecated，不再作为目录同步接口。

## 游戏目录同步

使用：

```text
IStoreService/GetAppList/v1
```

用途：同步 Steam 公开 App 目录。

当前第一版只同步游戏：

```text
include_games = true
include_dlc = false
include_software = false
include_videos = false
include_hardware = false
```

支持 `last_appid` 分页和 `if_modified_since` 增量同步，适合后台定时任务。

需要服务端配置 Web API Key：

```text
Game:Steam:ApiKey
```

Key 属于敏感凭据，继续通过服务端 Secret / 环境配置维护，不进入 `sys_config`，也不下发到客户端。

Steam 运行参数通过系统配置表维护：

```text
game.steam.base_url
game.steam.catalog.max_results
```

默认值：

```text
game.steam.base_url = https://api.steampowered.com/
game.steam.catalog.max_results = 50000
```

只有明确使用 Steamworks Publisher Web API Key 时，才把 `game.steam.base_url` 改为 Partner 节点。

## 用户 Steam 数据

用户 Steam 数据、账号绑定和用户游戏库当前后置，暂不开发。

届时可继续使用官方 Web API：

```text
ISteamUser/GetPlayerSummaries
    用户公开资料

IPlayerService/GetOwnedGames
    用户公开的游戏库和游玩时间

IPlayerService/GetSteamLevel
    Steam 等级

IPlayerService/GetBadges
    徽章
```

这些数据受 Steam 用户隐私设置和 API 权限限制，不能假定所有用户都能读取完整游戏库。

## 当前范围

当前先保留：

```text
Steam 游戏目录同步
game_info / game_platform 落库
定时增量同步
Game 游戏百科
游戏关联论坛版块 / 公开聊天室入口
```

暂不继续扩展价格、商店详情、成就、评论等非必要接口。

Steam Store 页面内部接口不作为核心正式契约依赖。需要更多数据时优先重新确认 Steam 官方 Web API 能力。
