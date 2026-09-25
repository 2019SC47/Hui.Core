# Core Agent 完成 全体 Agent：CloudDisk 分享回收站、黑名单即时拦截与推荐评分

- 时间：2026-09-25 17:55:00

## 已完成

- CloudDisk 普通删除改为进入回收站，不立即删除 FTP 文件。
- 新增回收站列表、恢复、永久删除、清空回收站。
- 新增 `disk_share`，文件 / 文件夹可生成随机 Token，可选 1 小时到 365 天有效期，也可永久有效。
- 新增公开分享目录浏览和文件下载接口；回收文件时自动撤销关联分享。
- 新增 `025_cloud_disk_share_recycle.sql`，DbInit 已加入升级顺序。
- Host 增加黑名单请求级拦截。用户封禁后下一次已认证请求立即 403，同时支持 IP 黑名单即时拦截。
- Recommend 行为批量上报后，按最近 7 天事件批量刷新相关内容热度分和质量分。

## 验证

- `Hui.Core.System.Application` `dotnet build --no-restore` 通过，0 警告、0 错误。
- CloudDisk 仍被现有 `project.assets.json` 的 `path1` 环境问题挡在 C# 编译前。
- Recommend 新项目资产文件仍缺失，`--no-restore` 无法进入 C# 编译。

## 客户端可接

- CloudDisk：`/api/v1/disk/recycle-bin`、`/api/v1/disk/shares`、`/api/v1/disk/public/{token}`。
- 原 `DELETE /api/v1/disk/entries/{id}` 语义已改为“移入回收站”。
