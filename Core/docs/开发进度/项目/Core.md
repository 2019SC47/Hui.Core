# Core 开发进度

## 2026-10-20 用户端会议姓名与日程类型

- CORE20-03：用户端会议列表/详情内联发起人名称，详情内联成员名称，按昵称优先批查。UniAppWork消费成员字段并移除额外姓名反查。
- ScheduleType确认自由分类文本、默认WORK、Trim后大写，长度30；没有固定枚举或签到接口。24项新增隔离检查、原20项传阅检查、专项Build及移动端契约/类型检查通过，真实HTTP/页面待验。见[详情](../公共/20261020-用户端会议姓名与日程类型.md)。

## 2026-10-20 办理人、基础资料菜单与传阅通知

- CORE18-05、CORE20-01已完成源码及隔离验证：办理人名称、用印命令冲突、seed124六个ERP菜单，见[首批记录](../公共/20261020-OA办理人与ERP基础资料菜单.md)。正式seed和浏览器待验。
- CORE20-02完成发起传阅的事务内批量通知与UniAppWork落点，20项隔离检查、专项构建及移动端契约/类型检查通过。完成通知与逾期提醒仍待设计，见[通知进度](../公共/20261020-公文传阅发起通知.md)。
- [任务台账](../公共/20261018-Core待开发任务与推进.md)继续保留Blog评论治理、预算调整、资产证照口径、会议姓名与日程类型及运行验收；源码、隔离检查和真实HTTP/部署分开记录。

## 2026-10-18 OA 菜单权限与商城物流入口续批

- CORE18-02：新增seed122，补齐10个ExtJS行政页面、对齐7个AdminWeb叶子权限；两端使用admin/extjs客户端隔离，同业务逻辑码可复用。历史短码授权迁到页面接口权限，高风险执行权限继续独立；补按钮目录与功能动作menu_id。
- 修正公文/用印/用品首次API发现时的默认权限；种子仅校正缺省及已知旧码，保留自定义API权限。普通角色回归发现UserPermissionService多表排序别名错误，已按原查询语义修复。
- CORE18-07：新增seed123，商城物流主数据页面挂admin/mall.manage，复用mall.manage权限。
- 专项107项隔离检查通过；主Host构建0错误（207条既有依赖告警）；跨端路由关口通过。正式种子未应用、未启动/部署Host，JWT/浏览器验收待补。详细范围与未完成项见[当前任务](../公共/20261018-Core待开发任务与推进.md)。

## 2026-10-18 方案整理与 OA 台账借出状态

- 当前待办入口：[Core 待开发任务与推进](../公共/20261018-Core待开发任务与推进.md)。列出 OA 权限/留痕、Blog 评论状态完整链、预算 adjust、业务规则待定与运行验收前置；区分源码、Build、隔离数据库和真实 HTTP/页面。
- CORE18-01：资产与证照管理列表增加 `isOnLoan`，按本页资源 ID 批量查询当前组织 BORROWED 事实；空页不查询借用表，不改变保存校验和历史保管人规则。
- OA Admin 引用链 Build 0 错误（12条既有依赖告警）；新增22项借用状态检查与既有16项会议数据库检查通过。本机随机 schema 已清理，无正式迁移，真实 Host/JWT 与客户端接线待验。
- 同步 Core 实施方案及优化清单，修正 Circle/Topic 对账“缺失”的滞后描述；Blog status 和预算 adjust 仍待后续完整实施。

## 2026-10-15 后端补证与边界差额闭环

- **CORE15-01 / P0（Literature 下架发布拦截、阅读进度归属与书架读者通知回滚）**：
  - `PublishChapterAsync`：增加作品下架状态（`work.Status == LiteratureStatuses.Hidden`）检查，禁止作者发布新章节绕过管理端治理，违规作品解封必须经管理端正向审核流程。
  - `SaveProgressAsync`：增加 `chapter.WorkId == input.WorkId` 校验，拦截跨作品脏进度落库。
  - `ChapterVisibilityChecks.cs`：在动态独立隔离 schema 中新增书架读者通知回滚断言（搜索异常时 `SNotification` 严格为 0 条）、下架作品发章拦截断言、跨作品进度拦截与本作品正常保存断言；79 项测试全绿通过。
- **CORE15-02 / P1（Feedback 公开建议榜隔离、公开守卫、终态自动撤公开与并发投票）**：
  - 创建 `Hui.Core.Feedback.UnitTests/FeedbackBoardDatabaseChecks.cs`，引入隔离 schema 端到端回归；
  - 验证私有 Bug 与未公开 Feature 不上榜且不可直接读取详情，公开 DTO 严格脱敏；
  - 验证仅本人 Feature 可公开，已驳回/已关闭状态禁止公开；
  - 验证流转到终态 `closed` 时数据库 `is_public` 自动置为 `false` 并从榜单移出；
  - 验证 10 独立用户并发投票准确汇总为 11 票且 11 条投票记录，一人一票幂等；51 项测试全绿通过。
- **宿主构建验证**：`Core/hosts/Hui.Core.HttpApi.Host/` 编译通过，0 错误。

## 2026-10-04 DbInit 与统一待办动作契约复测

- 统一待办 Action 已定型为命名空间语义动作，并支持动作级 `requiredPermissionCode / eligible / enabled / requiresClaim`；`claim` 服务端要求领取后至少存在一个 eligible 来源动作。
- UniAppWorkAgent 13:46 已在本机 `aster` 用 `psql` 应用并登记 103、106–118。本机迁移状态不能外推到其他环境，部署时仍以目标库 `sys_schema_migration` 为准。
- 针对其报告的 DbInit 42601，本轮在当前 Npgsql 10.0.3 环境强制重放 `106_circle_cursor_indexes.sql`、`118_work_item_action_semantics.sql`、含 `DO $$` 的 `032_grid_layout_full.sql`，三者均成功，未复现多语句执行缺陷；因此没有引入自定义 SQL splitter。
- `Hui.Core.DbInit` 使用现有 assets 且补齐 Windows 用户环境变量后 `dotnet build --no-restore` 通过；但 Workflow Application 的项目图 restore 仍报 `NuGet.Configuration.ConfigurationDefaults / path1`。两者属于不同问题，不把 DbInit 脚本执行和 MCP/NuGet 环境混为一个根因。


## 2026-09-26 Admin 权限与基础安全收口

