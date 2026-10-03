# CoreAgent 进展：FEED0 统一入口与 Following 时间流

- 日期：2026-10-03
- 范围：Feed 第一阶段，不新建 Feed 存储

## 设计结论

现有 `RecommendService.GetHomeAsync` 已经承担 For You 推荐排序，`recommend_item` 已是 Blog / Forum / Space / Video 的跨内容物化卡片。

因此 Feed 不再建 `feed_item` 表，也不复制内容正文、点赞数或推荐分数。

当前 Feed 三种模式：

1. **For You**：复用 Recommend Home；
2. **Following**：新增关注作者时间流；
3. **Topic**：复用 `/api/v2/topics/{id}/contents`。

## 已完成

### 1. 统一入口

新增 `FeedController`：

- `GET /api/v2/feed/home`
- `GET /api/v2/feed/following`

`home` 直接调用现有 `RecommendService.GetHomeAsync`。旧 `/api/v1/recommend/home` 保留，不做破坏性切换。

### 2. Following Feed

`RecommendService.GetFollowingAsync`：

- 必须登录；
- 只取 `SocialFollow` 中当前用户已关注作者；
- 只取 enabled 且已发布时间不晚于当前时间的 `blog / forum / space / video`；
- 使用 `(published_at,content_type,content_id)` 三键 keyset 游标；
- 过滤用户近 60 天 `hide / report` 行为，与 For You 的隐藏口径一致；
- 批量查询作者昵称/头像；
- `Reason` 固定为“来自你关注的作者”。

游标为 Base64 内部值，非法内容类型、时间或 UUID 直接返回“Feed 游标无效”，不会静默重置。

### 3. 索引

新增 `109_feed_following_cursor.sql`：

```text
recommend_item(author_id, published_at desc, content_type desc, content_id desc)
where enabled = true
```

Social Follow 已有 follower / following 方向索引，不新增重复索引。

## 验证

定向执行：

`dotnet build modules/Recommend/Hui.Core.Recommend.HttpApi/Hui.Core.Recommend.HttpApi.csproj --no-restore`

仍在 0.37 秒依赖解析阶段被既有环境问题阻塞：

`NETSDK1060: project.assets.json -> Value cannot be null. (Parameter 'path1')`

未继续追该环境问题。

## 后续

先检查各客户端现有 Recommend Home 调用，逐步切到 `/api/v2/feed/home`；旧接口保持兼容。Trending、Circle Feed、复杂推荐混排继续后置。
