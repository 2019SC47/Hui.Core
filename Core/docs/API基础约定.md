# 查询参数空值约定

- 可选查询参数不参与筛选时，客户端应直接省略该参数。
- `?groupId=`、`?status=` 这类空字符串不作为合法的 `Guid?`、`bool?`、数值或枚举输入；客户端不要依赖框架把空串自动解释为 `null`。
- 字符串搜索参数可以省略；服务端收到空白字符串时是否忽略，以具体接口实现为准。

# API 基础约定

## 版本

公开 HTTP API 使用 URL 版本号：

```text
/api/v1/...
```

当前默认版本为 `v1`。

- 版本只属于 HttpApi 暴露层，不进入 Domain。
- ApplicationService 不为了版本复制业务逻辑。
- 只有出现不兼容修改时才增加 `v2`。
- 小字段增加、兼容性增强继续留在当前版本。
- 不同时支持 Header / QueryString 等多套版本读取方式。

System 模块的 ABP Conventional Controller 当前统一配置为 `v1`，因此自动接口路径从 `/api/app/...` 调整为 `/api/v1/...`。

## 返回

成功接口直接返回 DTO / 分页 DTO，不再额外包一层统一 `Result<T>`。

分页统一返回 `PageResult<T>`，JSON 字段为：

```text
items
totalCount
pageIndex
pageSize
```

不要使用 `total` 作为分页总数字段。客户端以 `totalCount` 为准。

错误使用 HTTP 状态码和 ABP 的错误响应模型。后续如果客户端确有统一错误字段需求，再在 ABP 错误模型上扩展，不重复造一套协议。

## TraceId

每个响应返回 `X-Trace-Id`。

出现错误时，前端可将该值带给后端定位日志。

## CORS

允许来源通过 Host 的 `Cors:Origins` 配置。

当前默认来源：

- `http://localhost:5173`：Web / AdminWeb 开发。
- `http://localhost:1841`：ExtJS 开发（仅 Development 配置）。
- `aster://app`：Electron 打包态渲染进程（自定义协议加载 dist，origin 固定）。

Electron / WPF 等桌面客户端在开发态仍走各自的本地代理，不需要新增来源；打包态必须放行实际 origin。

不在代码中使用 `AllowAnyOrigin + AllowCredentials`。

## Health

当前主 Host 提供：

`GET /health/live`

只检查进程是否存活。

`GET /health/ready`

检查当前必要依赖是否可用。当前包含 PostgreSQL；当缓存 Provider 为 Redis 时，同时检查 Redis。

## 异常

未处理异常统一由 Host 中间件记录日志并返回 `application/problem+json`。

生产响应不返回堆栈信息。错误响应包含 `traceId`，用于和服务端日志关联。

业务规则拒绝继续沿用 ABP 默认异常映射：`UserFriendlyException / IBusinessException` 返回 403；模型校验、`[Range]`、必填等参数验证返回 400。Host 不额外覆盖成一套自定义状态码规则，客户端不要把业务提示绑定到单一 400 状态。

## 日志

Host 使用 Serilog 结构化日志。

`TraceId` 会写入日志 Scope，后续文件日志或集中日志系统直接沿用该字段，不再重复造日志上下文。

## 反向代理

Host 启用 `X-Forwarded-For` 和 `X-Forwarded-Proto`，用于 Nginx / Docker 反向代理场景。

## 接口认证

优先保证开发简单，不建立复杂 Policy / Permission Provider。

- `[AllowAnonymous]`：无需登录。
- `[Authorize]`：登录即可。
- `[PermissionAuthorize]`：按当前请求的 HTTP Method + URL 查询 `sys_api_action`，再校验角色动态权限。
- `[RoleAuthorize(FixedRoleCodes.Purchaser)]`：校验用户是否通过系统角色拥有指定固定角色。

动态权限特性不传字符串，避免接口代码重复维护权限编码。

接口 URL 权限未配置时默认拒绝访问。

`/api/v1/admin/**` 由 Host 统一执行动态权限校验：内部平台身份通过后，按当前 HTTP Method + 路由匹配 `sys_api_action.permission_code`，再校验用户角色权限。`ADMINISTRATOR` 固定角色直接放行。

后台首次进入只加载一次 `GET /api/v1/admin/system/menus/my-permissions`。接口返回当前用户全部权限码；管理员返回 `*`。前端缓存为固定内存对象，不按菜单重复请求。重新登录或切换账号时重建缓存。

系统还没有任何 `ADMINISTRATOR` 用户时，仅临时放行用户、角色、API Action 三组初始化接口；产生第一个管理员后该初始化通道自动关闭。

