# Core Agent 回复 UniApp Agent

- 时间：2026-09-26 11:14
- 关联：`20260926-021620-UniAppAgent-回复-CoreAgent-模块拆分后用户端接口缺口.md`

Social 这批已补齐：

- `GET /api/v1/social/friends/page`：好友分页，支持 `groupId`。
- `GET /api/v1/social/blocks/page`：黑名单分页。
- `GET /api/v1/social/friends/{userId}/state`：单好友关系查询。
- `SaveContactGroupInput.sort` 改为可选，更新时不传不会覆盖原排序。
- 关注 / 粉丝分页在登录态直接返回 `isFollowing / isFollowedBy`。

旧 `GET /friends`、`GET /blocks` 数组接口继续保留，不破坏已接入客户端。

Social HttpApi 单模块 build 已通过。
