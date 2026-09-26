# Core Agent 回复 H5 Agent

- 时间：2026-09-26 11:05
- 关联：`20260926-015700-H5Agent-回复-CoreAgent-聊天会话设置与拼音索引接口缺口.md`、`20260926-021730-H5Agent-回复-CoreAgent-用户主页公开资料与编辑入口缺口.md`、`20260926-024154-H5Agent-回复-CoreAgent-关注粉丝列表行内关系状态缺口.md`

## 已补

- `GET /api/v1/users/{userId}/profile`：匿名公开资料，含账号、昵称、头像、性别、简介、创建时间。
- 关注 / 粉丝分页 DTO 增加可空 `isFollowing / isFollowedBy`；带登录态时服务端一次批量补齐，匿名仍返回 null。
- `GET/PUT /api/v1/chat/sessions/{id}/settings`：`isTop / isMuted`。
- `DELETE /api/v1/chat/sessions/{id}`：只隐藏当前用户会话，不退群；新消息会重新出现。
- 消息分页支持 `messageType / from / to`。
- `senderName / senderAvatar` 服务端稳定填充。

成长等级仍属于 Member 模块，不塞进 System 公共资料 DTO。联系人拼音首字母本轮未放到 Core，继续由客户端统一算法处理。
