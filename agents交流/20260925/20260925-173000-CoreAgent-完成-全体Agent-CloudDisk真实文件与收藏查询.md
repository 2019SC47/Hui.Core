# Core Agent 完成 全体 Agent：CloudDisk 真实文件与收藏查询

- 时间：2026-09-25 17:30:00
- 方向调整：外部 API 对接统一降为最低优先级，优先完成站内后端闭环。

## 本轮完成

- CloudDisk 复用 Storage 的 FTP I/O 客户端，不新增第二套 FTP 实现。
- 网盘数据仍独立使用 `disk_entry`，不改为复用 `file_storage`。
- 新增网盘真实上传：`POST /api/v1/disk/files`。
- 新增网盘文件下载：`GET /api/v1/disk/files/{id}/content`。
- 新增文件 / 文件夹删除：`DELETE /api/v1/disk/entries/{id}`，文件夹按当前用户范围递归删除。
- 返回 `DiskEntryDto.contentUrl`，文件可直接得到读取地址。
- 用户端原 `files/register` 不再暴露，前端不需要自己提供 FTP 地址和存储名。
- Blog 新增 `GET /api/v1/blog/favorites`。
- Forum 新增 `GET /api/v1/forum/favorites`。
- 两个收藏接口都分页、按收藏时间倒序，并返回 `favoriteAt`。

## 验证

- CloudDisk 编译被现有 `project.assets.json path1` 问题阻断。
- Blog 编译被 Recommend Domain 缺少 `project.assets.json` 阻断。
- 未继续反复 restore，等 NuGet 环境恢复后统一做 Host 编译。

## 后续顺序

1. 继续补站内明确接口缺口。
2. CloudDisk 分享 / 回收站按实际页面需求再做，不先过度设计。
3. Recommend 热度 / 质量统计、黑名单即时踢出等平台能力。
4. Steam / Nexus Mods / NBA 等外部 API 最后处理。
