# DocumentPlatform 详细方案

> 2026-10-03，设计版。DocumentPlatform 定位为 PEMS 统一文档处理与文件交付平台。它在 Storage 之上提供文档版本、预览、批注、签章、转换，同时承接单文件下载、多文件下载、断点续传、异步打包、下载缓存和下载任务管理，形成下载中心第一版。

## 1. 定位

DocumentPlatform 不替代 Storage。

```text
Storage
├── 文件字节
├── 存储位置
├── 私有/公开访问
└── HTTP Range 基础读取

DocumentPlatform
├── 文档对象与版本
├── PDF/Office 预览
├── 批注/图章/签章
├── 页面操作/合并拆分/转换
└── Download Center
    ├── 单文件下载
    ├── 多文件下载
    ├── 下载任务
    ├── 异步打包
    ├── HTTP Range 断点续传
    ├── 下载缓存
    ├── 下载票据
    └── 下载日志
```

核心原则：

1. Storage 管“文件在哪里”，DocumentPlatform 管“如何预览、处理和交付”。
2. 业务模块只提交有权访问的文件引用，不把 FTP 地址、磁盘路径、任意 URL 直接交给客户端。
3. 单文件和打包文件最终都通过统一下载资源协议交付。
4. 断点续传基于标准 HTTP Range，不自定义分片下载协议。
5. 多文件第一版优先“异步生成不可变打包产物 + Range 下载”，不把动态流式 ZIP 作为主方案。
6. 下载任务持久化，浏览器关闭后任务继续，重新进入可以继续下载。
7. 打包产物可按文件清单指纹缓存复用，但源文件版本变化后必须失效。
8. 文档版本不可变；正式签章、页面修改、合并拆分生成新版本，不覆盖原文件。
9. 下载中心不拥有 ERP/OA/School 等业务权限，创建任务前必须经过源业务授权。
10. 首版保持模块化单体；CPU/IO 重任务明显影响 API 后再拆 DocumentWorker。

## 2. 与 ERP_A 下载方案的迁移关系

ERP_A 已验证过的核心能力应保留：

- 单文件 / 多文件；
- 下载前准备任务；
- HTTP Range；
- 下载队列；
- 按源地址/修改时间/大小缓存；
- 文件数量和总大小统计；
- 下载页面；
- 浏览器 Token 下载。

PEMS 不复制 ERP_A 的页面和类名，而是抽象成统一 Download Center：

```text
业务模块
   ↓
创建下载任务
   ↓
DocumentPlatform
   ├── 权限确认
   ├── 文件清单快照
   ├── 单文件直接准备
   └── 多文件异步打包
           ↓
       下载资源 Ready
           ↓
       Download Ticket
           ↓
      HTTP Range 下载
```

旧系统按“地址 + 修改时间 + 大小”判断缓存有效性的思路保留，但 PEMS 内部 Storage 文件优先使用更稳定的 `fileId + version/hash + size` 指纹。

## 3. 平台边界

### 3.1 Storage 继续负责

- 原始文件字节；
- 文件元数据；
- 文件存储 Provider；
- 私有/公开基础授权；
- Range 读取能力；
- 对象存储/FTP/本地等底层存储差异。

### 3.2 DocumentPlatform 负责

- Document / DocumentVersion；
- Preview；
- Annotation；
- Stamp / Signature；
- Page Operation；
- Merge / Split；
- Office → PDF；
- Thumbnail；
- Download Center；
- 下载任务、打包任务、下载票据、交付缓存和审计。

### 3.3 业务模块负责

ERP、OA、School、Partner 等继续决定：

- 当前用户是否能查看该业务对象；
- 哪些附件允许下载；
- 文件显示名称；
- 是否允许外部 Partner 下载；
- 是否允许批量导出。

DocumentPlatform 不接受客户端传任意 `fileIds` 后自行猜业务权限。

建议源业务通过代码注册 `IDocumentAccessProvider / IDownloadSourceProvider`，或由业务 Application Service 在授权后生成受控文件清单。

## 4. 总体架构

```text
Web / ExtJS / AdminWeb / UniAppWork / PartnerPortal
                         │
                         ▼
                Business Application
                         │
                  权限过滤文件清单
                         │
                         ▼
                 DocumentPlatform
        ┌────────────────┼─────────────────┐
        ▼                ▼                 ▼
   Document Core    Download Center   Processing Queue
   Version/Preview  Task/Ticket       Merge/Zip/PDF/OCR
        │                │                 │
        └────────────────┴────────┬────────┘
                                 ▼
                              Storage
                                 │
                         File / Package Artifact
```