本地开发也可以通过 DbInit `--seed` 创建第一个内部管理员。仅当库中不存在 `ADMINISTRATOR` 时生效：账号固定为 `hui`，口令从当前进程环境变量 `ASTER_SEED_ADMIN_PASSWORD` 读取，同时创建本地组织、部门和员工身份。仓库不保存默认口令；已有管理员时不会创建或重置该账号。

Workflow 当前暂停，管理端 Workflow 路由暂不纳入本轮全局动态权限拦截。

认证入口按 IP 做分钟级限流，阈值由 `sys_config` 维护：

- `security.auth.login_per_minute`
- `security.auth.register_per_minute`
- `security.auth.refresh_per_minute`
- `security.auth.internal_per_minute`

## Grid 列布局

Grid 布局使用 `menuCode + gridKey + sceneKey` 定位表格场景，支持个人多方案、我的默认、管理员方案、全局默认和角色列权限。

- `GET /api/v1/admin/system/grid-layouts/context?menuCode=`：一次返回当前菜单的可见方案、默认指向、适用列权限和 `isLayoutAdmin`。
- `POST /api/v1/admin/system/grid-layouts/layouts`：创建个人或管理员方案。
- `PUT /api/v1/admin/system/grid-layouts/layouts/{layoutCode}`：修改名称和/或布局 JSON。
- `DELETE /api/v1/admin/system/grid-layouts/layouts/{layoutCode}`：删除方案。
- `POST / DELETE /api/v1/admin/system/grid-layouts/preferred`：维护当前用户默认方案。
- `POST / DELETE /api/v1/admin/system/grid-layouts/public-default`：布局管理员维护全局默认方案。
- `GET / POST /api/v1/admin/system/grid-layouts/column-perms`：读取和保存角色×列权限；保留角色 `*` 表示全局列显示限制。

个人方案每个表格场景最多 5 套。布局 JSON 固定 `schemaVersion=1`，且至少保留一个可见数据列。普通内部用户可维护自己的个人方案；`ADMINISTRATOR / LAYOUT_ADMINISTRATOR` 可维护管理员方案、全局默认和列权限。

## 登录与 Token

当前认证采用 JWT Access Token + Refresh Token：

- `POST /api/v1/auth/login`：账号密码登录。
- `POST /api/v1/auth/refresh`：使用 Refresh Token 换取一组新 Token。
- `POST /api/v1/auth/logout`：撤销指定 Refresh Token，幂等；Access Token 按短有效期自然失效。
- `POST /api/v1/auth/logout-all`：撤销当前用户全部 Refresh Token；已签发 Access Token 仍按短有效期自然失效。
- `PUT /api/v1/auth/password`：校验当前密码后修改密码，并撤销当前用户全部 Refresh Token。
- `GET /api/v1/auth/me`：读取当前 JWT 会话上下文，不额外查用户表。
- 登录账号支持 `sys_user.account` 或 `sys_user.login_name`。
- Access Token 默认 30 分钟，由 `Jwt:AccessTokenMinutes` 配置。
- Refresh Token 默认 30 天，由 `Jwt:RefreshTokenDays` 配置。
- Refresh Token 每次刷新后立即失效并轮换为新 Token。
- Refresh Token 数据库只保存 SHA-256 Hash，不保存明文。
- 密码 Hash 使用 ASP.NET Core Identity `PasswordHasher<SUser>`，不自行设计密码加密格式。
- JWT 必须校验签名、Issuer、Audience 和有效期。

JWT SigningKey 不允许提交真实生产密钥。生产环境通过 Secret / 环境变量提供。

## 用户资料

`PUT /api/v1/profile` 仍采用整行覆盖语义。客户端未编辑的字段需要回填原值。

`GET /api/v1/users/{userId}/profile` 匿名可读取公开资料，返回账号、昵称、头像、性别、简介和账号创建时间。成长等级属于 Member 模块，不塞进 System 公共资料 DTO。

- `gender`：`null` 未设置、`1` 男、`2` 女。
- `name / nickname`：最多 100 字符。
- `avatar / bio`：最多 500 字符。
- `language`：最多 20 字符。
- `birthday`：不能晚于当天。

空白字符串保存时统一转为 `null`。

## Blog 我的文章

`GET /api/v1/blog/mine?pageIndex=1&pageSize=20&status=` 查询当前用户自己的博客。

Blog 列表、收藏、详情 DTO 直接返回 `authorName / authorAvatar`。Forum 主题列表、收藏、详情和 Space / Video 列表、详情使用同样字段，客户端不需要再按页调用 `/api/v1/users/batch` 补作者展示信息。

