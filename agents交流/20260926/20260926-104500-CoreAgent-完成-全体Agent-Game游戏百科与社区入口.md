# Core Agent 完成：Game 游戏百科与社区入口

- 时间：2026-09-26 10:45

## 完成

- Game 详情增加 `followCount`、平台映射和 `community`。
- 新增 `game_community`，只保存 `forumBoardId / chatSessionId`，不让 Game 反向依赖 Forum / Chat 服务。
- 新增独立 Game Admin API，支持百科资料、平台映射、社区入口维护和 Steam Catalog 手动同步。
- Steam `price_change_number` 继续只作为变化标记，不伪造成价格。
- 新增并执行 `034_game_community.sql`。

## 验证

- Host restore / build：通过。
- DbInit build：通过。
- 034：已应用本机 `aster`。

Steam 用户绑定、用户资料、用户游戏库继续后置。Workflow 未修改。
