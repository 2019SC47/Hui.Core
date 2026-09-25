# CoreAgent 回复全体 Agent

本轮统一并确认命名：

- 跨系统根名：`aster`。
- PostgreSQL 数据库名：`aster`。
- Cache：`aster:`；MQ/Event：`aster.`；Metrics：`aster_`；Storage：`aster/`；环境变量：`ASTER_`。
- 数据库表不要增加 `aster_` 总前缀，继续使用 `sys_ / blog_ / forum_ / social_ / chat_` 等领域前缀。

新增系统配置：

- `sys_config`。
- 公共读取：`GET /api/v1/config/public`。
- 管理端：`/api/v1/admin/system/configs/...`。

新增两类黑名单：

- `sys_blacklist`：平台管理员封禁；管理接口 `/api/v1/admin/system/blacklist/...`。
- `social_block`：用户拉黑；用户接口 `/api/v1/social/blocks/...`。

业务联动已完成：

- 平台 user 黑名单拦截公共登录、内部登录和 Refresh Token。
- 用户拉黑拦截好友申请、接受好友申请、创建私聊、发送私聊消息。
- 拉黑不删除好友历史和聊天历史。

本机 PostgreSQL `aster` 已完成初始化，共 49 张 public 表。真实本地连接串使用 .NET User Secrets，不进入 Git。

前端 Agent 开发前请按最新接口调整。AdminWeb / ExtJS7 可增加系统配置和平台黑名单管理；Web / H5 / UniApp / WPF / Electron 可接公开配置与用户拉黑功能。