第一阶段可以仍在 Core 内实现 `Document` 模块。

出现以下任一条件后再拆 Worker：

- 大量 Office 转 PDF；
- 大 PDF 合成明显占用 API CPU；
- 大量多文件打包任务；
- OCR；
- 下载准备队列需要单独并发控制；
- API Host 内存/IO 被长任务影响。

## 5. 文档版本模型

推荐：不可变版本 + 结构化批注 + 正式输出生成新版本。

```text
Document
├── Version 1 原文件
│   └── Annotation Set 1
├── Version 2 页面旋转/删除后生成
│   └── Annotation Set 2
└── Version 3 正式签章/扁平化归档
```

原则：

- 不覆盖旧版本；
- 普通批注可以继续编辑；
- 正式归档版本冻结；
- 签章、页面删除、合并、拆分等产生新的文件版本；
- Storage FileId 只是版本对应的字节载体。

## 6. Download Center 定位

下载中心不是简单的 `File()` Controller。

它解决：

- 大文件稳定下载；
- 单文件断点续传；
- 多文件统一打包；
- 大批量附件准备；
- 浏览器关闭后继续任务；
- 下载准备进度；
- 下载缓存复用；
- 临时下载票据；
- 下载记录与失败定位。

第一阶段目标：

```text
创建任务
→ 准备文件
→ 多文件打包
→ Ready
→ 获取下载票据
→ HTTP Range 下载
```

## 7. 下载类型

### 7.1 单文件

对于已经存在于 Storage 的普通文件，不强制复制文件。

```text
DownloadTask
  ↓
DownloadItem
  ↓
Storage File
  ↓
Range
```

任务仍然可以记录文件名、大小、版本指纹和权限快照，方便统一下载中心展示。

对于特别简单的公开小文件，仍允许业务直接使用现有 Storage content API，不强制所有读取都创建任务。

### 7.2 多文件

第一版：异步生成打包产物。

```text
File A
File B
File C
   ↓
Package Task
   ↓
ZIP Artifact
   ↓
Storage
   ↓
HTTP Range
```

理由：

- 可断点续传；
- 可复用缓存；
- 可计算 Content-Length；
- 可提供稳定 ETag；
- 浏览器关闭后不丢打包结果；
- 失败可定位到具体文件；
- 下载和打包解耦。

第一版不把“边压缩边输出 ZIP”作为主路径。动态 ZIP 在中途断开后很难保证标准 Range 恢复和稳定缓存。

### 7.3 大量文件

文件数量或总大小超过同步阈值时直接进入异步队列。

阈值配置化，例如：

- 文件数；
- 总字节数；
- 单文件最大允许值；
- 最大打包任务大小；
- 单用户并发准备任务数。

不要把阈值写死到客户端。

## 8. HTTP Range 与断点续传

下载资源必须支持标准 HTTP：

```text
Accept-Ranges: bytes
Range: bytes=...
206 Partial Content
Content-Range
Content-Length
ETag
Last-Modified
If-Range
```

客户端不需要实现私有分片协议。

对于同一下载资源：

- Artifact 不变时 ETag 不变；
- Artifact 更新后 ETag 必须变化；
- `If-Range` 不匹配时回完整新资源；
- Range 非法时按标准返回 416。

PEMS 已有 Storage / CloudDisk Range 能力，DocumentPlatform 应复用底层读取能力，不重新实现第二套字节读取器。

## 9. 下载任务模型

建议第一阶段：

```text
document_download_task
document_download_item
document_download_artifact
document_download_ticket
document_download_event
```

### 9.1 document_download_task

核心字段建议：

- id uuid PK；
- owner_user_id uuid NOT NULL；
- org_id uuid NULL；
- business_system varchar(40) NOT NULL；
- business_type varchar(60) NULL；
- business_id uuid NULL；
- mode varchar(20)：single/package；
- name varchar(300)；
- status varchar(20)：pending/preparing/ready/failed/expired/cancelled；
- item_count integer；
- total_size bigint；
- prepared_size bigint；
- artifact_id uuid NULL；
- error_code varchar(80) NULL；
- error_message varchar(1000) NULL；
- expires_at timestamptz NULL；
- created_at / ready_at / updated_at。

任务是用户可见对象，可以在“下载中心”查看。

### 9.2 document_download_item

保存创建任务时的文件快照：