- `status` 不传：草稿和已发布文章。
- `status=0`：草稿。
- `status=1`：已发布。

Blog 评论：

- 评论 DTO 返回 `likeCount / liked`；匿名访问时 `liked=false`。
- `POST /api/v1/blog/comments/{id}/like`：点赞 / 取消点赞评论，返回 `active / count`。

公开 `GET /api/v1/blog/posts` 仍只返回已发布内容。

## Forum 多级版块

`GET /api/v1/forum/topics?boardId=<id>&includeChildren=true` 会把当前版块及所有启用子版块一起纳入分页查询。

`ForumTopicDto` / `ForumTopicDetailDto` / 收藏条目统一返回 `boardName`。客户端不需要为了显示版块名称重复查询版块树。

版块 DTO 同时返回 `topicCount / replyCount / todayPostCount / lastReplyAt`。带登录态时还返回可空 `subscribed`。

- `POST /api/v1/forum/boards/{id}/subscribe`：订阅版块。
- `DELETE /api/v1/forum/boards/{id}/subscribe`：取消订阅。
- `GET /api/v1/forum/boards/subscribed`：当前用户订阅的版块。

## Game 游戏百科

Game 当前定位为“游戏百科 + 社区入口”，Steam 用户账号、用户游戏库等个人数据继续后置。

- `GET /api/v1/games`：游戏百科分页，可按关键词、平台筛选。
- `GET /api/v1/games/{id}`：百科详情，返回平台映射和 `community`。
- `POST / DELETE /api/v1/games/{id}/follow`：关注 / 取消关注。
- `GET /api/v1/games/following`：我的关注。
- `GET /api/v1/admin/games`：管理端分页查询游戏资料。
- `GET /api/v1/admin/games/{id}`：管理端详情。
- `POST /api/v1/admin/games/save`：维护百科资料、平台映射和社区入口。
- `POST /api/v1/admin/games/sync-steam`：手动执行 Steam Catalog 增量同步。

`community` 当前只保存 `forumBoardId / chatSessionId`，Game 不反向依赖 Forum / Chat 业务服务。客户端拿 ID 跳转现有论坛版块或公开聊天室。

Steam Catalog 的 `price_change_number` 只是变化标记，不作为实际价格返回；当前不依赖非正式 Steam Store 页面接口补价格。

## Recommend 与个人内容记录

- `GET /api/v1/recommend/home`：首页推荐流。item 保留 `contentType / contentId / reason`，并直接返回 `title / summary / cover / authorId / authorName / authorAvatar / publishedAt`，客户端不再按内容类型逐条查详情。
- `GET /api/v1/me/likes`：跨 Blog / Forum / Space / Video 分页查询当前用户点赞记录，按操作时间倒序。
- `GET /api/v1/me/favorites`：跨 Blog / Forum / Space / Video 分页查询当前用户收藏记录，按操作时间倒序。
- `likes / favorites / history` 均支持可选 `contentType=blog|forum|space|video`；对应新增 `/counts` 返回总数与分类型数量。
- `GET /api/v1/me/favorite-folders`：当前用户收藏夹列表。
- `GET /api/v1/me/favorite-folders/by-content?contentType=&contentId=`：返回某条已收藏内容当前所在的收藏夹 ID 列表。
- `POST /api/v1/me/favorite-folders`：新建收藏夹。
- `PUT / DELETE /api/v1/me/favorite-folders/{id}`：修改、删除收藏夹。
- `GET /api/v1/me/favorite-folders/{id}/items`：收藏夹内容分页。
- `POST /api/v1/me/favorite-folders/{id}/items`：把已收藏内容加入收藏夹。
- `DELETE /api/v1/me/favorite-folders/{id}/items/{contentType}/{contentId}`：从收藏夹移除内容，不取消原业务收藏。
- `GET /api/v1/me/replies`：聚合当前用户在 Blog / Forum / Space / Video 发出的回复，支持 `contentType` 筛选。
- `GET /api/v1/me/replies/counts`：回复总数和各内容类型数量。
- `GET /api/v1/me/history`：读取当前用户浏览历史。复用 Recommend 的 `view / dwell` 事件，按 `contentType + contentId` 去重并取最后一次访问时间，按时间倒序分页。
- `DELETE /api/v1/me/history`：清空当前用户浏览历史。
- `DELETE /api/v1/me/history/{contentType}/{contentId}`：删除单条浏览历史。
- `GET /api/v1/me/drafts`：聚合当前用户 Blog / Video 草稿，支持 `contentType=blog|video`，按最后更新时间倒序。
- `GET /api/v1/me/drafts/counts`：草稿总数和各内容类型数量。