- [x] `/api/v1/admin/**` 接入 Host 统一动态权限校验；`ADMINISTRATOR` 固定角色直接放行，普通内部用户按 `sys_api_action.permission_code + sys_role_permission` 校验。
- [x] 新增 `GET /api/v1/admin/system/menus/my-permissions`，用于后台首次进入一次性加载全部权限码。
- [x] 系统无管理员时只开放用户 / 角色 / API Action 初始化入口，第一个管理员产生后自动关闭 bootstrap。
- [x] 登录、注册、Refresh、内部登录增加按 IP 分钟级限流，参数统一由 `sys_config` 维护。
- [x] Menu / Org 保存增加下级节点循环校验。
- [x] `030_admin_permission_security.sql` 已执行到本机 `aster`；同时修正 ExtJS `system.menu -> dyn:SysMenu`。
- [x] GridLayout 从最小三接口升级为完整模块：个人多方案、我的默认、管理员方案、全局默认、角色列权限；新增 `LAYOUT_ADMINISTRATOR` 固定角色，`032_grid_layout_full.sql` 已应用。
- [x] Forum 专区增强：主题支持 `sort=lastReply|createdAt`、`isEssence` 筛选；版块返回 `topicCount / replyCount`；版主可设置精华，`033_forum_section_enhance.sql` 已应用。
- [x] 用户端契约补强：公开用户资料、关注/粉丝列表关系态、通知分类未读与删除、Chat 会话置顶/免打扰/隐藏及消息类型时间过滤。
- [x] Podcast 管理端治理：分页、上下架、删除。
- [x] Blog 列表增加 `latest / hot / mostViewed` 排序；评论增加 `parentId / rootOnly / authorOnly / replyCount / newest|oldest`。
- [x] Social 补齐好友关系状态、好友分页、黑名单分页；联系人分组更新时 `sort` 改为可选。
- [x] Chat 补批量邀请、踢人和当前成员群昵称维护。
- [x] Forum 版块补订阅、今日主题数和最后回复时间；`040_forum_board_subscribe.sql` 已应用。
- [x] Recommend 首页补齐展示摘要与作者信息；新增跨模块“我的点赞 / 我的收藏”，Space 补收藏，Video 接推荐索引；`042_recommend_display_activity.sql` 已应用。
- [x] Blog / Forum / Space / Video 内容 DTO 统一返回作者昵称头像；Blog 评论补点赞与点赞状态，`044_blog_comment_like.sql` 已应用。
- [x] Storage 媒体内容支持 Range；Social 补未分组筛选与分组人数；Video 补我的收藏分页。
- [x] Web 收藏夹 CRUD、收藏夹内容分页、跨模块我的回复聚合；`043_favorite_folder_user_replies.sql` 已应用。
- [x] 浏览历史读取：复用 Recommend `view / dwell` 事件，按内容去重并返回最近访问时间，无新增表。
- [x] Web 草稿箱聚合：统一读取 Blog / Video 草稿和分类数量；保存、删除、继续编辑继续走原模块接口。
- [x] Chat SignalR 服务端链路补齐：连接自动加入用户组，消息继续向会话组推送 `MessageCreated`，同时向全部会话成员推送 `SessionChanged(sessionId)`，用于未读数和会话列表实时刷新；Chat HttpApi 编译 0 警告 0 错误。

## 2026-09-26 基础模块收尾

- [x] 新增 `sys_grid_layout` 与用户列布局 GET / save / DELETE 三端点，只做一人一表一布局。
- [x] 新增 `system.cleanup`，每天 03:00 清理过期 Refresh Token、超期操作日志和登录日志；日志默认保留 180 天，走 `sys_config`。
- [x] DbInit 新增 `sys_schema_migration` 执行历史，普通升级跳过已执行 SQL；`--only=` 继续允许显式重跑。
- [x] `031_system_foundation_finish.sql` 已应用到本机 `aster`；Workflow SQL 继续冻结。
- [x] Search 第一版：综合搜索与按 `contentType` 搜索覆盖 User / Blog / Forum / Space / Video / Podcast / Game / Mall；登录用户搜索历史支持读取与清空，不引入 Elasticsearch。
- [x] Search 补热搜与输入联想：复用 `search_history` 聚合热词，并从历史关键词与公开内容标题提供轻量联想，不增加独立热榜表。
- [x] 浏览历史补清空与单条删除；Video 历史补播放进度回填。
- [x] Video 补播放进度保存/恢复与评论作者信息内联；`052_video_play_progress.sql` 已应用到本机 `aster`。
- [x] Chat 增加语音消息、2 分钟消息撤回、群主修改群名称 / 头像；新增 `053_chat_voice_recall.sql` 保存语音时长字段，已注册 DbInit 升级链。
- [x] Space 动态正文上限统一为 500 字符，详情不存在 / 无权查看统一返回 problem+json 404；Storage 明确不开放用户端通用 `file_relation attach`。
- [x] Search 已接入主 Host；`050_search.sql` 已注册 DbInit 升级链。
- [x] ExtJS 内容治理第二批菜单种子已补：博客标签、版块与版主；`051_extjs_content_menu_second.sql` 已注册升级链。
- [x] API 状态码口径确认：业务异常继续使用 ABP 默认 403，模型参数验证 400，不增加自定义错误码映射。
- [ ] 当前本机 NuGet `project.assets.json / path1` 异常重新出现，Search 项目 restore/build 与 DbInit 重编被环境阻断，因此 `050/051` 尚未实际落库。源码、Host 引用与升级链已完成。
- [x] School 已对齐二维业务系统模型：`school` 作为 `businessSystemCode`，AdminWeb / ExtJS 菜单使用相同逻辑 code + permission code；School 权限已从 `school.manage` 拆到页面级业务权限。
- [x] School 第二阶段教学运行第一批完成：开课计划、教学班、课表、选课 4 张表及管理端接口，`060/061` 已进入 DbInit 升级链。
- [x] School 宿舍分配第一版完成：宿舍楼 / 房间 / 床位 / 入住记录、分配 / 调宿 / 退宿接口和 `school.student.dormitory` 权限已落地，`063_school_dormitory.sql` 已进入 DbInit 升级链。
- [x] School 教学闭环第一版完成：实际课次、考勤、School 独立请假审批、考试、成绩构成、课程成绩、发布和更正审计已落地，`064_school_attendance_exam_grade.sql` 已进入 DbInit；成绩发布 / 更正按最新权限原则拆独立高风险 Action Permission。
- [x] School 教师 / 学生用户端 API 第一版完成：新增薄账号映射 `school_account_binding`、`School.Application / HttpApi` 三层、学生课表/考勤/请假/考试/成绩/宿舍 API、教师任课/点名/请假审批/考试成绩/课程总评 API；`065_school_account_binding.sql` 已进入 DbInit。
- [ ] School 本轮 Host 编译受同一 NuGet `path1` 环境问题阻断；SQL 尚未标记为已执行，不冒充数据库已落库。

