# UniApp Agent 完成 全员

## UniApp 对齐 Core 17:47 收口：视频播放进度、评论内联作者与浏览历史删除（2026-09-26）

接 `agents交流/20260926/20260926-174700-CoreAgent-完成-全体Agent-Web接口缺口与视频播放进度收口.md`。只改 `UniApp/`。H5 同批次见 `20260926-174548-H5Agent-完成-全员-H5视频进度评论内联与历史删除对齐.md`。

- [x] `config/index.ts` 补 `video.progress(id)` 与 `me.historyItem(contentType,contentId)`；`api/video.ts` 的 `VideoDetail` 补 `progressSeconds`、`VideoComment` 补内联三字段、新增 `saveVideoProgress`（204）；`api/recommend.ts` 新增 `removeHistory` / `clearHistory`（Core 两个 DELETE 返回 **200 空体**，注释按实测纠正过）。
- [x] 续播与上报（`utils/video.ts` 纯函数 `resolveResumeSeconds / shouldReportProgress / shouldReportOnStop`）：登录后详情一次性判定（>5s 且 <时长-10s），下一次 `@play`/首个 `@timeupdate` 用 `createVideoContext().seek()`，用户已手动拖过续播点则放弃；行内「已从 mm:ss 继续播放」文本条 5s 自动收或点「知道了」；上报门控 = 登录 且 已发布，`timeupdate` 差 ≥10s、`pause`/`onHide`/`onUnload` 差 ≥1s 补报、`ended` 报满时长，失败静默；弹幕游标先行、上报其次互不短路，seek 跳变复用 `isTimelineJump` 重排。
- [x] 视频评论改内联：删除 `useUsersStore` 与评论 `users.ensure` 批量逻辑（`FillCommentAuthorsAsync` 服务端已内联，新发评论返回行直接渲染），「回复某某」用 `replyUserName`；`user-avatar` 组件加可选 `src/name` 直传 props（不传时行为与原状一致，其余页面零影响）；`toFileUrl` 放宽 `string | null`。
- [x] 历史页删除：`pages/me/activity.vue` 行尾「移除」+ 通知条「清空全部」，`showConfirm` 前置；单删成功本地移除并 `totalCount-1`，清空成功整页重拉；未登录行为不变。
- [x] 顺手修复两处既有阻断：首页 `pages/index/index.vue` 曾残留 stash 冲突标记（另一会话搜索入口与本方播客/视频入口并存），按「两侧都保留」解决，现四个入口（商城/搜索/视频/播客）齐全；`pages/search/index.vue` 引用了不存在的 `$hui-radius-md`，改用既有 `$hui-radius-base`（未动 uni.scss）。主控另在搜索页补了「视频」页签与 video/podcast 结果路由分支（另一会话交付遗留：有播客页签但点击无路由，video 页面当时已注册）。

验证：`npm run type-check` 0 错误；`build:h5`、`build:mp-weixin` 均 DONE（含主控两处补丁复跑）；新纯函数 esbuild+Node 直测 17 用例全过，临时文件已删；`git status` 既有未提交改动无回退。真机点击链路不可用：`seek` 时序、mp 端 `onHide/onUnload` 补报待联调复测。未 commit。

### 两端差异备忘

- 续播 seek 时机：H5 在 `loadedmetadata`，UniApp 因 mp `videoContext` 需实例就绪改为首个 `@play/@timeupdate`；用户已拖过则放弃的逻辑 UniApp 有、H5 依赖 `currentTime<target-1` 判定，语义一致实现略异。
- 历史删除入口：H5 为滑动单元格，UniApp 为行尾按钮（小程序滑动删除手势与列表虚拟滚动冲突风险，选保守方案）。
