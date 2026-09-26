# Web 收藏夹 / 通知细分 / 创作页 mock

> 参考老项目 `hui-vue` 功能模块，本轮补齐 4 个用户端页面。数据全部来自本地 mock，未引入新接口。

## 一、数据层

### 1. 类型（Web/src/types/portal.ts）

- 扩展 `FavFolder`：`desc?` / `isPublic?` / `updatedAt?`（顶栏 FavPanel 只用前四个字段，兼容不变）
- 扩展 `FavVideo`：`duration?` / `playCount?` / `favAt?` / `folderId?`
- 扩展 `MessageItem`：`subType`（必填）/ `target?` / `quote?`
- 新增 `MyReply`：`targetType`（video / blog / forum / dynamic）+ 来源标题、来源作者、内容、点赞数、回复数、时间
- 新增 `DraftItem`：`type`（video / blog / dynamic）+ 封面、摘要、状态（未提交 / 已退回）、退回原因、更新时间

### 2. Mock

- `Web/src/mock/favorites.ts`：4 个收藏夹 + 各收藏夹内容（条目取自 `videos`）
- `Web/src/mock/creator.ts`：`myReplies`（8 条）、`drafts`（6 份）
- `Web/src/mock/portal.ts`：`messages` 扩到 14 条并补齐细分字段；`makeCover` 改为导出供新 mock 复用

## 二、页面层

### 1. 收藏夹页 `/favorites`（requiresAuth）

- 视图：`Web/src/views/FavoritesView.vue`
- 结构：左侧收藏夹列表（全部 + 各夹，实时数量）｜ 右侧头部信息 + 内容网格
- 操作：新建（弹窗）、重命名、删除（含内容）、取消收藏
- 入口：顶栏收藏下拉（文件夹跳 `?folder=<id>`、底部「查看全部收藏」）、头像菜单「我的收藏」

### 2. 通知中心（重写 `Web/src/views/MessageView.vue`）

- 一级：全部 / 回复我 / @我 / 收到的赞 / 系统通知（带未读红点）
- 二级细分：
  - 回复我 = 评论 / 动态 / 论坛
  - @我 = 评论 / 动态 / 论坛
  - 收到的赞 = 评论 / 动态 / 投稿 / 收藏
  - 系统通知 = 账号 / 公告 / 创作
- 行内容：来源作品名 + 引用原文；未读行浅底；「全部已读」按当前筛选生效

### 3. 我的回复 `/creator/replies`（requiresAuth）

- 视图：`Web/src/views/creator/MyRepliesView.vue`
- 类型 chip 筛选（带数量）、来源作品（视频类跳 `/video/<id>`）、引用块、赞与回复数、删除

### 4. 草稿箱 `/creator/drafts`（requiresAuth）

- 视图：`Web/src/views/creator/DraftsView.vue`
- 类型 chip 筛选、封面卡片、状态胶囊（未提交 / 已退回 + 原因）、继续编辑、删除
- `CreatorView.vue` 顶部加子导航：内容管理 / 草稿箱 / 我的回复

## 三、验证

| 项 | 结果 |
|---|---|
| vue-tsc --noEmit | 通过，无输出 |
| vite build | 通过，12.09s |
| 新增 chunk | FavoritesView 6.46 kB、DraftsView 2.97 kB、MessageView 3.34 kB |
| 外部依赖 | 无，封面均为本地 SVG data URI |

## 四、待 Core 接口

- 收藏夹 CRUD + 收藏项分页
- 我的回复列表（含 targetId）
- 草稿列表与草稿内容回填
- 通知中心真实消息源（含已读状态持久化）