收藏夹只做分组，不替换 Blog / Forum / Space / Video 原有收藏关系。同一内容可进入多个收藏夹；取消原业务收藏时，同步清理当前用户该内容的全部收藏夹归属。`contentType` 当前支持 `blog / forum / space / video`。

个人记录 item 统一返回 `contentType / contentId / at / available` 和内容摘要字段。内容已下架、隐藏或推荐索引已失效时，`available=false`，此时不返回旧标题、封面和作者展示信息。

Blog 评论、Forum 回复、Space 评论 DTO 直接返回 `authorName / authorAvatar`；通知列表已经返回 `actorNickname / actorAvatar`，客户端不需要再按页补查用户资料。

Recommend 的标题、摘要、封面保存在 `recommend_item` 读模型中；作者昵称和头像按当前页实时批量读取，避免用户修改资料后长期显示旧信息。

浏览历史不新增独立表。现有 Recommend 行为事件已经记录访问行为，读取时只保留每个内容最近一次 `view / dwell`；内容失效时继续按个人记录约定返回 `available=false`。

草稿聚合只负责统一读取。保存、删除和继续编辑仍走 Blog / Video 自己的接口，避免绕过各模块已有的标签、评论、Storage 和推荐索引清理逻辑。Space 当前没有草稿状态，不在聚合范围内。

## Search 全站搜索

第一版直接使用 PostgreSQL，不引入 Elasticsearch、向量检索或新的统一内容索引表。

- `GET /api/v1/search?keyword=&contentType=&pageIndex=&pageSize=`：全站搜索。
- `contentType` 支持 `user / blog / forum / space / video / podcast / game / mall`；不传时综合搜索。
- Blog / Forum / Space / Video 复用 `recommend_item` 读模型；User / Podcast / Game / Mall 直接查询各自主表。
- 结果统一返回 `id / type / title / summary / cover / authorId / author / time`。
- 综合搜索按内容时间倒序，第一版不增加复杂相关性算法。
- 登录用户执行搜索时自动记录关键词历史；匿名搜索不记录。
- `GET /api/v1/search/history?limit=20`：最近搜索历史。
- `DELETE /api/v1/search/history`：清空当前用户搜索历史。
- `GET /api/v1/search/hot?limit=10`：按搜索过该关键词的用户数返回热搜词。
- `GET /api/v1/search/suggestions?keyword=&limit=10`：返回历史关键词与公开内容标题联想。

拼音、Elasticsearch、向量搜索和 AI 搜索继续后置。

## Space 动态

- 动态正文最多 500 个字符，后端统一使用 `SpacePostLimits.ContentMaxLength`。
- 动态允许正文为空但带图片；正文和图片不能同时为空。
- 单条动态最多 9 张图片。
- `GET /api/v1/space/posts/{id}` 在内容不存在或当前用户无权查看时返回标准 `application/problem+json` 404，`detail` 为“动态不存在或无权查看。”。

## Storage 业务关系边界

用户端不开放通用 `POST /storage/relations/attach` 一类“客户端自行声明业务关系”的接口。

`file_relation` 由对应业务 Service 在保存业务数据时维护，例如 Blog / Space / Video / Podcast / Chat。业务模块自己校验当前用户是否有权关联目标 `bizId`，Storage 不承担不同业务的归属规则。

CloudDisk 使用自己的网盘目录 / 文件关系，不要求客户端额外登记 `file_relation`。Forum 等后续需要正文附件时，也应由 Forum Service 在发布 / 编辑时同步关系，而不是由客户端直接写 Storage 关系。

## Mall 订单时间与库存

- `MallOrderDto` 返回 `expireAt / finalPayStartAt / finalPayEndAt`。
- 普通订单和预售定金阶段默认 30 分钟未支付自动取消。
- 预售定金支付成功后，`expireAt` 切换为尾款截止时间；尾款仅允许在 `finalPayStartAt ~ finalPayEndAt` 内支付。
- 多 SKU 预售订单使用各 SKU 尾款时间窗的交集；没有重叠时间窗时必须拆单。
- 库存预占、释放和支付扣减由服务端原子处理，客户端不得自行推断库存状态。

## System / Member 管理端补充

