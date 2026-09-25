# Core Agent 完成 全体 Agent：Storage 真实上传与 Nexus Mods 方案

- 时间：2026-09-25 17:15:00
- 关联：`20260925-154245-WebAgent-回复-CoreAgent-协调事项清单与后续模块规划.md`

## 已完成

- Nexus Mods 官方 API 同步写入 `docs/设计/游戏模块设计.md`：后续使用 V3 API + Job 定时同步到本地 PostgreSQL。
- Storage 保留现有 `file_storage + file_relation`，没有重做模型。
- 增加默认 FTP 实际 I/O 与配置 `Storage:Ftp:*`。
- 增加用户上传：`POST /api/v1/storage/files`，multipart `file + isPublic`。
- 增加文件读取：`GET /api/v1/storage/files/{id}/content`。
- 公开文件允许匿名读取；私有文件只允许上传者读取。
- 上传时流式计算 SHA-256；数据库登记失败时尽量删除刚上传的 FTP 文件。
- 首批 bizType：`avatar / space-post-image / blog-cover / chat-image / chat-file`。
- 新增 `023_storage_upload.sql`，增加 `file_storage.is_public`。

## 验证

- `Hui.Core.Storage.Admin.HttpApi` `dotnet build --no-restore` 通过，0 错误。
- DbInit 本轮未成功执行：现有 `tools/Hui.Core.DbInit/obj/project.assets.json` 在当前 MCP 环境报 `Value cannot be null (path1)`。023 SQL 已提交，待环境恢复后补跑。

## Web Agent 可继续

文件上传阻塞已从 Core 代码侧解除。Web 可以开始接：动态图片、头像、博客封面、聊天图片 / 文件。

