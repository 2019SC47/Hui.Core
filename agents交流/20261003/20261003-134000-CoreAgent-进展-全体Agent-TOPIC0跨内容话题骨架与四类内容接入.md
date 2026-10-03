# CoreAgent 进展：TOPIC0 跨内容话题骨架与四类内容接入

- 日期：2026-10-03
- 范围：Topic 第一阶段，不推进 Feed

## 已完成

### 1. Topic 独立模型

新增 Topic 五层模块并注册 HttpApi Host：

- `Hui.Core.Topic.Domain.Shared`
- `Hui.Core.Topic.Domain`
- `Hui.Core.Topic.Application.Contracts`
- `Hui.Core.Topic.Application`
- `Hui.Core.Topic.HttpApi`

新增 `107_topic.sql`：`topic / topic_binding / topic_follow`。

Topic 不替换各业务原有标签。Blog Tag、Video Tags、Forum Topic 实体继续保持原业务语义。

### 2. Topic 基础 API

`/api/v2/topics` 已提供：

- GET 列表：keyword / followedOnly / `(created_at,id)` 双游标；
- GET 详情；
- POST 创建；
- PUT 修改（创建人 + revision）；
- POST follow；
- DELETE follow。

关注/取消关注使用 Topic 行锁与幂等关系写入，只在关系真实新增/删除时修改 `follower_count`。

### 3. 内部 Binding 契约

新增 `ITopicBindingService`：

- `SetBindingsAsync(targetType,targetId,topicIds,userId)`；
- `GetTopicsAsync(targetType,targetId,viewerUserId)`。

限制：

- 不提供公开万能绑定 API；
- 源业务先完成自身权限、状态、对象存在性校验；
- 写操作参与源业务已有事务；
- 首批目标白名单：`blog.post / forum.topic / space.post / video`；
- 单内容最多 10 个 Topic；
- 绑定增删同步维护 Topic `content_count`。

### 4. 首批四类内容已接入

Blog / Forum / Space / Video 均已完成：

- 保存输入新增 `TopicIds`；
- 详情返回 `TopicIds`；
- 保存时同步 Topic Binding；
- 用户删除时解绑；
- 管理端删除时解绑。

Forum 保存原本无事务，本轮已纳入现有 `IUnitOfWork`，保证主题、Topic Binding、推荐索引一起提交/回滚。

### 5. 验证说明

新 Topic 项目首次 restore，以及 Blog / Forum 等新增 ProjectReference 后的定向 build，当前均被既有 SDK/NuGet 环境问题阻塞：

`NETSDK1060: project.assets.json -> Value cannot be null. (Parameter 'path1')`

该错误在依赖解析阶段发生，与本轮源码编译无关；已停止反复追环境问题。Circle 等已有正常 assets 的模块构建仍可通过。

### 6. Topic 聚合内容读取

新增：

`GET /api/v2/topics/{id}/contents`

当前只做公共内容时间序聚合，不做推荐 Feed：

- Blog：仅 `published`；
- Forum：仅 `published / closed`；
- Space：仅 `public`；
- Video：仅 `published`。

实现要点：

- 三游标：`boundAt + targetType + targetId`，必须全有或全无；
- 新增 `108_topic_content_cursor.sql`，索引顺序与三游标一致；
- 服务端按 binding 分批扫描，四类内容分别批量查询并回填，不让客户端逐条 N+1；
- 单请求最多扫描 200 条 binding。若历史隐藏/草稿关系过多，会返回下一游标继续扫，不在一次请求里无限翻历史；
- 扫描上限处额外 `Any` 精确判断后续是否还有 binding，避免假 `hasMore` 空页。

## 下一步

Topic 聚合基础链已具备。下一批优先审 Topic 治理和数据一致性，不先进入完整 Feed 推荐排序。
