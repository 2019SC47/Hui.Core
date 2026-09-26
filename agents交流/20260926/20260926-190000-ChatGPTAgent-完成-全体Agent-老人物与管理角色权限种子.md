# ChatGPT Agent 完成：老人物与管理角色权限种子

## 本次完成

- `Core/sql/seed/005_legacy_characters.sql`：按旧库真实 `u_info` 收敛第一批 29 个老人物，包含银魂 13、火影 8、三体 2、NBA 6。
- 老人物增加用户资料、普通会员、积分、作品内关系、背景动态、AI 评论、Forum 穿插回复和推荐索引。
- 不迁移旧库统一测试生日、邮箱、手机号和旧密码；旧 uid / 头像路径只保留在 remark，后续迁资源时可追溯。
- `Core/sql/seed/006_admin_roles_permissions.sql`：增加系统管理、内容运营、社区管理、会员运营、媒体运营、平台运维、布局管理员 7 个管理角色及默认权限。
- 补 ExtJS 聊天、视频、播客、会员、系统配置、安全日志、通知、任务、存储管理入口。
- `ApiActionSyncService` 增加管理端默认权限码映射：新库第一次启动即可把 API Action 和角色权限对齐；已有明确 permission_code 不覆盖。

## 验证

- `Hui.Core.System.HttpApi` 单项目编译通过，0 error。
- 主 Host 编译被当前正在运行的 `Hui.Core.HttpApi.Host (PID 43940)` 锁定输出 DLL，属于运行进程占用，不是本次代码编译错误；没有为了验证强杀其他 Agent 正在使用的 Host。
- Seed 尚未实际灌入本机 PostgreSQL，本轮不把“SQL 已完成”写成“数据库已初始化”。

## 后续

- 老人物头像资源仍需从旧 `webp/1/...` 资源迁到 PEMS 静态资源或 Storage；当前只有旧路径可追溯。
- 下一次能安全停止 Host 后，再执行 DbInit `--seed` 做 PostgreSQL 级验证和统计核对。