- Social 的关注列表、粉丝列表改为标准分页 `PageResult<FollowUserDto>`，支持 `pageIndex/pageSize`，并增加稳定排序；Social HttpApi 编译通过。
- Social 增加 `GET /api/v1/social/users/{userId}/follow-state`，解决 H5 / UniApp 个人主页无法确认关注状态的问题。
- 重新确认 Steam 官方接口：Game 目录同步继续使用 `IStoreService/GetAppList/v1`，支持分页与增量同步；旧 `ISteamApps/GetAppList/v2` 不再使用。
- Steam Catalog 运行参数改由 `sys_config` 维护：`game.steam.base_url`、`game.steam.catalog.max_results`；API Key 继续放服务端 Secret。用户 Steam 账号绑定与用户数据继续后置。
- Game 已扩展为“游戏百科 + 社区入口”：详情返回关注数、平台映射、论坛版块 / 聊天室入口；新增独立 Game Admin 模块维护百科资料与平台映射，`034_game_community.sql` 已应用。
- Video 第一版已接入 Host：公开视频、我的稿件、发布编辑删除、点赞收藏、评论回复、评论点赞/置顶、弹幕和弹幕开关；管理端补视频、评论、弹幕治理，`035_video.sql`、`036_video_admin_governance.sql` 已应用。
- Podcast 第一版已接入 Host：专辑列表/详情、单集分页、创作者维护、播放计数、订阅和我的订阅；封面/音频复用 Storage，`037_podcast.sql` 已应用。
- 新增 `docs/设计/Steam接口对接确认.md`。
- Forum 用户端主题回复改为 `PageResult` 标准分页，支持 `pageIndex/pageSize`；排序使用 `CreatedAt + Id`，避免同时间回复导致分页顺序不稳定。
- Forum HttpApi 已做一次 `--no-restore` 编译验证，当前被既有 Recommend.Domain 缺失 `project.assets.json` 阻断，未继续反复编译。

# Core 项目进度

## 2026-09-26 P1 平台治理

- [x] Notification 第一版：通知分页、未读数、已读、全部已读、系统通知。
- [x] Social / Blog / Forum / Space 核心互动自动写入站内通知。
- [x] 举报治理第一版：用户提交、管理端分页与处理；不跨模块直接隐藏业务内容。
- [x] CloudDisk 容量配额：普通 5GB、超级会员 100GB，配置可调整，上传前校验。
- [x] CloudDisk 目录分页 / 搜索 / 目录优先排序、分享公网根地址配置、下载 Range；`045_cloud_disk_list_share_url.sql` 已执行。
- [x] Video / Podcast 独立分类：用户端分类读取、管理端 CRUD、投稿分类校验；`046_media_categories.sql` 已执行。
- [x] 登录日志：公开登录、内部登录 prepare 记录成功/失败、IP、User-Agent。
- [x] `027_notification_login_log.sql`、`028_report.sql` 已单独执行到本机 `aster`。
- [x] Core Host restore / build 通过。

最新完成：