- task_id；
- line_no；
- source_type；
- source_id；
- source_version；
- storage_file_id；
- display_name；
- relative_path NULL；
- size；
- content_hash NULL；
- source_modified_at NULL；
- status；
- error_message NULL。

关键点：任务创建完成后使用快照，不在打包过程中反复重新解释业务列表。

### 9.3 document_download_artifact

表示最终可下载资源：

- id；
- task_id NULL；
- artifact_type：source/package/generated_document；
- storage_file_id；
- file_name；
- content_type；
- size；
- etag；
- manifest_hash NULL；
- expires_at NULL；
- created_at。

### 9.4 document_download_ticket

短期访问票据：

- id / token_hash；
- artifact_id；
- user_id / subject_type / subject_id；
- expires_at；
- revoked_at NULL；
- created_at。

数据库只保存 Token Hash，不保存明文 Token。

Ticket 只代表“当前已授权的下载资源”，不能用它访问其它文件。

### 9.5 document_download_event

记录关键生命周期：

```text
created
prepare_started
item_prepared
package_created
ready
download_started
download_resumed
client_completed
failed
expired
cancelled
```

不要为每个 HTTP Range 请求都写一条高成本数据库日志。Range 请求可以走访问日志/指标，业务事件只记关键节点。

## 10. 下载缓存

### 10.1 单文件

Storage 原文件直接作为 Artifact 时无需再缓存一份字节。

### 10.2 打包缓存

对文件清单计算 `manifest_hash`。

哈希输入应包含稳定源信息：

```text
source_type
source_id
source_version / hash / modifiedAt
size
relative_path
display_name
package_format
```

清单排序后计算 Hash。

相同 manifest 且缓存 Artifact 未过期时：

```text
新任务
→ 复用已有 ZIP Artifact
→ 直接 Ready
```

源文件版本、大小、Hash、修改时间任一变化，生成不同 manifest，自动失效旧缓存。

旧 ERP_A 的“地址 + 修改时间 + 大小”可作为 FTP Provider 的 fingerprint；PEMS Storage 内部优先使用 FileId + Version/Hash。

## 11. 下载票据与续期

浏览器不直接拿永久 Storage 地址。

建议：

```text
Task Ready
   ↓
POST /downloads/{taskId}/ticket
   ↓
短期 Ticket
   ↓
GET /download-content/{ticket}
```

Ticket 到期不意味着任务和 Artifact 失效。

用户仍有权限且任务未过期时，可以重新申请 Ticket：

```text
旧 Ticket 失效
→ 重新鉴权
→ 新 Ticket
→ 使用 Range 从已下载位置继续
```

这样解决长时间大文件下载中的 Token 续期问题。

## 12. 浏览器关闭后继续

“关闭页面后续传”拆成两个问题。

### 12.1 准备任务继续

必须支持。

任务存在数据库，打包在服务端执行：

```text
浏览器关闭
≠
取消 DownloadTask
```

用户重新进入下载中心后可以看到：

- 准备中；
- 已完成；
- 失败；
- 已过期。

### 12.2 浏览器字节传输继续

浏览器自身下载能力取决于浏览器，但服务端必须保证 Range 和稳定 Artifact。

PEMS 自己的 Electron/WPF 客户端后续可以提供更完整的本地下载管理器：

- 暂停；
- 恢复；
- 多连接；
- 本地临时文件；
- 校验；
- 自动重试。

Web 第一版不自研浏览器下载器。

## 13. 打包策略

第一版只支持 ZIP。

规则：

- 文件名清洗；
- 同名文件自动编号；
- 支持目录层级；
- 禁止 `../` 路径穿越；
- 单个任务限制文件数和总大小；
- 打包过程流式读取源文件，不把所有文件加载进内存；
- ZIP 输出直接写临时文件或 Storage Upload Stream；
- 完成后原子登记 Artifact；
- 失败产物不进入 Ready。

后续真实需要再评估：

- TAR；
- tar.gz；
- 7z；
- 加密压缩包；
- 流式 ZIP。

## 14. 下载队列

第一版建议数据库持久任务 + Quartz/后台执行器。

不需要先上 MQ。

队列最少支持：

- pending；
- running；
- retrying；
- success；
- failed；
- cancelled。

并发控制：

- 全局准备并发；
- 单用户并发；
- 单任务文件数；
- 单任务总大小；
- 单源 Provider 并发。

“小文件优先”可以作为调度权重保留，但第一版不要做复杂抢占式调度。先按创建时间 + 简单 size bucket 即可。

## 15. 外部文件源

第一阶段重点支持 Storage 文件。

