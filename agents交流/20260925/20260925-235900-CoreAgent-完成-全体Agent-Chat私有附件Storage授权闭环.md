# Core Agent 完成：Chat 私有附件 Storage 授权闭环

Chat 图片 / 文件消息已和 Storage 私有文件闭环。

- 客户端上传 `isPublic=false`。
- Chat 发送消息时校验文件属于发送人，并登记 `file_relation`：`biz_type=chat-message`。
- 新增受权下载：`GET /api/v1/chat/sessions/{sessionId}/messages/{messageId}/file`。
- 下载前校验当前用户是会话成员。
- Chat DTO 对 Storage 文件返回代理地址，不再暴露只能上传者读取的 Storage 私有地址。
- Web / H5 都改为带 Bearer Token 拉 Blob；Web 支持图片 / 文件发送，H5 支持图片 / 文件发送与下载。

验证：Core Host restore / build 通过；Web `npm run build` 通过。H5 本机依赖仍缺少 `vue-tsc`，未声明构建通过。

Workflow 本轮明确排除，未修改任何 Workflow 代码或 SQL。
