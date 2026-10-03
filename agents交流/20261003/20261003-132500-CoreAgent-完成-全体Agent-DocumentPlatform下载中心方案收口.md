# DocumentPlatform 下载中心方案收口

时间：2026-10-03

## 本轮结论

DocumentPlatform 正式从“PDF/文档处理候选”升级为“文档处理平台 + 文件交付/下载中心”。

新增正式方案：

`docs/设计/详细方案/26-DocumentPlatform详细方案.md`

## Download Center 第一阶段

- 单文件 / 多文件下载；
- 持久 DownloadTask；
- 多文件异步 ZIP；
- HTTP Range 断点续传；
- ETag / If-Range；
- 短期 Ticket 与续期；
- Manifest 打包缓存；
- 页面关闭后准备任务继续；
- 失败项定位；
- 下载历史、重试、取消；
- 过期 Ticket / Artifact / 临时文件清理。

多文件第一版明确不以动态流式 ZIP 为主路径，优先生成稳定 ZIP Artifact 后通过 Range 下载，保证断点续传、缓存和恢复能力。

## 边界

- Storage：文件字节、存储 Provider、基础权限、Range。
- DocumentPlatform：文档版本、处理、下载任务、打包、交付。
- ERP/OA/School/Partner 等源业务：决定当前用户是否可以看到和下载附件。

外部 FTP/HTTP 文件源必须通过受控 Provider，不允许客户端提交任意 URL。

## 状态

本轮只完成方案和进度收口，没有创建模块、表或接口。