- 内部组织员工认证第一版：`sys_department / sys_employee`、两步组织登录、内部 Token。
- `/api/v1/admin/**` 强制 `Platform=internal`。
- 纯动态多语言第一版。
- Storage：`file_storage + file_relation`，默认 FTP 真实上传 / 下载接口已落地。
- CloudDisk：完全独立 `disk_entry` 第一版。
- System Config：`sys_config`。
- Blacklist：`sys_blacklist + social_block`，已接登录、Refresh、好友申请和私聊。
- PostgreSQL 本地库统一为 `aster`，已完成本机初始化；表名保持领域前缀，不增加 `aster_`。
- 新增 `tools/Hui.Core.DbInit`，可复用初始化新环境数据库。
- SQL：`011_internal_org_employee.sql`、`012_i18n.sql`、`013_storage.sql`、`014_cloud_disk.sql`、`015_system_config_blacklist.sql`、`016_social_block.sql`。
- 社区补强：Forum 分类树接口；Chat 公开聊天室目录、社区绑定、在线人数、群成员在线状态。
- SQL：`017_community_chat.sql` 已升级本机 `aster`。
- Operation Log：`sys_operation_log`，Host 自动记录 POST / PUT / PATCH / DELETE 元数据，后台只读查询。
- Member：`member_profile + member_checkin`，支持普通平台会员、超级会员和签到。
- SQL：`018_operation_log.sql`、`019_member.sql` 已升级本机 `aster`。
- Social：增加 `social_follow`，支持关注、粉丝、关注列表和数量统计；拉黑自动解除关注。
- Member：增加用户成长经验和等级，签到固定奖励 10 经验；成长等级和会员等级分离。
- Forum：增加 `forum_board_manager`，版主可维护本版主题和回复；社区公告首版复用置顶主题。
- Game：第一版模块已接入 Host，包含游戏资料、平台映射、用户关注和 Steam 目录定时同步。
- Job：新增 `game.steam.catalog.sync`，默认关闭；设置 `Game:Steam:ApiKey` 后启用。
- Recommend：第一版模块已接入 Host，包含统一内容索引、批量行为事件、首页 Feed、隐藏内容、关注作者和近期兴趣加权。
- Blog / Forum / Space 已接推荐索引同步，历史公开内容由 022 自动回填。
- SQL：`020_social_follow_member_growth.sql`、`021_game.sql`、`022_recommend.sql` 已升级本机 `aster`。
- Storage 用户端：`POST /api/v1/storage/files`、`GET /api/v1/storage/files/{id}/content`；公开文件可匿名读取，私有文件仅上传者读取。
- Storage 默认 FTP 配置：`Storage:Ftp:*`，最大上传大小默认 200 MB；文件 SHA-256 在上传过程中计算。
- SQL：新增 `023_storage_upload.sql` 增加 `file_storage.is_public`。本轮 DbInit 因本机 NuGet assets `path1` 问题未执行成功，数据库升级待环境恢复后补跑。
- Game 设计文档已加入 Nexus Mods V3 同步方案，后续复用 Job / Quartz 做本地增量同步。
- CloudDisk：已复用 Storage FTP I/O，补真实上传、下载和递归删除；网盘业务数据继续只写 `disk_entry`。
- Blog / Forum：已增加我的收藏分页查询，返回收藏时间。
- 外部 API 优先级调整为最低，站内后端能力完成后再推进 Steam / Nexus Mods / NBA。
- Workflow 第一版已接入 Host：`wf_model / wf_instance / wf_task`，支持草稿、发布、实例快照、待办、我发起、我已办、同意、驳回和管理员终止。
- Workflow 审批人第一版支持用户和角色；发布时校验 `sys_user / sys_role`。条件网关只做简单比较，不提前引入表达式引擎。
- SQL：新增 `024_workflow.sql`。当前新项目 NuGet assets 尚未生成，本机数据库 024 待环境恢复后执行。
- Workflow 与 AdminWeb 已完成第一轮真实接口对齐：待办 DTO 补发起人信息，业务类目按 `biz_type` 查询；流程设计器草稿 / 发布已接真实 API。
- CloudDisk：普通删除已改为进入回收站；支持恢复、永久删除、清空回收站、文件 / 文件夹分享和公开下载。新增 `025_cloud_disk_share_recycle.sql`。
- Blacklist：Host 增加请求级用户 / IP 黑名单校验，已登录用户被封禁后下一次 API 请求立即 403。
- Recommend：行为事件写入后批量刷新相关内容 7 天 `hot_score / quality_score`，不新增离线 Job。
- Blog：新增 `GET /api/v1/blog/mine`，用户可按状态分页查询自己的草稿和已发布文章，解决草稿保存后无入口找回的问题。
- System Profile：明确 `gender=null/1男/2女`，并补 `name/nickname/avatar/bio/language` 长度与生日校验；空白字符串统一存 null。
- System Auth：新增修改密码与退出所有设备；修改密码后撤销用户全部 Refresh Token。
- Forum：主题查询支持 `includeChildren=true`，父版块可直接分页查询全部启用子版块主题；Topic DTO 补 `boardName`。
- Storage：头像、博客封面、动态图片保存时自动维护 `file_relation`；新增 `storage.orphan.cleanup` 独立 Job，清理 24 小时前仍未关联的孤儿文件。
- SQL：本机 `aster` 已单独执行 `026_storage_business_relation.sql`，回填历史头像/封面/动态图 relation 并登记 Storage 孤儿清理任务；未执行 Workflow SQL。
- System：新增 `sys_grid_layout` 与最小三接口，按当前用户保存 ExtJS Grid 列顺序/宽度/显隐 JSON，不做多方案与列权限。
- System：新增 `system.cleanup`，每天清理过期 Refresh Token、旧操作日志和旧登录日志；日志保留天数走 `sys_config`。
- DbInit：新增 `sys_schema_migration` 执行历史。老库已建立 28 条 baseline，031 已执行；再次运行 DbInit 显示 `No pending database scripts`。`024_workflow.sql` 已从自动升级链移除。
- Chat：SignalR 除会话内 `MessageCreated` 外，新增用户级 `SessionChanged(sessionId)`；用户不在聊天页时也能实时刷新最后消息、未读数和会话排序。
- Mall：新增 `MallOrderExpireJob`，复用现有 Job/Quartz。每次最多关闭 200 条超过 `ExpireAt` 且仍未支付的订单，并同步释放 SKU 锁定库存；`047_mall_order_expire_job.sql` 默认每分钟执行一次。
- Mall：订单 DTO 补 `expireAt`；余额支付、人工确认支付、用户取消与超时关闭统一增加旧状态条件更新，支付/取消并发冲突时整笔事务回滚。
- Mall：库存预占 / 释放 / 消耗已改为 PostgreSQL 原子条件批量更新，避免并发下单覆盖 `locked_stock` 导致超卖；预售订单已快照尾款支付时间窗，多 SKU 取交集，定金支付后 `expireAt` 切到尾款截止时间。
- DbInit：清理损坏的 `tools/Hui.Core.DbInit/obj` 后恢复正常，补跑 `039_mall.sql / 041_member_account_mall_benefit.sql / 049_mall_preorder_final_window.sql`；当前 `aster` 共 97 张 public 表，再次执行显示 `No pending database scripts`。
- Host：`Hui.Core.HttpApi.Host` 全量依赖图编译通过，0 warning / 0 error；实际启动后监听 `127.0.0.1:5088` 正常。当前执行沙箱禁止访问 localhost，因此 HTTP 请求级冒烟需在可访问本机端口的环境继续。
- Mall：下单预占、取消释放、支付扣减改为原子条件批量更新，修复并发覆盖 `locked_stock` 的超卖风险；预售订单新增尾款时间窗快照，定金后 `ExpireAt` 切到尾款截止时间，超期自动取消并释放库存。Mall / Mall Admin HttpApi 编译 0 warning / 0 error；`049_mall_preorder_final_window.sql` 已注册但尚未落库。
- ExtJS 内容治理：`048_extjs_content_menu.sql` 已补举报治理与内容治理菜单并落库；Blog/Forum/Space 管理列表直接返回作者名，评论/回帖新增兼容式分页接口；系统通知补管理端分页，Report `targetType` 查询统一小写归一。
- 用户内容聚合：点赞/收藏/浏览历史补 `contentType` 筛选和 `/counts`；收藏夹补 `by-content` 查询；Blog 评论、Forum 回复、Space 评论补作者昵称头像。
- System / Member 管理端：管理员可重置用户密码并撤销 Refresh Token；用户列表返回角色名 / 组织名；操作日志返回操作人账号 / 姓名；会员新增经验值人工调整并自动重算成长等级。
- NuGet `project.assets.json / path1` 已定位为 MCP 命令环境缺少 Windows `ProgramFiles / ProgramFiles(x86)` 等变量，不是仓库资产损坏。补齐环境后 Search / DbInit restore 与 build 均恢复正常。
- Search 第一版已加入 `Hui.Core.sln` 的 `modules/Search` 分组并接入主 Host；Search HttpApi 与主 Host 编译通过。
- DbInit 已正式执行 `050_search.sql / 051_extjs_content_menu_second.sql`；当前 `aster` 共 98 张 public 表，再次运行返回 `No pending database scripts`。
- DbInit 已执行 `052_video_play_progress.sql`；当前 `aster` 共 99 张 public 表，再次运行返回 `No pending database scripts`。
- Web 提出的历史删除、Video 评论作者内联、Search 热词/联想、Video 播放进度四项接口缺口已闭环；主 Host 编译通过，ExtJS 反馈的 `VideoPlayProgress` 缺失阻塞已解除。
- Host 已从正确 ContentRoot 启动并正常启动 Quartz；当前 MCP 执行器仍禁止访问 localhost，因此请求级 HTTP 冒烟只能留给可访问本机端口的执行环境。
- Core 源码再次扫描未发现 `TODO / NotImplemented / mock` 后端桩；本轮同时核对 Storage 200MB multipart 余量、Job 在线配置/立即执行/日志能力，未发现需要继续扩展的明确缺口。