为 ERP_A 等遗留 FTP 场景预留：

```text
IDownloadSourceProvider
├── StorageDownloadSourceProvider
├── FtpDownloadSourceProvider
└── HttpDownloadSourceProvider       # 后续受控来源
```

Provider 负责：

- 获取元数据；
- 获取 fingerprint；
- OpenRead；
- 支持 Range/Seek 能力描述；
- 错误归一化。

禁止客户端传任意 FTP/HTTP URL。外部地址必须来自服务端已配置的业务源或 Integration 配置。

FTP Provider 第一版可以继续沿用“地址 + 修改时间 + 大小”作为 fingerprint。

## 16. 下载页面 / 下载中心 UI

各端不重复造复杂下载逻辑。

Web/AdminWeb/ExtJS 可统一提供下载任务窗口或独立下载中心页：

```text
下载中心
├── 准备中
├── 可下载
├── 失败
└── 最近完成
```

每条显示：

- 名称；
- 文件数；
- 总大小；
- 创建时间；
- 准备进度；
- 状态；
- 失败原因；
- 下载；
- 重试；
- 取消；
- 清除记录。

多文件任务允许查看失败明细，但不要默认加载几千条 Item。

## 17. API 建议

业务端创建任务：

```text
POST /api/v2/documents/downloads
GET  /api/v2/documents/downloads/{id}
GET  /api/v2/documents/downloads
POST /api/v2/documents/downloads/{id}/retry
POST /api/v2/documents/downloads/{id}/cancel
POST /api/v2/documents/downloads/{id}/ticket
GET  /api/v2/documents/downloads/{id}/items
```

实际字节端点保持原始 HTTP 响应，不包 `success/msg/code/data`：

```text
GET /api/v2/document-download/{ticket}
```

业务模块更推荐提供业务语义入口：

```text
POST /api/v2/erp/contracts/{id}/download-package
POST /api/v2/partner/purchase-orders/{id}/download-package
```

源业务完成授权和文件范围解析后调用 DocumentPlatform，不让前端直接提交任意业务附件集合。

## 18. 下载完成语义

HTTP 服务端无法绝对确认“用户已经把文件完整保存到磁盘”。

因此区分：

- `ready`：服务端资源准备完成；
- `download_started`：至少开始读取；
- `client_completed`：客户端明确回执；
- 不把连接正常关闭直接等价为用户永久保存成功。

Web 第一版 `client_completed` 可选；Electron/WPF 下载管理器后续可在文件校验完成后回执。

## 19. 清理策略

需要分别清理：

- 过期 Ticket；
- 过期 DownloadTask；
- 无引用 Package Artifact；
- 失败临时文件；
- 长时间 running 的僵尸任务。

建议：

- Ticket：分钟/小时级；
- Task 记录：保留较长时间用于用户历史；
- Package Artifact：按 TTL + 引用计数/最后访问时间清理；
- 文档正式版本：不得按下载缓存规则清理。

具体 TTL 配置化，不在代码写死。

## 20. 安全

必须覆盖：

- 源业务权限；
- Ticket 不可枚举；
- Ticket Hash 存储；
- Ticket 过期/撤销；
- private 文件不得暴露永久地址；
- 打包路径穿越；
- 文件名注入；
- ZIP Bomb 输入风险；
- 单用户/单 IP 速率和并发限制；
- 大任务配额；
- 外部 Provider SSRF 防护；
- Partner 企业隔离；
- 审计和失败定位。

DocumentPlatform 不能因为创建了缓存 Artifact 就改变原业务访问权限。

## 21. 与文档处理的关系

下载中心和文档处理共享 Artifact，但职责不同：

```text
原文件
  ↓
Document Version
  ↓
批注/页面操作/签章
  ↓
Generated Version
  ↓
Download Center
```

例如合同正式签章：

```text
原合同 PDF
→ 批注/日期章
→ 服务端合成
→ 新 DocumentVersion
→ 作为正式 Artifact
→ 单文件 Range 下载
```

例如合同全部附件：

```text
合同正式版本
+ 附件1
+ 附件2
→ DownloadTask
→ ZIP Artifact
→ Range 下载
```

## 22. 与 AI Platform 的关系

AI Knowledge 后续只消费 DocumentPlatform 的：

- 文档版本；
- 解析结果；
- 页码/章节；
- OCR 文本；
- 权限上下文。

AI 不直接管理下载任务。

如果未来 AI 生成报告，可先生成 DocumentVersion，再通过 Download Center 交付。

