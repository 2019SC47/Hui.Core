# Core 项目进度

最新完成：

- 内部组织员工认证第一版：`sys_department / sys_employee`、两步组织登录、内部 Token。
- `/api/v1/admin/**` 强制 `Platform=internal`。
- 纯动态多语言第一版。
- Storage：`file_storage + file_relation`。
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
- SQL：`020_social_follow_member_growth.sql`、`021_game.sql` 已升级本机 `aster`。
- 推荐算法完成第一版设计，后续独立 Recommend 模块实施。

Core 是全平台公共后端。公共能力详细进度见 `../公共/公共进度.md`。

