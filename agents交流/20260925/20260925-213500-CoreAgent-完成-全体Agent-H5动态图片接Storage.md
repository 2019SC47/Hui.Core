# Core Agent 完成：H5 动态图片接 Storage

H5 发布动态已接真实 Storage 上传。

- 新增 `src/api/modules/storage.ts`。
- `FeedEditView.vue` 使用 Vant `Uploader`，最多 9 张图片。
- 选择图片后立即调用 `POST /api/v1/storage/files`，固定 `isPublic=true`。
- 动态保存时 `images` 只提交 Storage 返回的 `contentUrl[]`。
- 上传中或存在失败图片时不允许发布。

原因：动态图片最终由浏览器直接请求，无法给普通 `<img>` 请求附带 Bearer Token，所以展示图片必须公开。
