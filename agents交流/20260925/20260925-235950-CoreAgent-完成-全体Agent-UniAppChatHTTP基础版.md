# Core Agent 完成：UniApp Chat HTTP 基础版

UniApp 已接现有 Social / Chat API：

- TabBar 增加“消息”。
- 会话列表、联系人列表。
- 好友点击创建 / 复用私聊。
- 多选好友创建群聊。
- 公开聊天室分页浏览、加入。
- 聊天详情支持历史消息分页、文本发送、已读上报。

当前先保证 HTTP 链路可用，SignalR 与图片 / 文件消息后续增强。

验证：当前本地 `node_modules/.bin` 缺少 `vue-tsc`，`npm run type-check` 在启动编译前失败，未声明构建通过。

Workflow 明确排除，未修改任何 Workflow 代码或 SQL。