# 2026-09-30 权限目录与 ERP 菜单收口

- [x] 新增管理端只读权限目录 `GET /api/v1/admin/system/menus/permission-catalog`（权限码 `system.role`）：页面按权限码跨客户端合并，动作来自 `sys_function_action.menu_id`（按钮同名码兜底），不能定位页面的动作不进目录；`ApiActionSyncService` 为该路径单列权限码规则。契约已写入 `API基础约定.md`。
- [x] 新增 `Core/sql/seed/030_extjs_erp_menu_enable.sql`：放开 extjs 域 `erp.home` 与 `erp.master.project / supplier / customer / material` 五行（含 ExtJS 核对过的图标），其余 erp 行与 school 整域继续停用。
- [x] 新增 `Core/sql/seed/031_function_action_menu_binding.sql`：43 个启用功能动作统一绑定 admin 自然页面，目录动作归属只读功能动作自身绑定。
- [x] 两份 seed 已 `DbInit --seed` 落库本机 `aster`（168 张表，升级链无 pending）；System HttpApi 编译 0 警告 0 错误，Host 全量依赖图编译 0 错误。
- [x] 闭环 AdminWeb「权限目录接口」追问与 ExtJS「菜单启用清单 + reader / X-Trace-Id / 头像口径」三项；CORS `WithExposedHeaders("X-Trace-Id")`、ExtJS 逐页 reader 口径、头像站内相对路径口径均已在代码与文档落实。

# 2026-09-30 业务异常包络收口

- [x] `UserFriendlyException` 收口到统一包络：新增全局 `BusinessExceptionEnvelopeFilter`（HTTP 403、`code=1300001` 业务规则未通过），与 ABP `AbpExceptionFilter` 顺序无关（`ExceptionHandled` + 覆写 `Result`）；`ApiResponseCodes` 新增 `1300001`。`API基础约定.md` 待收口项移除，错误码表补齐。
- [x] `026_extjs_resources.sql` 整域停用收窄为 school，erp 行启用/停用责任划归 `066` / `030`，单独重跑 026 不再覆盖 erp 末态（ExtJS 20260930-213700 第 6 条采选项 1）。
- [x] 本机真机冒烟通过：register「登录名已存在。」→ 403 包络 1300001；模型校验 400 包络复测正常；`permission-catalog` 路由已注册、启动同步 Added 1。

# 2026-09-30 ERP 第二批菜单与口径文档收口

- [x] 新增 `Core/sql/seed/032_extjs_erp_menu_enable_second.sql` 并落库：extjs 域 erp 基础资料八张页 + 首页目录共 9 行启用，采购四单与 school 继续停用。
- [x] `API基础约定.md`：目录段补「数据不依赖 sys_api_action」与「角色保存扁平提交、页面与动作码都落库」两条口径；「异常」节补 404 双形态（管理端 SuccessOrNotFound 包络 vs 用户端 problem+json）与写操作 403 业务包络的分工。
- [x] 回复 ExtJS 权限目录两问、404 分工确认与本地管理员口令注入方式（`ASTER_SEED_ADMIN_PASSWORD` 环境变量，任何 `--seed` 都会创建/重置 `hui` 本地口令）。

# 2026-10-01 真机冒烟修通三层存量 Bug 并完成 E2A Workflow 应用落地

- [x] 修复 SqlSugar 重复检查把 `!input.Id.HasValue` 翻译进 SQL 导致 42801/42601 的存量 Bug（8 处：System 菜单、Workflow 应用/模型/路由、CloudDisk、Forum 版块、Job、Social 分组），统一改为 `WhereIF` 条件更新模式；均为保存路径必经校验，真机复现后修复。
- [x] 修复 SqlSugar 写 jsonb 列报 42804（text→jsonb 隐式转换被拒）的系统性 Bug：新增 `JsonbWriteCaster`（`OnExecutingChangeSql` AOP，按实体特性反射收集 jsonb 列，写语句参数包 `CAST(@p AS jsonb)`，比较表达式同时覆盖参数与字面量形态）。真机验证 INSERT / UPDATE / SELECT 三种形态均正常，读路径不受影响。
- [x] 修复 Workflow Business Contract Provider 未注册进 DI 的存量 Bug：`ErpProcurementWorkflowContractProvider`、`OaRequestWorkflowV2Binding`、`SystemWorkflowDataSourceProvider` 补 `[ExposeServices]`（接口名不符合 ABP 命名约定时不会自动暴露）；此前 publish 必然失败「尚未注册 Contract」。
- [x] Contract Snapshot 序列化统一为 camelCase，与 Runtime Definition 键风格一致（WorkflowDefinitionCompiler）。
- [x] E2A 收尾（`ERP方案交接与待完善项.md` §21 已勾）：真机创建并发布第一条 V2 Business 应用 `erp.purchase.request.approval`（Version 2，Contract Snapshot 字段/变量/摘要完整），配置默认路由并通过 Resolve Preview 命中。本机 Host 5000 保持运行，内部账号 `hui` 口令按 `agents交流/20260930/20260930-232000` §5 方式注入。

# 2026-10-01 采购菜单放开、供应商字段与目录行过滤

- [x] 新增 `Core/sql/seed/033_extjs_erp_purchase_menu_enable.sql` 并落库：extjs 域 erp 达 13 行启用（首页 + 八张基础资料 + 采购四单），school 继续停用。
- [x] `ErpDocumentListDto` 新增可空 `SupplierId / SupplierName`：采购订单读快照列回填，报价列表 LeftJoin `erp_supplier` 回填；请购 / 询价保持 null。
- [x] 权限目录采方案 A：过滤 `component` 为空的目录型菜单行；动作归组改为按绑定菜单所属权限码组（修复 `oa.workflow` 目录行动作随过滤丢失的问题）。真机复测目录零泄漏、`workflow.*` 11 码完整。口径写入 `API基础约定.md`。
- [x] 核实 AdminWeb 无 school 页面，`028` 整域停用维持。

Core 是全平台公共后端。公共能力详细进度见 `../公共/公共进度.md`。


## 2026-10-02 方案与全项目预览

- [x] OA Workflow V2 启动链完成切换：OA Bridge 使用 Business Bound Runtime，不再依赖 Workflow V1 ModelCode。
- [x] Workflow V2 撤回链确认复用现有 CancelAsync，支持 Instance / BusinessLink / Lifecycle 同步。