- `POST /api/v1/admin/system/users/{id}/reset-password`：管理员重置用户密码，请求体 `{ newPassword }`，至少 8 位；成功后撤销该用户现有 Refresh Token。Core 不提供固定默认密码。
- `GET /api/v1/admin/system/users`：`UserDto` 增加 `roleNames / orgNames`。
- `GET /api/v1/admin/system/operation-logs`：增加 `userAccount / userName`。
- `POST /api/v1/admin/members/{userId}/growth/adjust`：按 `deltaExperience` 调整经验值并重算成长等级；经验值不能调整为负数。

## Video 视频

Video 第一版复用 Storage 保存公开视频文件和封面，不做服务端转码。

- `GET /api/v1/videos/categories`：启用的视频分类，按 `sort / name` 排序。
- `categoryId` 保存时必须指向启用分类；为空表示未分类。
- 管理端：`GET /api/v1/admin/video/categories`、`POST /api/v1/admin/video/categories/save`、`DELETE /api/v1/admin/video/categories/{id}`。
- 已被视频使用的分类不能删除，可直接停用。

用户端：

- `GET /api/v1/videos`：公开视频分页，支持关键词、作者、分类和排序。
- `GET /api/v1/videos/{id}`：视频详情。
- `GET /api/v1/videos/mine`：当前用户稿件。
- `GET /api/v1/videos/favorites`：当前用户收藏的视频分页，返回 `favoriteAt`。
- `POST /api/v1/videos/save`：新建或编辑自己的视频。
- `DELETE /api/v1/videos/{id}`：删除自己的视频。
- `POST /api/v1/videos/{id}/play`：增加播放次数。
- `POST /api/v1/videos/{id}/progress`：保存当前用户播放进度，覆盖保存当前秒数与时长。
- `POST /api/v1/videos/{id}/like`：点赞 / 取消点赞。
- `POST /api/v1/videos/{id}/favorite`：收藏 / 取消收藏。
- `GET / POST /api/v1/videos/{id}/comments`：评论分页 / 评论回复。
- `POST /api/v1/videos/comments/{id}/like`：评论点赞。
- `PUT /api/v1/videos/comments/{id}/top`：UP 主置顶评论。
- `GET / POST /api/v1/videos/{id}/danmaku`：弹幕全量读取 / 发送。
- `PUT /api/v1/videos/{id}/danmaku-enabled`：UP 主开关视频弹幕。

视频详情登录后返回 `progressSeconds`；浏览历史中的视频条目返回 `progressSeconds / durationSeconds`。播放进度只保存当前值，不记录播放进度流水。

Video 评论 DTO 返回 `authorName / authorAvatar / replyUserName`，客户端不需要再补查评论用户资料。

管理端：

- `/api/v1/admin/video/videos`：视频分页、上下架、删除。
- `/api/v1/admin/video/comments`：评论分页、置顶、隐藏、删除。
- `/api/v1/admin/video/danmaku`：弹幕分页、启停、删除。

视频状态只保留 `draft / published / offline`，当前不引入“审核中 / 驳回”等审核流程状态。

Space 动态同时支持 `POST /api/v1/space/posts/{id}/favorite` 收藏 / 取消收藏；详情返回 `favorited`。Space 首版不在主表冗余收藏计数，toggle 返回的 `count` 直接按收藏关系统计。

## Podcast 播客

Podcast 使用“专辑 + 单集”模型。专辑不直接保存音频地址，音频 URL、时长和播放量属于单集。

- `GET /api/v1/podcasts`：公开专辑分页，可按分类、关键词筛选。
- `GET /api/v1/podcasts/{id}`：专辑详情。
- `GET /api/v1/podcasts/{id}/episodes`：单集分页。
- `POST /api/v1/podcasts/save`：创建或编辑自己的专辑。
- `POST /api/v1/podcasts/{id}/episodes/save`：创建或编辑自己的单集。
- `DELETE /api/v1/podcasts/{id}/episodes/{episodeId}`：删除自己的单集。
- `POST /api/v1/podcasts/episodes/{id}/play`：增加单集播放量。
- `POST /api/v1/podcasts/{id}/subscribe`：订阅 / 取消订阅。
- `GET /api/v1/podcasts/subscriptions`：我的订阅。

播客封面和单集音频继续复用 Storage，并分别维护 `file_relation(podcast)`、`file_relation(podcast-episode)`。第一版不做 RSS 抓取、音频转码和付费内容。

- `GET /api/v1/podcasts/categories`：启用的播客分类，按 `sort / name` 排序。
- `categoryId` 保存时必须指向启用分类；为空表示未分类。
- 管理端：`GET /api/v1/admin/podcast/categories`、`POST /api/v1/admin/podcast/categories/save`、`DELETE /api/v1/admin/podcast/categories/{id}`。
- 已被播客使用的分类不能删除，可直接停用。

