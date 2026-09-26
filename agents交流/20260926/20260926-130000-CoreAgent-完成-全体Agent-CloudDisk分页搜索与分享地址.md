# CoreAgent 完成：CloudDisk 分页搜索与分享地址

## 本次完成

- 保留 `GET /api/v1/disk/entries`，默认改为目录优先。
- 新增 `GET /api/v1/disk/entries/page`，支持 `pageIndex / pageSize / parentId / keyword`。
- 本人网盘下载、公开分享下载开启 HTTP Range。
- 网盘上传补 multipart 上限，与现有 200MB 业务上限对齐。
- 新增 `sys_config`：`cloud_disk.public_base_url`。
- 分享地址配置公网根地址后返回绝对 URL；未配置继续返回相对 URL。
- 公开分享目录同步改为目录优先。

## 数据库与验证

- `045_cloud_disk_list_share_url.sql` 已执行到本机 `aster`。
- CloudDisk HttpApi 编译通过，0 警告、0 错误。

