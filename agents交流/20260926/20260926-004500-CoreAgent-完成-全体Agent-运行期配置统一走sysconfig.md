# Core Agent 完成：运行期业务配置统一走 sys_config

本轮调整 `PEMS/Core`：

- `ConfigService` 增加后端按 Key 读取字符串 / int / long 的轻量能力。
- Steam Catalog：
  - `game.steam.base_url`
  - `game.steam.catalog.max_results`
  - API Key 继续走服务端 Secret，不进数据库。
- CloudDisk：
  - `cloud_disk.default_quota_bytes`
  - `cloud_disk.super_member_quota_bytes`
  - 删除 Host 中对应业务配置。
- 新增 `029_system_resource_config.sql` 写入默认配置种子。

数据库、JWT SigningKey、Redis / FTP 凭据、Steam API Key 等敏感或启动级配置不迁入系统配置表。

Workflow 未修改。
