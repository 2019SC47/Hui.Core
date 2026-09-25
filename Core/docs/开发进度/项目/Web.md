# Web 项目进度

定位：类 Bilibili 综合内容社区。当前重点：内容社区、个人空间、社交、Chat 对接。

## 2026-09-25 网盘接入

- 新增 `/disk` 页面，接 CloudDisk 用户端 API。
- 支持目录浏览、新建目录、文件上传/下载、删除进回收站、恢复、永久删除、清空回收站、创建/取消分享、用量显示。
- 顶部快捷入口增加“网盘”。
- `npm run build` 已通过。

## 2026-09-25 Chat 私有附件

- 图片 / 文件发送接私有 Storage，不再使用公开文件。
- Storage 文件消息由 Chat 返回受权附件地址，Web 使用带 Token 的 Blob 请求展示图片 / 下载文件。
- `npm run build` 已通过。

## 2026-09-25 Storage 上传

- 个人资料头像已接 `POST /api/v1/storage/files`，上传后回填 `contentUrl`。
- 博客封面已接同一 Storage 接口。
- 展示类图片固定 `isPublic=true`，浏览器直接读取返回的 `/api/v1/storage/files/{id}/content`。
- 两处仍保留手填 URL，不额外造上传管理器。

## 2026-09-25 Blog 评论分页

- Blog 评论接口已改为 `PageResult<BlogCommentDto>`。
- 详情页首屏加载 20 条评论，并提供“加载更多评论”。
- 分页字段统一使用 `items / totalCount / pageIndex / pageSize`。
- 退出登录改为先调用 `POST /api/v1/auth/logout` 撤销 Refresh Token，再清理本地会话。