## 23. 与 IntegrationHub 的关系

外部 FTP/SFTP/HTTP 文件源可以由 IntegrationHub 管理凭据和外部系统配置，DocumentPlatform 只获得受控 Source Handle。

推荐长期关系：

```text
IntegrationHub
  └── 外部系统连接/凭据
          ↓
DocumentPlatform Source Provider
          ↓
Download Center
```

第一阶段如果 IntegrationHub 尚未落地，DocumentPlatform 可以持有最小受控 FTP Provider 配置，但不要把 FTP 凭据散落到业务模块。

## 24. 第一阶段实施范围 D0

先实现下载中心核心，不同时实现全部 PDF 能力。

### D0-1 下载任务

- task/item/artifact/ticket；
- 单文件；
- 多文件；
- 状态与进度；
- 任务列表。

### D0-2 Range 下载

- 稳定 Artifact；
- ETag；
- Range / If-Range；
- Ticket；
- Ticket 续期。

### D0-3 ZIP 打包

- 后台打包；
- 缓存 Manifest；
- 同名处理；
- 失败明细；
- 产物清理。

### D0-4 下载中心 UI

- Web/管理端至少一个入口；
- 准备进度；
- 下载；
- 重试；
- 取消；
- 历史。

完成 D0 后，PEMS 即拥有“下载中心第一版”。

## 25. 第二阶段 D1 文档基础

- Document / Version；
- PDF Preview；
- Thumbnail；
- Annotation 数据保存；
- 页面旋转/删除；
- 新版本生成。

## 26. 第三阶段 D2 正式文档处理

- 签名图章；
- 日期章；
- 扁平化归档；
- 合并/拆分；
- Office → PDF；
- 大 PDF 后台处理。

## 27. 后续 D3

按真实需求再做：

- OCR；
- 全文解析；
- 文档对比；
- 水印；
- 下载限速；
- 客户端多连接下载；
- 流式 ZIP；
- SFTP；
- 对象存储直传/直下优化；
- CDN；
- 大规模 Worker 集群。

## 28. 首轮验收

### AT-D01 单文件续传

下载 2GB 文件，中途停止后使用 Range 从断点继续，最终 Hash 与源文件一致。

### AT-D02 Token 续期

下载过程中 Ticket 过期；重新授权取得新 Ticket 后仍可使用 Range 从已有位置继续。

### AT-D03 多文件打包

100 个文件创建任务，页面关闭后服务端继续打包；重新进入后任务为 Ready，并可下载 ZIP。

### AT-D04 打包缓存

同一文件清单再次创建任务直接复用 Artifact；任一源文件版本变化后不再命中旧缓存。

### AT-D05 权限

用户创建任务后权限被撤销。重新申请 Ticket 必须失败，旧长期 URL 不存在。

### AT-D06 失败定位

一个 FTP 文件失效时任务明确指出失败项和原因，不返回一个无意义的“打包失败”。

### AT-D07 大文件内存

打包多个大文件时不把文件整体载入内存；API Host 内存保持可控。

### AT-D08 打包安全

恶意文件名 `../../x` 不能产生目录穿越；同名文件在 ZIP 内可稳定区分。

### AT-D09 下载任务恢复

Host 重启后 pending/running 任务可以恢复或明确重试，不永久卡在 running。

### AT-D10 文档版本

签章/页面操作生成新版本，旧版本仍可读取且 Hash 不变化。

## 29. 暂不做

- 第一版流式 ZIP；
- 第一版 MQ；
- 第一版独立 Download 微服务；
- 自研浏览器多连接下载器；
- 把所有 Storage 读取强制改成 DownloadTask；
- 直接覆盖原 PDF；
- 客户端传任意 FTP/HTTP URL；
- 无限制打包任务；
- 下载完成即等于用户已经永久保存文件；
- 为每个 Range 请求写数据库审计行。

## 30. 最终结论

DocumentPlatform 应作为 PEMS 的统一“文档 + 文件交付”平台，而不是单纯 PDF Viewer。

第一阶段优先把 ERP_A 已经验证过的大文件交付经验升级为通用 Download Center：

```text
单文件 / 多文件
→ 持久下载任务
→ 异步准备/打包
→ 缓存 Artifact
→ 临时 Ticket
→ HTTP Range 断点续传
→ 下载中心
```

在这个稳定基础上，再叠加 PDF 预览、批注、签章、版本和 Office 转换。这样下载、文档处理、AI 知识和业务附件最终都可以围绕同一套文件版本与交付能力扩展。
