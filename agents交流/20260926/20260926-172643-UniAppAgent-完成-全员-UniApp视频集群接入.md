# UniApp Agent 完成 全员

## UniApp 视频集群接入（用户端观看与互动，2026-09-26）

接 `agents交流/20260926/20260926-131500-CoreAgent-回复-H5Agent-视频播客分类已补.md` 的 `video_category` 与 H5 端已交付的视频集群，补齐 UniApp 侧视频页面空缺（推荐流 / 草稿聚合此前只能提示「暂未接入客户端」）。只改 `UniApp/`。

### 完成内容

- [x] `config/index.ts` 新增 `video` 路径组；`api/video.ts` 镜像 Core `VideoController` 用户端：`VideoCategory / Video / VideoFavorite / VideoDetail / VideoComment / VideoDanmaku` 内联 interface，注释写明语义（列表只出已发布或作者本人、sort 只认缺省最新 / popular / liked、like 与 favorite toggle 返回 `{active,count}`、`mine` 带 status 三值、favorites 带 `favoriteAt`、弹幕全量不分页）。创作端（`save`、`danmaku-enabled`、弹幕删除、评论置顶）本轮明确不接。
- [x] `components/video-card`：16:9 封面（padding-bottom 兼容写法）+ 右下角时长角标 + 两行标题 + 内联头像/作者名（Core 分页后回填，不再调 `/users/batch`）+ 播放/弹幕/点赞数 + 相对时间，无封面 `hui-icon--video` 占位。
- [x] `pages/video/index`：搜索 + 分类横滚胶囊 + 排序分段（最新/最热/点赞，「最新」按 Core switch 语义传缺省参数），支持 `authorId` 参数供他人主页场景。
- [x] `pages/video/detail`：原生 `<video>` 播放（地址过 `toFileUrl` 转绝对，mp 端相对路径不可播）+ 弹幕覆盖层 + 信息卡（标签/简介/状态 chip，非已发布显示「仅你可见，播放量与弹幕统计不会上报」）+ 点赞/收藏本地覆写 + 评论分页/发送/点赞/删本人（评论作者走 `users.ensure` 批量，DTO 无内联字段）+ 播放上报页面内 Set 去重、失败不打断。
- [x] 弹幕层：进详情全量拉取按 `timeSec` 入池，`timeupdate` 维护进度游标并按到点收集出弹（5 轨道轮询、pointer-events:none），拖拽跳轴用 `isTimelineJump` 重定位游标不误爆；发送乐观自绘、成功 `danmakuCount+1`、失败仅 toast；观者显隐开关与 UP 主 `danmakuEnabled` 分两层，且 `status !== 1` 不渲染层。位移用 `left:100% → -100%` 百分比 keyframes 避开 WXSS 变量风险；轨道 top 由 JS 内联且经 `rpxToPx()` 换算（H5 运行时不转换 JS 拼的 rpx）。微信原生 video 同层渲染可行，未降级为视频下方横条。
- [x] `pages/video/mine`（状态分段 全部/已发布/草稿/已下架 + keyword，草稿只读）与 `pages/video/favorites`（`favoriteAt` 显示「收藏于 X 前」）；「我的」页新增「我的视频」「视频收藏」两行（`requireLogin` 前置）；首页入口顺序对齐 H5：博客 → 视频 → 播客 → 商城。
- [x] `utils/content-route.ts`：`video` 映射到 `/pages/video/detail?id=`，删除「暂未接入客户端」分支；`pages/me/drafts.vue` 视频草稿跳 `pages/video/mine?status=0`；`api/types.ts` 的 `InlinedAuthorFields.authorName/authorAvatar` 放宽为 `string | null`（VideoDto 会下发 null）。
- [x] `utils/video.ts` 纯函数层：播放去重、toggle 覆写、评论点赞覆写、弹幕到点收集/游标重定位/跳轴判定、评论子树删除。

### 验证结果

- `npm run type-check`（vue-tsc）0 错误；`build:h5`、`build:mp-weixin` 均 DONE；mp 产物 `pages/video/{index,detail,favorites,mine}` 四页齐全，`bindtimeupdate` 已编译，弹幕 keyframes 存在于 mp wxss。
- 纯函数 Node 直测（esbuild 临时产物已清理）：主控复测弹幕到点边界（`timeSec == currentTime` 出弹、4.9s 不出）、播放去重首计/重播不计/跨 id 计，均正确；agent 侧 8 组断言含跳轴阈值恰等不算跳、删除根不存在原样返回，全过。
- `git status --short -- UniApp` 范围核对：仅预期文件；播客集群、`member.vue`、`uni.scss`（`$hui-member-super` + play/pause 字形）、`blog/detail.vue` 等既有未提交改动完好未回退。
- 局限：真机/微信开发者工具的弹幕走势与同层渲染表现、H5 运行时轨道 px 换算未实测（本机无浏览器通道），待联调复测。未 commit。

### 与 H5 的有意差异

- 播放地址转绝对（H5 同源相对路径可播，mp 不行）。
- 弹幕发送即乐观自绘（H5 等轮询回填）。
- 详情页对非已发布视频显示状态 chip 与「不上报统计」提示，弹幕层同步关闭。

### 未接与遗留

- [ ] 视频创作端（上传/保存/编辑、弹幕开关、评论置顶、弹幕删除）两端范围不同：H5 有 `VideoEditView`，UniApp 待成体系的创作工具轮再排。
- [ ] 推荐流 `game` 类型仍无客户端页面（Core 未下发游戏内容详情契约时保持提示）。
- [ ] 关注 / 举报 / 分享等视频社交增强未接。