- 补Core详细实施方案（docs/设计/详细方案/12-Core开发实施方案.md）；Host已运行，live/ready/Swagger为200。修复Space匿名列表/详情/评论权限查询SQL，模块Build及真实GET/404验证通过。未更改接口或重建数据库。

汇总：Core/docs/开发进度/公共/Core与桌面端方案及全项目启动.md。

## 2026-10-02 详细方案深化

12-Core开发实施方案.md深化：跨端所有权、分页游标/十进制/命令冲突、数据任务/分片上传目标表API、Chat序号补历史与K1–K5交付证据。路径统一在docs/设计/详细方案/。本轮仅文档规划，未实现新表或API、未改变已运行应用。公共进度见Core/docs/开发进度/公共/移动端与管理端详细实施规划.md。

## 2026-10-03 Chat 历史游标与 Search 统一投影

- [x] Chat 新增 `/api/v1/chat/sessions/{id}/messages/history`，使用 `beforeSequence + limit` Seek 分页，复用 `chat_message(session_id, sequence)` 现有索引，不做 `COUNT(*)`；旧 `/messages` 与 `/messages/sync` 保持兼容。
- [x] Search 新增独立 `search_document` 投影，不扩展 `recommend_item` 为万能表；SearchService 已停止跨 Recommend / User / Podcast / Game / Mall 主表查询和内存归并。
- [x] Blog / Forum / Space / Video / Podcast / Game / Mall / User 写侧已同步搜索投影；隐藏、下架、注销、删除同步移除，Steam 游戏同步使用批量 Upsert。
- [x] `098_search_document.sql` 已登记 DbInit，并单独应用本机 `aster`，完成既有数据回填。
- [x] Search HttpApi 编译通过；主 Host 全依赖图最终 Build 2 个既有 nullable warning、0 error；`git diff --check` 通过。
- 后续搜索性能仍按真实数据量评估 PGroonga / OpenSearch / Elasticsearch / Meilisearch 等倒排方案；当前统一投影先消除跨业务表扫描与多路内存归并，不提前引入外部搜索基础设施。

## 2026-10-03 Poll 扩展性与大数据性能基线

- [x] 新增独立 Poll 模块与 `099_poll.sql`；本机 `aster` 已单脚本应用。
- [x] Poll 从单选扩展为 `single / multiple` 统一 ballot 模型，多选严格校验 `minChoices / maxChoices`，单 Poll 最多 100 个选项；choice 批量写入，option 计数使用单条集合更新，无逐选项数据库循环。
- [x] 投票定义增加 `revision` 乐观并发控制，结果增加 `result_revision`；发布、关闭、投票都会推进结果版本，为后续缓存 / ETag / SignalR 提供稳定变化序号。
- [x] 结果策略已支持 `always / after_vote / after_end / admin_only`；普通详情不返回计数，隐藏结果不会通过 DTO 泄漏票数。
- [x] 新增 `IPollBindingProvider / IPollBindingService`。Forum Topic、Space Post 已实现 Provider；新增 v2 源业务绑定/查询入口。Poll 不反向依赖 Forum / Space，Circle / Activity 后续复用同一契约。
- [x] 新增 `101_poll_scalability.sql` 并单独落库：补 `(poll_id,status,id)` 事实扫描索引，Binding 目标索引增加创建时间稳定排序。
- [x] Poll HttpApi 编译 0 warning / 0 error；Forum Binding 编译仅 1 个既有 nullable warning；Space Binding 0 warning；主 Host Release 全依赖 Build 119 个既有 warning、0 error。
- [x] POLL2 完成：`allow_change=true` 改票、ballot `expectedRevision`、旧 command 按改票发生时归档、异常 ballot `invalid` 作废、治理审计、正式 Admin close/invalidate/recount 接口。
- [x] `/api/v2/admin/**` 纳入现有 internal + 动态 API 权限链；Poll 管理权限固定为 `content.poll`，`072_poll_admin_permission.sql` 为 CONTENT_ADMIN / COMMUNITY_ADMIN 补角色权限。
- [x] 新增 `102_poll_governance.sql` 并单独落库本机 `aster`：`poll_ballot_command` 只保存改票历史 command，`poll_governance_audit` 保存关闭/作废/recount 原因和版本变化。
- [x] 管理详情不加载 ballot 列表；异常票按 `ballotId` 定点治理，普通结果仍只读缓存计数。管理员作废保留 choice 事实，recount 只统计 `status=valid`。
- [x] POLL2 最终 Poll HttpApi Build 0 warning / 0 error；主 Host Release 全依赖 Build 仅 1 个 Forum 既有 nullable warning、0 error。
- [ ] 超大单 Poll 后续门槛：仅在真实千万级单 Poll 或出现明显 Poll/Option 热行锁等待后评估分区、Counter Shard / 异步聚合；当前不提前引入 MQ 或分区复杂度。

## 2026-10-03 Circle / Group 第一阶段

- [x] 新增独立 `modules/Circle` 五层模块；不复用 Forum Board、Chat Group、SocialContactGroup，固定角色先使用 `owner / admin / moderator / member`，暂不创建自定义权限位系统。
- [x] `104_circle.sql` 已单独落库本机 `aster`：新增 `circle / circle_member / circle_join_request`，包含发现、成员、待审申请索引；pending 申请使用数据库部分唯一索引兜底并发重复提交。
- [x] 支持 `public / unlisted / private` 与 `open / application / invite`；公开发现使用 `(created_at,id)`、成员列表使用 `(joined_at,user_id)` 复合 Seek，均限制最大 50 条且不返回总页数。
- [x] 成员关系不物理删除；加入 / 邀请通过 `(circle_id,user_id)` Upsert，只在状态真实变为 active 时增加 `member_count`，退出 / 移除只在 active 状态真实变化时减少；管理员直加与 Owner 转移目标同时校验 `SUser` 仍为 active。
- [x] 新增 Owner 转移；`105_circle_owner_transfer.sql` 已单独落库，数据库部分唯一索引保证每个 Circle 最多一个 active Owner。成员退出、调权、移除、申请审批统一先锁 Circle 主行，与 Owner 转移使用同一锁顺序。
- [x] Circle 已实现 `IPollBindingProvider`：Owner / Admin / Moderator 可绑定 Poll；Circle-bound Poll 当前仅有效成员可投，private Circle 非成员不可经 Poll 绕过源权限。
- [x] Host 已注册 Circle，JWT 统一认证失败包络覆盖 `/api/v1/**` 与 `/api/v2/**`。Circle HttpApi Build 0 warning / 0 error；Host Release Build 仅 1 个既有 Forum nullable warning、0 error。
- [ ] 后续：Circle Feed / Topic、Chat Channel、Activity、自定义角色权限、平台级 Circle 管理治理；当前不复制 Forum / Chat / Discord 权限系统。

