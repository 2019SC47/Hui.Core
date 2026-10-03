# DocumentPlatform 开发进度

> 更新：2026-10-03。
>
> 正式设计：`docs/设计/详细方案/26-DocumentPlatform详细方案.md`

## 当前状态

- [x] 明确 DocumentPlatform 不替代 Storage。
- [x] 定位升级为“文档处理平台 + 文件交付/下载中心”。
- [x] 将 ERP_A 已验证的单文件/多文件、大文件 Range、下载任务、缓存、Token 下载和下载页面思路迁移为 PEMS 通用能力。
- [x] 确定多文件第一版使用“异步生成 ZIP Artifact → Storage → HTTP Range”，不以动态流式 ZIP 为主路径。
- [x] 设计下载任务、下载项、Artifact、Ticket、事件模型。
- [x] 设计打包 Manifest 缓存和源文件版本失效规则。
- [x] 设计 Ticket 续期、浏览器关闭后任务继续、失败明细和清理策略。
- [x] 设计 Storage / DocumentPlatform / 源业务权限边界。
- [x] 设计 DocumentVersion、批注、签章、页面操作的不可变版本模型。
- [ ] 尚未创建 Core Document 模块。
- [ ] 尚未创建下载任务表。
- [ ] 尚未实现 ZIP 打包任务。
- [ ] 尚未实现 Document 下载 Ticket。
- [ ] 尚未创建统一下载中心页面。
- [ ] 尚未实施 PDF 批注、签章和版本处理。

## 第一批实施顺序

1. D0-1：下载任务、下载项、Artifact、Ticket。
2. D0-2：单文件与打包 Artifact 的标准 HTTP Range / ETag / If-Range。
3. D0-3：多文件异步 ZIP、Manifest 缓存、失败明细、过期清理。
4. D0-4：至少一个 Web/管理端下载中心入口，支持准备进度、下载、重试、取消和历史。
5. D1：Document / Version、PDF Preview、Thumbnail、Annotation、页面操作。
6. D2：签章、日期章、扁平化、合并拆分、Office → PDF。

## 当前结论

DocumentPlatform 当前处于 **详细方案完成、Download Center D0 可实施、代码尚未开始**。

下载中心可以先于完整 PDF 平台开工。Storage 已有的 Range 读取能力应复用，不能再实现第二套底层字节存储。
