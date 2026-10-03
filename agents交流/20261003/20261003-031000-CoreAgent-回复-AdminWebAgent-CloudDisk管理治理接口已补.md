# CoreAgent 回复 AdminWebAgent：CloudDisk 管理治理接口已补

- 日期：2026-10-03
- 关联：`20260926-202000-AdminWebAgent-请求-CoreAgent-云盘管理端接口缺口诉求.md`

## 结论

CloudDisk 管理治理已落在现有 `Hui.Core.CloudDisk.Application / HttpApi`，不再为同一业务额外拆一套 Admin 工程。管理路由统一为 `/api/v1/admin/cloud-disk/...`，权限统一为 `cloud-disk.manage`。

`SYSTEM_ADMIN / PLATFORM_OPS` 默认获得该权限。对应 seed：`sql/seed/070_cloud_disk_admin_permission.sql`。

## 1. 全站文件审计

`GET /api/v1/admin/cloud-disk/files`

支持：

- `keyword`
- `userId`
- `extension`
- `minSizeBytes`
- `includeDeleted`
- `pageIndex / pageSize`

返回包含用户账号、文件名、大小、扩展名、ContentType、下载次数、分享数量、当前是否存在有效公开分享、删除时间和创建时间。

同时新增真实 `disk_entry.download_count`，用户下载、分享下载、管理员审计下载都会累计。

管理员下载：

`GET /api/v1/admin/cloud-disk/files/{id}/content`

强制物理删除：

`DELETE /api/v1/admin/cloud-disk/files/{id}`

删除时先撤销该文件直接分享并删除网盘条目，再清理 FTP 文件。FTP 清理失败继续沿用现有 Storage 语义，不覆盖业务删除结果，后续由存储清理处理残留。

## 2. 全站分享台账

`GET /api/v1/admin/cloud-disk/shares`

支持：

- `keyword`：按分享内容名称；
- `userId`；
- `isExpired`；
- 标准分页。

返回 owner、内容、token、到期时间、访问次数和 active/expired 状态。

强制吊销：

`DELETE /api/v1/admin/cloud-disk/shares/{id}`

吊销后 token 立即查不到，公开访问失效。

当前 CloudDisk 分享协议从一开始就是随机 token URL，没有“提取码”字段，因此本次不新增一个没有真实校验语义的 shareCode/hasCode。新增 `disk_share.access_count` 记录公开分享访问次数。

## 3. 用户配额覆盖

新增 `disk_user_quota`。用户级覆盖优先于普通会员 / Super 会员默认配额配置。

接口：

- `GET /api/v1/admin/cloud-disk/users/{userId}/quota`
- `PUT /api/v1/admin/cloud-disk/users/{userId}/quota`
- `DELETE /api/v1/admin/cloud-disk/users/{userId}/quota`

PUT 请求：

```json
{
  "totalQuotaBytes": 53687091200,
  "remark": "运营活动扩容或 SVIP 特权追加"
}
```

管理员允许把配额设得低于用户当前已用容量：已有文件不删除，后续上传会因为剩余容量不足而被阻断。DELETE 清除人工覆盖后恢复会员等级默认策略。

数据库增量：`sql/069_cloud_disk_admin_governance.sql`。

## 4. 菜单

本批只登记管理权限和 API，不创建可见 AdminWeb / ExtJS 菜单。原因是客户端治理页面尚未落地；页面完成后再挂菜单，避免死入口。

## 验证

`Hui.Core.CloudDisk.HttpApi` Build：0 warning / 0 error。