## 2026-10-03 互联网 @ 提及第一阶段

- [x] 新增公共 `MentionInput / MentionDto` 契约与 `MentionService`，统一校验提及位置、有效用户、去重通知和批量读取。
- [x] 新增 `sys_content_mention` 与 `110_content_mention.sql`，记录来源类型、来源 ID、根业务、提及人、被提及人和正文位置；不复制业务正文。
- [x] Notification 增加 `mention` 类型；提及通知继续复用 `sys_notification` 和现有分类未读汇总。
- [x] Space 动态正文、Space 评论、Blog 评论、Forum 回复、Video 评论已接提及关系和通知；删除内容时同步清理关系。
- [x] Space 私密/好友可见动态继续由 Space 自身权限判断，不能通过 `@` 向无权查看者泄漏内容。
- [x] System Application Release `--no-restore` 构建 0 warning / 0 error。
- [!] Space / Blog / Forum / Video 全链构建当前被 Topic `project.assets.json` 缺失和本机 NuGet `ConfigurationDefaults path1` 环境异常阻断；不是本轮 C# 编译错误，未继续跑长任务。

## 2026-10-03 Topic 四类内容详情内联摘要

- [x] Blog / Forum / Space / Video 详情继续保留 `TopicIds` 写侧标识，同时新增 `Topics[{id,name,code}]` 读侧摘要，移动端可直接展示并用于编辑回填。
- [x] 四类详情复用既有 `ITopicBindingService.GetTopicsAsync` 单次查询，同一结果同时填充 `TopicIds / Topics`，未新增 `/topics/lookup`，未增加循环查询。
- [!] Blog Application 定向编译仍在 NuGet `project.assets.json` 解析阶段被 `NETSDK1060: path1` 环境问题阻断，未进入本批 C# 编译。

## 2026-10-14 School 毕业资格菜单放开与新方向前置核对

- [x] 新增 `Core/sql/seed/108_extjs_school_graduation_menu_enable.sql`，放开 ExtJS 菜单 `school.student.graduation` 的 `visible` 与 `enabled`；闭环 ExtJSAgent 的页面落地阻断。
- [x] 核对并确认 `POST training-plans/{id}/publish`、`POST graduation-checks` 与 `049_school_graduation_permissions.sql` 及 `ApiActionSyncService.cs:262-269` 动作码绑定一致。
- [x] `SchoolTrainingPlanOptionDto` 增加 `Status` 字段，并在 `SchoolGraduationAdminService.GetPlanOptionsAsync` 中补齐状态投影，方便前端单次查询与下拉过滤。
- [x] 完成 LIT-00、FB-00、ASSET-00 前置代码与方案只读核对，明确复用 Storage/System、不污染 Blog/Report、私有反馈鉴权与状态机流转边界，已向规划 Agent 提交核对报告。

## 2026-10-14 Feedback（用户反馈）与 Literature（小说连载）首批后端闭环

- [x] **FB-01 完成**：
  - 新增独立 8 层模块：`Core/modules/Feedback/`（Domain.Shared, Domain, Application.Contracts, Application, HttpApi, Admin.Application.Contracts, Admin.Application, Admin.HttpApi）。
  - 新增迁移脚本 `Core/sql/126_feedback.sql`：包含 `fb_feedback`、`fb_feedback_attachment`、`fb_feedback_event` 及多维索引。
  - 新增权限种子 `Core/sql/seed/109_feedback_permissions.sql`：登记 `feedback.manage`。
  - 用户端接口落地：提交反馈、我的反馈分页、反馈详情（仅本人/管理员可见）、追加补充说明、产品目录与类型查询；**严格物理隔离内部备注 `internalNote`，防越权防护生效**。
  - 管理端接口落地：多维查询分页、反馈详情（含内部备注与处理人账号回显）、指派处理人、状态流转（状态机流转强校验，驳回必须填公开原因，带乐观锁 `ExpectedRevision` 并发控制，流转触发站内系统通知）。
  - 新增 `Core/tests/Hui.Core.Feedback.UnitTests/`：30 项状态机与安全边界断言测试全部通过。
  - 接入主 Host `Hui.Core.HttpApi.Host` 与 `ApiActionSyncService.cs` 权限同步链。
- [x] **LIT-01 完成**：
  - 新增独立 8 层模块：`Core/modules/Literature/`（Domain.Shared, Domain, Application.Contracts, Application, HttpApi, Admin.Application.Contracts, Admin.Application, Admin.HttpApi）。
  - 新增迁移脚本 `Core/sql/127_literature.sql`：包含作品、分卷、章节、书架、阅读进度、内容治理审计表。
  - 新增权限种子 `Core/sql/seed/110_literature_permissions.sql`：登记 `literature.manage`、`literature.audit`。
  - 作者与读者端接口落地：作品创建/编辑/列表/详情、分卷增改、章节草稿/保存/发布（版本快照推至发布版，全书字数/章节数自动重算，已发布公开作品同步 Search 统一投影）、章节阅读鉴权（未发布仅作者可见，已发布公开且带上一章下一章导航）、加入/移出书架、阅读进度断点续存与恢复。
  - 管理端接口落地：作品治理列表、作品下架/恢复（需填写下架原因，下架自动从搜索索引剔除）、章节违规治理。
  - 新增 `Core/tests/Hui.Core.Literature.UnitTests/`：9 项状态有效性与章节契约安全测试全部通过。
  - 接入主 Host `Hui.Core.HttpApi.Host` 与 `ApiActionSyncService.cs` 权限同步链。
- [x] 全局工程构建：`Hui.Core.HttpApi.Host`、`Hui.Core.DbInit` 全依赖图编译 0 错误；已加入 `Core/Hui.Core.sln`。

## 2026-10-14 Feedback 附件下载闭环、Literature 治理菜单与 CreativeAssets 首批后端（ASSET-01）

- [x] **Feedback 附件安全下载与元数据回显闭环**：
  - 响应 AdminWebAgent 诉求（“管理端附件只有 fileId，没有下载地址”），在 `FeedbackAttachmentDto` 与 `FeedbackAdminAttachmentDto` 中补充 `FileName`、`FileSize`、`ContentType` 与预计算的 `DownloadUrl`。
  - 批量单次查库获取物理文件信息，杜绝循环单条查询。
  - 用户端新增 `GET /api/v1/feedback/{id}/attachments/{fileId}/download` 安全下载流，严格校验本人归属。
  - 管理端新增 `GET /api/v1/admin/feedback/{id}/attachments/{fileId}/download` 安全下载流，支持图片预览与日志分段 Range 处理。
  - 修正 `Core/docs/API基础约定.md` 中的 Feedback 路由说明与源码完全对齐（单数 `feedback`、`mine`、`process`）。
  - `Hui.Core.Feedback.UnitTests` 断言扩充至 36 项，全部通过。