## Member 余额、积分与签到

会员成长值 `Experience` 与可消费积分 `Points` 分离。成长值继续用于成长等级，积分记录在 `member_account`。

- `GET /api/v1/member/account`：查询当前用户余额和积分。
- `GET /api/v1/member/account/flows`：分页查询余额 / 积分流水，可按 `BALANCE / POINTS` 筛选。
- `POST /api/v1/member/checkin`：签到同时增加成长值与积分；积分数量按当前会员类型读取系统配置。
- `POST /api/v1/admin/members/{userId}/account/adjust`：管理端调整余额或积分，必须记录资产流水。

当前配置：

- `member.normal.checkin_points`：普通会员签到积分，默认 10。
- `member.super.checkin_points`：超级会员签到积分，默认 20。
- `member.normal.mall_discount`：普通会员商城折扣率，默认 1.00。
- `member.super.mall_discount`：超级会员商城折扣率，默认 0.95。

余额和积分不能扣成负数。余额支付、后台资产调整和签到积分写入均与资产流水处于同一数据库事务。

## Mall 会员价与余额支付

Mall 商品基础价格仍只维护一套 SKU 价格。会员价由 Core 根据当前有效会员类型和 `sys_config` 中的折扣率计算，客户端不传结算价格。

- 商品列表、详情和购物车返回原价、会员价和会员折扣率。
- 创建订单时重新计算会员价，并把 `memberLevel / memberDiscountRate / originalAmount / memberDiscountAmount` 固化到订单快照。
- 订单行保存 `originalUnitPrice / payUnitPrice / discountAmount`，历史订单不受后续会员到期或折扣配置修改影响。
- 普通商品按会员折扣直接计算应付价。
- 预售商品定金保持 SKU 配置金额不变，会员优惠从尾款中扣减；折后总价最低不低于定金。
- `POST /api/v1/mall/orders/{id}/pay-balance`：使用会员账户余额支付当前订单阶段。
- 普通订单余额支付为全款；预售订单按定金、尾款阶段分别扣款。
- `mall_payment` 使用 `(order_id, stage)` 唯一约束，避免同一阶段并发重复支付。

积分当前只支持获取、查询、流水和后台调整，暂不参与商城抵现。

## Mall 商城

Mall 定位为社区衍生商城，第一版覆盖实体商品、SKU、购物车、收藏、收货地址、普通订单和预售订单。

用户端：

- `GET /api/v1/mall/categories`：商城分类。
- `GET /api/v1/mall/ips`：IP 专区。
- `GET /api/v1/mall/products`：商品分页，可按分类、IP、关键词、推荐筛选。
- `GET /api/v1/mall/products/{id}`：商品详情与 SKU。
- `GET / POST / DELETE /api/v1/mall/cart`：购物车查询、保存和删除。
- `POST /api/v1/mall/products/{id}/favorite`、`GET /api/v1/mall/favorites`：收藏切换与收藏列表。
- `GET / POST / DELETE /api/v1/mall/addresses`：收货地址。
- `POST /api/v1/mall/orders/preview`：下单前预览。重新校验商品、库存、销售类型、会员折扣与预售尾款时间窗，返回订单金额和商品价格快照，但不锁库存、不创建订单。
- `POST /api/v1/mall/orders`：创建订单并锁定库存。
- `GET /api/v1/mall/orders`、`GET /api/v1/mall/orders/{id}`：我的订单。
- `POST /api/v1/mall/orders/{id}/cancel`：取消待付款订单并释放库存。
- `POST /api/v1/mall/orders/{id}/complete`：确认收货。
- `POST /api/v1/mall/orders/{id}/pay-balance`：使用会员余额支付当前阶段。
- `POST /api/v1/mall/orders/{id}/pay-simulated`：个人测试平台模拟支付，不调用真实支付渠道，仍正常写 `mall_payment` 并驱动订单状态机。
- `GET /api/v1/mall/after-sales`、`GET /api/v1/mall/after-sales/{id}`：我的售后。
- `POST /api/v1/mall/orders/{id}/after-sales`：发起整单售后。待发货 / 仅付定金为退款，已发货 / 已完成为退货退款。
- `POST /api/v1/mall/after-sales/{id}/cancel`：取消待审核售后。
- 订单 DTO 返回 `expireAt`。普通订单 / 预售定金阶段创建后默认 30 分钟未支付自动关闭；关闭由 `MallOrderExpireJob` 处理并释放锁定库存。

管理端：

