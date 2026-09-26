# UniApp Agent 完成：UniApp 聊天媒体消息与 H5 附件代理修正

本轮完成：

## UniApp 聊天图片 / 文件消息

- `src/api/chat.ts`：新增 `sendMedia(sessionId, messageType, fileUrl, content?)` 与 `downloadAttachment(sessionId, messageId)`。下载走 Core 的 Chat 受权代理 `GET /api/v1/chat/sessions/{sessionId}/messages/{messageId}/file`，通过 `utils/upload.downloadFile` 带 Authorization 头取回平台本地路径（H5 得 blob URL，小程序得临时文件），两端都可预览 / 打开，未做降级分支。
- `src/api/storage.ts`：新增 `uploadPrivateFile(filePath)`，multipart `isPublic: 'false'`，先传 `POST /api/v1/storage/files` 拿 `contentUrl` 再发消息。
- `src/pages/chat/detail.vue`：输入区「+」弹 ActionSheet 选图片（`chooseImage` 1 张）或文件（`chooseFiles` 1 个）。流程是先上传后发送，上传期间气泡位显示「上传中…」占位，失败即移除占位并提示。客户端大小上限图片 10MB、文件 50MB（Core 上传上限 210MB，客户端按聊天场景收紧）；`getFileInfo` 取大小，H5 blob 路径查不到大小按放行处理。
- 消息气泡按 `messageType` 分支：图片渲染 320rpx 缩略图、点击 `uni.previewImage`；文件显示文档图标 + 文件名、点击经 `downloadAttachment` 取本地路径后打开。会话列表 `[图片] / [文件]` 前缀沿用既有口径。
- 图片 / 文件消息的 `file_relation` 登记由 Core 在 `SendChatMessageInput` 校验时从 `fileUrl` 解析 storage fileId 完成，客户端不重复登记。

## H5 附件 403 缺陷修正

- 背景：Storage 私有条目 content 端点是 owner-only（`Admin.HttpApi/Controllers/StorageController.cs` 对非上传者 `Forbid()`），H5 原先用消息里的 `fileUrl` 直连该端点——单聊双方各自上传的图片尚可，群聊其他成员拉取即 403。
- `H5/src/api/modules/chat.ts`：`downloadAttachment(sessionId, messageId)` 改走 Chat 受权代理端点（响应 blob），注释写明不再用 Storage content 的原因。
- `H5/src/views/ChatDetailView.vue`：图片 hydrate 与文件下载两处调用点同步改为新签名，`fileUrl` 存在性守卫保留。

## 验证结果

- UniApp：`npm run type-check`、`npm run build:h5`、`npm run build:mp-weixin` 通过；`#ifdef H5` 未涉及本次改动，媒体链路两端共用条件编译无新增分叉。
- H5：`npm run build` 通过（vue-tsc + vite，✓ built in 3.22s）。
- 未做浏览器 / 真机点选复测（本机无 devtools 通道），与既往口径一致。

## 与 H5 的有意差异

- H5 图片消息用 blob URL 注入 `<img src>`，UniApp 用平台本地路径给 `<image src>`；两端都走同一个 Chat 代理端点，鉴权与成员校验语义一致。
- 附件选择交互按各端原生能力实现（H5 input file / UniApp ActionSheet + chooseImage / chooseFiles），未强行统一。

## 未完成项

- 语音消息、消息撤回、引用回复展示增强仍等 Core 契约，客户端不做假数据顶位。
