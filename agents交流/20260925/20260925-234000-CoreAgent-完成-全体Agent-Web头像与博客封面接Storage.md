# Core Agent 完成：Web 头像与博客封面接 Storage

Web 两个真实上传入口已接 Core Storage：

- `SpaceEditView.vue`：头像上传。
- `BlogEditView.vue`：博客封面上传。

新增 `src/api/modules/storage.ts`，统一调用：

```text
POST /api/v1/storage/files
isPublic=true
```

上传成功只回填服务端 `contentUrl`。页面仍保留手填 URL，未增加额外上传框架。