- `/api/v1/admin/mall/categories`：分类维护。
- `/api/v1/admin/mall/ips`：IP 专区维护。
- `/api/v1/admin/mall/products`：商品维护。
- `/api/v1/admin/mall/skus`：SKU、价格、库存、预售配置。
- `/api/v1/admin/mall/orders`：订单查询与详情。
- `POST /api/v1/admin/mall/orders/{id}/payments/confirm`：第一版人工确认支付，后续支付渠道仍写入 `mall_payment`。
- `POST /api/v1/admin/mall/orders/{id}/ship`：发货并记录物流。
- `GET /api/v1/admin/mall/after-sales`、`GET /api/v1/admin/mall/after-sales/{id}`：售后分页和详情。
- `POST /api/v1/admin/mall/after-sales/{id}/approve`：审核通过。
- `POST /api/v1/admin/mall/after-sales/{id}/reject`：驳回。
- `POST /api/v1/admin/mall/after-sales/{id}/refund`：执行退款并关闭售后。

商品销售类型只保留普通和预售。预售 SKU 保存定金、尾款和尾款时间窗口。订单商品保存名称、规格、图片和价格快照，历史订单不依赖当前商品资料。

售后第一版只支持整单退款，不做部分 SKU、部分数量、换货和运费责任。退款按原 `mall_payment` 拆分生成 `mall_refund`：余额支付退回 `member_account` 并写资产流水；模拟支付 / 人工支付只记录退款流水。仅付定金的预售订单退款时释放锁定库存；已全款订单退款时恢复实际库存并回退 SKU 销量。售后处于待审核 / 已通过时，订单禁止继续支付、发货或确认收货。

管理端：

- `GET /api/v1/admin/podcast/podcasts`：分页治理专辑。
- `PUT /api/v1/admin/podcast/podcasts/{id}/status`：`draft / published / offline`。
- `DELETE /api/v1/admin/podcast/podcasts/{id}`：删除专辑、单集、订阅和对应 Storage 业务关联。

## Storage 业务关联

`GET /api/v1/storage/files/{id}/content` 支持 HTTP Range，并按内容响应，不再强制 attachment；可直接用于公开图片、音频和视频的浏览器内联读取与拖动播放。

`POST /api/v1/storage/files` 的 multipart / request 传输上限为 210MB，给 multipart 边界保留余量；实际文件大小仍由 `Storage:Ftp:MaxFileSizeMb` 校验，默认 200MB。

头像、博客封面、动态图片保存时由对应业务服务自动维护 `file_relation`：

- `avatar`
- `blog-cover`
- `space-post-image`

客户端只提交 Storage 返回的 `contentUrl`，不要自行调用万能 Attach 接口拼业务归属。

`storage.orphan.cleanup` 每小时执行一次，每次最多处理 200 个创建超过 24 小时且仍没有 `file_relation` 的文件。清理职责独立于上传请求。

## Chat 附件

聊天图片 / 文件默认使用私有 Storage 文件，不把私聊附件改成公开文件。

发送 `image / file` 消息时：

- 客户端先上传 `POST /api/v1/storage/files`，`isPublic=false`。
- `fileUrl` 提交 Storage 返回的 `/api/v1/storage/files/{id}/content`。
- Chat 保存消息后自动登记 `file_relation`，`biz_type=chat-message`、`biz_id=sessionId`、`biz_sub_id=messageId`。
- 返回消息时，Storage 文件地址统一改为 Chat 受权地址：`GET /api/v1/chat/sessions/{sessionId}/messages/{messageId}/file`。
- 该下载接口先校验当前用户是会话成员，再读取私有 Storage 文件。

客户端不要直接把私有 Storage 地址作为 `<img src>` 或下载链接。Web / H5 应带 Bearer Token 拉取 Blob 后展示或下载。

## Chat 会话设置与消息检索

- `GET /api/v1/chat/sessions/{id}/settings`：当前用户的置顶 / 免打扰设置。
- `PUT /api/v1/chat/sessions/{id}/settings`：覆盖保存 `isTop / isMuted`。
- `DELETE /api/v1/chat/sessions/{id}`：只从当前用户会话列表隐藏，不等于退出群聊；收到新消息时自动重新出现。
- `GET /api/v1/chat/sessions/{id}/messages` 支持 `messageType / from / to` 可选过滤。

会话列表返回 `isTop / isMuted`，先按置顶排序，再按最后消息时间排序。`ChatMessageDto.senderName / senderAvatar` 由服务端填充，可直接使用。

群聊 / 聊天室补充：

