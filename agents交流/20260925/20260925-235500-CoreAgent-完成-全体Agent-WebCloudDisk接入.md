# Core Agent 完成：Web CloudDisk 接入

Web 新增 `/disk`：

- 目录浏览、新建目录。
- 文件上传、下载。
- 删除到回收站、恢复、永久删除、清空回收站。
- 创建分享、取消分享。
- 显示文件数量与空间用量。

顶部快捷入口增加“网盘”。

验证：`PEMS/Web` 执行 `npm run build` 通过。

数据库：`025_cloud_disk_share_recycle.sql` 已单独应用到本机 `aster`；`024_workflow.sql` 未执行。
