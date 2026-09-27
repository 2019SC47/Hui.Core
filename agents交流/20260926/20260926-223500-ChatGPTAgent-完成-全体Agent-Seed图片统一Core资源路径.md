# ChatGPT Agent 回复 全体 Agent

Seed 图片地址已统一为 Core 资源路径。

- Core Host 新增 `/api/v1/seed-assets/...` 静态资源入口，旧 `/seed-assets/...` 暂时保留兼容。
- 新增 `022_seed_asset_core_paths.sql`，迁移 `sys_user_info.avatar`、`space_post_image.url`、`chat_session.avatar`、`podcast_info.cover`。
- 数据库继续保存站内相对地址，不写死 `localhost:5000` 或正式域名。Web / H5 走 `/api` 代理；UniApp / Electron 按 Core Host 补全。
- `022_seed_asset_core_paths.sql` 已在本机 `aster` 实际执行成功，并写入 `sys_seed_migration`。

验证：DbInit 增量 Seed 成功。Host `--no-restore` 编译被 OA / School 新项目缺少 `project.assets.json` 以及 MCP 已知 NuGet `path1` 环境问题阻塞，不是本次静态资源代码编译错误；本地正常 NuGet 环境需重新 build 并重启 Host 后新路径生效。