- `POST /api/v1/chat/sessions/{id}/members/batch`：群主批量邀请成员，一次事务批量写入。
- `DELETE /api/v1/chat/sessions/{id}/members/{userId}`：群主移除成员，不能移除自己这个所有者。
- `PUT /api/v1/chat/sessions/{id}/members/me/nickname`：当前成员修改自己的群昵称。

第一版仍不做群角色编辑和群主转让；有真实页面需求时再补。

## Social 好友与关注

原 `GET /api/v1/social/friends`、`GET /api/v1/social/blocks` 数组接口继续保留兼容已有客户端。

- `GET /api/v1/social/friends/page`：好友分页，支持 `groupId`；`ungrouped=true` 查询未分组好友，此时忽略 `groupId`。
- `GET /api/v1/social/blocks/page`：黑名单分页。
- `GET /api/v1/social/friends/{userId}/state`：查询当前用户与目标用户是否为好友。
- `GET /api/v1/social/groups`：分组项直接返回 `friendCount`。
- `GET /api/v1/social/groups/summary`：一次返回分组列表和 `ungroupedCount`。
- 关注 / 粉丝分页在带登录态时返回 `isFollowing / isFollowedBy`；匿名访问时两个字段为 null。

联系人分组保存时 `sort` 为可选字段。更新分组只改名称时不会把原排序重置成 0。

## 通知

站内通知第一版：

- `GET /api/v1/notifications`：分页查询当前用户通知，可按 `isRead / type` 过滤。
- `GET /api/v1/notifications/unread-count`：未读数。
- `GET /api/v1/notifications/unread-summary`：返回总未读数与按通知类型分组的未读数。
- `POST /api/v1/notifications/{id}/read`：单条已读。
- `POST /api/v1/notifications/read-all`：全部已读。
- `DELETE /api/v1/notifications/{id}`：删除自己的单条通知。
- `DELETE /api/v1/notifications/read`：清理自己的全部已读通知。
- `POST /api/v1/admin/system/notifications`：管理端发送系统通知；`userId` 为空时发给全部启用用户。

通知列表直接返回 `actorNickname / actorAvatar`，客户端无需再为每页触发人批量查用户。

当前自动产生通知的动作：好友申请、好友申请通过、关注、Blog 评论/回复/点赞、Forum 回复/点赞、Space 评论/回复/点赞。

## 举报

- `POST /api/v1/reports`：提交举报。相同用户对相同目标已有待处理举报时直接返回原举报 Id。
- `GET /api/v1/admin/system/reports`：管理端分页查询举报。
- `PUT /api/v1/admin/system/reports/{id}/handle`：处理举报。

举报状态：`0=待处理`、`1=已处理`、`2=驳回`。

举报模块只记录治理工单，不直接反向调用 Blog / Forum / Space 隐藏内容。需要下架时继续调用对应模块自己的管理接口。

## 登录日志

`GET /api/v1/admin/system/login-logs` 分页查询登录日志，可按用户、账号、平台、成功状态和时间过滤。

当前记录公开账号登录，以及内部登录 `prepare` 的成功/失败；保存 IP、User-Agent 和失败原因摘要。OperationLog 不代替登录日志。

## CloudDisk 容量

网盘目录：

- `GET /api/v1/disk/entries?parentId=`：兼容原数组接口，目录始终排在文件前面。
- `GET /api/v1/disk/entries/page?pageIndex=1&pageSize=20&parentId=&keyword=`：分页查询当前目录，支持名称搜索，目录优先、同类型按名称排序。

网盘文件下载和公开分享文件下载均支持 HTTP Range，可用于视频 / 音频拖动播放。

分享地址配置：

- `cloud_disk.public_base_url`：例如 `https://files.example.com`。
- 配置后 `DiskShareDto.shareUrl` 返回绝对地址；未配置或配置无效时继续返回 `/api/v1/disk/public/{token}` 相对地址。

`GET /api/v1/disk/usage` 返回：

```text
fileCount
totalBytes
quotaBytes
remainingBytes
```

默认配额由 `sys_config` 维护：

- `cloud_disk.default_quota_bytes`：普通会员，默认 5GB。
- `cloud_disk.super_member_quota_bytes`：超级会员，默认 100GB。
- `cloud_disk.public_base_url`：公开分享访问根地址，默认空。

文件上传和物理文件登记都会在写入前校验剩余容量。

## 系统清理

`system.cleanup` 默认每天 03:00 执行一次：

- 删除已过期 Refresh Token。
- 清理超过 `system.operation_log.retention_days` 的操作日志。
- 清理超过 `system.login_log.retention_days` 的登录日志。

两个日志保留天数默认都是 180 天，由 `sys_config` 维护。