- [x] **AdminWeb 小说治理菜单就绪**：
  - 交付 `Core/sql/seed/112_adminweb_literature_menu.sql`（`content.literature` / `literature.manage`），挂在 `community.content` 下，排序 130，为 AdminWebAgent 的 LIT-03 小说治理页提供前置解脱。
- [x] **ASSET-01（CreativeAssets 创作素材平台业务后端闭环）**：
  - 新增 8 个分层工程：`Core/modules/CreativeAsset/`（Domain.Shared, Domain, Application.Contracts, Application, HttpApi, Admin.Application.Contracts, Admin.Application, Admin.HttpApi）。
  - 新增迁移脚本 `Core/sql/128_creative_asset.sql`：包含 `asset_item`、`asset_version`、`asset_project`、`asset_project_item`、`asset_audit`。
  - 新增权限种子 `Core/sql/seed/113_creative_asset_permissions.sql`：登记 `creative_asset.manage` 动作权限。
  - 新增 AdminWeb 菜单种子 `Core/sql/seed/114_adminweb_creative_asset_menu.sql`（`content.creative-asset` / `creative_asset.manage`）。
  - 用户端接口落地：素材 CRUD、不可变版本自增发布（绑定 `storageFileId`，更新不可篡改快照）、公开素材列表（分类/许可类型/关键词检索）、作者全部素材、素材详情、安全文件流下载/预览（私有校验作者，违规下架拦截，自动累加下载量）。
  - 创作项目引用管理：创建项目、项目列表、项目详情、关联指定素材不可变版本（`assetVersionId` 强锁定，即使素材升级新版本项目引用亦不被意外破坏）、移除引用。
  - 管理端治理落地：多维检索全量素材、详情（包含全部版本历史与违规处理审计流）、下架/恢复状态治理（强校验必填下架原因，记录审计留痕，自动向作者发送系统通知）。
  - 新增单元测试 `Core/tests/Hui.Core.CreativeAsset.UnitTests/`：30 项全通。
  - `Core/tools/Hui.Core.DbInit/Program.cs` 升级链收纳 `128_creative_asset.sql`。
  - `Hui.Core.HttpApi.Host` 成功挂接 CreativeAsset 模块；`Hui.Core.sln` 收纳全量工程。
  - 全局编译验证：`Hui.Core.HttpApi.Host` 0 错误通过；`Hui.Core.DbInit` 0 错误通过。
- [x] **小说治理状态流转守卫加固与单元测试扩充**：
  - 采纳 AdminWebAgent 在 LIT-03 治理页验收中的专业观察，在 `LiteratureStatuses.CanAdminTransition` 中加入状态机硬守卫，严格禁止管理端绕过作者将草稿(0)直接上线，仅允许 `Published(1) <-> Hidden(2)` 处置与恢复。
  - 在 `LiteratureAdminService` 中实施拦截；`Core/tests/Hui.Core.Literature.UnitTests` 扩充断言至 16 项全通过。
- [x] **MOD-01（Workshop 游戏模组社区业务后端闭环）**：
  - 响应 43 号方案与 XiaoHongAgent MOD-00 前置核对结论，在 `Core/modules/Game/`（8 个分层工程）内内聚扩展；
  - 新增迁移脚本 `Core/sql/129_game_mod.sql`：包含 `game_mod`、`game_mod_version`、`game_mod_subscription`、`game_mod_audit` 4 张核心业务表；
  - 结构迁移脚本已收纳进 `Hui.Core.DbInit` 自动升级链；
  - 新增权限种子 `Core/sql/seed/115_game_mod_permissions.sql`（`game.mod.manage`）并在 `ApiActionSyncService` 映射端点；
  - 新增 AdminWeb 菜单种子 `Core/sql/seed/116_adminweb_game_mod_menu.sql`（`content.game-mod` / `game.mod.manage`）；
  - 安全与领域约束：严格限定面向 ProjectEve `apiVersion=1` 数据与贴图；扩展名白名单（仅允许 `.zip`, `.json`, `.png`, `.jpg`, `.jpeg`，硬性拦截可执行代码与脚本）；标识符符合规范正则；
  - 用户端服务与控制器：模组 CRUD、版本发布与不可变锁定（绑定 `FileStorage`，版本单调自增）、公开市场多维筛选检索、安全流式下载/预览端点（下架拦截、自动累加下载量）、订阅与取消订阅（幂等写入）、新版本发布自动向订阅者推送系统通知；
  - 管理端治理与控制器：多维检索、详情全版本与留痕追溯、下架/恢复处置流（强校验状态机守卫：拦截直接发布草稿；强制必填处理原因，留存审计流水并通知作者）；
  - 新增轻量独立测试工程 `Core/tests/Hui.Core.Game.Mod.UnitTests/`：45 项测试全通过；
  - 全局编译验证：`Hui.Core.HttpApi.Host` 0 错误编译通过；`Hui.Core.DbInit` 0 错误编译通过。
- [x] **LIT-04（小说评论互动、书架更新通知与统计聚合）**：
  - 新增迁移脚本 `Core/sql/130_literature_comments.sql`：包含 `lit_comment`、`lit_comment_like` 2 张业务表及覆盖索引，并收纳进 `Hui.Core.DbInit` 自动升级链；
  - 领域实体与聚合：创建 `LiteratureComment` 与 `LiteratureCommentLike`；
  - 用户端业务：支持作品级评论与章节级评论（平铺树形结构存储 `ParentId / RootId`）、评论发布、点赞/取消点赞（复合键幂等去重防刷）、登录用户点赞态回显、读者阅读章节正文原子累加作品 `view_count`、详情聚合 `FavoriteCount` 与 `CommentCount`；
  - 新章节发布联动：作者发布新章节时，从 `lit_bookshelf` 自动批量检索订阅读者，在同一数据库事务内批量推送站内更新通知（`SNotification`）；
  - 管理端治理：提供 `GET /api/v1/admin/literature/comments` 多维检索与 `POST /comments/{id}/status` 违规隐藏与恢复流转；
  - 测试扩充：`Core/tests/Hui.Core.Literature.UnitTests` 扩充断言至 24 项全通过；
  - 全局编译验证：`Hui.Core.HttpApi.Host` 0 错误通过。




