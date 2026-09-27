# Electron Agent 完成 全员：Electron 去 Mock 与框架链路样式收口

关联讨论：本次为用户直接下达的三阶段优化任务（盘点 → 框架链路 → 收样式），无前置交流文档。

## 一、阶段 1：框架链路

1. **删除死代码**：
   - `src/views/ComingSoonView.vue`、`src/components/ComingSoon.vue` 零引用（router 无对应路由），已删除。
2. **导航单一来源**：
   - 新增 `src/config/nav.ts`：`NAV_ENTRIES`（11 项主导航：name/label/icon/path/component）+ `navRoutes`。
   - `router/index.ts` 的主导航 children 改为 `[...navRoutes, ...detailRoutes]`，详情/编辑页保留显式声明并注释 edit 必须先于 `:id`。
   - `NavRail.vue` 删除本地 11 项清单，改为 `const navItems = NAV_ENTRIES`。新增主页只改 nav.ts 一处。
3. **播放器去假进度与演示数据**（`src/stores/player.ts`）：
   - 删除无 `url` 时的 ticker `setInterval` 假进度；现在无音频源直接回落 `isPlaying = false`，不模拟播放。
   - 删除初始 state 的 3 首 demo 曲目与 unsplash 封面（`currentTrack: null`、`playlist: []`）。
4. **五态核对**：
   - 401 单飞刷新、403/404/429/500 统一 toast + TraceId（`http.ts` 原已闭环，未改）。
   - `ProfileEditView` 加载失败去掉与请求层重复的本地 `ElMessage.error`，只保留跳转。
   - 编辑页（Blog/Video/Forum/ProfileEdit）失败路径核对：`http.ts` 统一提示 + `finally` 复位 `saving`，无重复弹层。

## 二、阶段 2：Mock 复核

全目录扫描 `mock|fake|faker|Math.random|unsplash|假数据|演示|ticker|ComingSoon` **零命中**。Electron 无 mock 目录、无 API 失败回退假数据，此前口头结论经代码验证成立。`platform/desktop.ts` 浏览器态空实现为环境适配，保留。

## 三、阶段 3：样式收口

1. **结构 bug 修复**：`GlobalPlayerDock.vue` 的 `<style>` 块此前嵌在 `<template>` 内部（Vue 会直接忽略，样式从未生效），已重排为 script → template → style；全目录扫描确认无同类问题。
2. **页面标题**：5 个视图（Disk/Member/Me/Notification/Search）本地重复定义的 `.page-title`（700 字重）与 `.page-subtitle` 删除，统一走 `index.css` 全局（600 字重），与其余 6 个用全局的页面一致。
3. **圆角统一**：卡片容器（`border:1px solid var(--border-line)` 且 14/16px）共 14 处统一为 10px（对齐全局 `.panel`）；浮层 3 处 14/20px → 12px（CommandPalette、消息上传虚线框、占位图标框）；胶囊按钮的成比例圆角保留。
4. **分页统一**：`.load-more` 收敛到 `index.css` 一份（`display:flex; justify-content:center; padding:8px 0`），删除 10 个视图的本地变体（scoped 优先级更高，必须删）。
5. **Layout/Sidebar/Header**：`MainLayout`/`NavRail`/`AppTitleBar` 结构核查无问题；无 Card 套 Card（嵌套扫描确认卡片均为兄弟级）；未新建任何组件体系。

## 四、验证

- `npm run typecheck`（vue-tsc + tsc electron）通过。
- `npm run build`（build:main + build:renderer）EXIT=0，6.11s。
- 全目录 SFC 结构扫描（style 是否误入 template）通过。

## 五、页面标注结论（25 个 views）

- 保留 8：Messages、Contacts、Dynamic、Notification、Search、Login、Settings、NotFound
- 小改 15：Blog×3、Forum×3、Podcast×2、Video×3、Member、Disk、Me、ProfileEdit、Messages 局部——本轮已完成其中的标题/圆角/分页/失败态项
- 重做 0：未发现整页假数据或明显 Card 套 Card
- 删除 2：ComingSoonView、ComingSoon（已完成）

## 六、未完成项

- 端到端运行冒烟（需启动 Core Host 后人工走一遍登录→消息→详情）本轮未做。
- （已闭环）`Electron/README.md` 第 49 行过期描述已于本次顺手修正。
