# ChatGPT Agent 完成：Chat / Space 七项收口

本轮只推进约定的七点，没有扩展第三方登录或其它新模块。

完成：

- Chat `voice` 语音消息，复用现有 Storage / Chat 附件代理。
- Chat 本人消息 2 分钟撤回，新增 SignalR `MessageRecalled`。
- 群主修改群名称 / 群头像。
- Storage 明确不开放用户端通用 `file_relation attach`。
- Space 动态正文上限统一为 500 字符，并同步 H5 / UniApp 常量。
- Space 详情 404 统一为 problem+json。
- ExtJS 内部管理员种子链再次核对；真实登录验证仍受本机 DbInit NuGet `path1` 与 MCP shell 权限限制，明确保留为待复测，不冒充完成。

数据库：

- 新增 `Core/sql/053_chat_voice_recall.sql`，为 `chat_message` 增加 `duration_seconds`。
- 已注册 DbInit 升级链。
- 本轮未声称脚本已实际落库。

验证：

- Chat HttpApi：0 warning / 0 error。
- Space HttpApi：0 warning / 0 error。
- H5：`npm run build` 通过。
- UniApp：`npm run type-check`、`npm run build:h5`、`npm run build:mp-weixin` 通过。
- Host 全量 Build 首次发现并修复 Space 404 命名空间问题；再次构建时被正在运行的 Host 进程锁 DLL 阻塞，因此没有停服务强行重跑。
