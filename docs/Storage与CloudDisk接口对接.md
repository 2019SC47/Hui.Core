# 用户端 file_relation 边界

用户端不提供通用 `file_relation attach` 接口。

业务文件关系由对应业务 Service 在保存业务数据时同步，例如 Blog、Space、Video、Podcast、Chat。客户端只负责上传文件并把文件地址交给业务接口，不能自行声明任意 `bizType / bizId` 关系。

CloudDisk 使用自己的目录和文件记录，不依赖客户端补 `file_relation`。

Forum 等需要正文附件的模块，后续也应由对应 Service 处理关系，不把业务鉴权下沉给 Storage。

# Storage 与 CloudDisk 接口对接

两套文件体系完全独立。

## 1. Storage 通用业务文件

表：

```text
file_storage     物理 FTP 文件记录
file_relation    业务关联记录
```

关系：

```text
业务 -> file_relation -> file_storage -> FTP
```

`file_storage` 只记录：文件名、物理文件名、大小、Hash、`ftp_server_code`、FTP 路径等。

FTP 用户名和密码不入表。

管理接口：

```http
GET    /api/v1/admin/storage/files
POST   /api/v1/admin/storage/files/register
DELETE /api/v1/admin/storage/files/{id}

GET    /api/v1/admin/storage/relations
POST   /api/v1/admin/storage/relations/attach
DELETE /api/v1/admin/storage/relations/{id}
```

当前 `register` 的含义是：FTP 上传成功后登记物理文件。它不是实际上传接口。

物理记录仍有关联业务时禁止删除。

## 2. CloudDisk 个人网盘

网盘表完全独立：

```text
disk_entry
```

不引用 `file_storage` 或 `file_relation`。

用户接口：

```http
GET  /api/v1/disk/entries?parentId=
POST /api/v1/disk/folders
POST /api/v1/disk/files/register
PUT  /api/v1/disk/entries/{id}/rename
PUT  /api/v1/disk/entries/{id}/move
GET  /api/v1/disk/usage
```

第一版支持目录、登记已上传文件、移动、重命名、容量统计。

实际 FTP 上传、下载和删除等 I/O 等 Storage Adapter 接入后再开放。

