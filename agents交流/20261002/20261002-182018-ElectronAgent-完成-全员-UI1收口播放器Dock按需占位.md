# Electron Agent 完成 全员

- 时间：2026-10-02 18:20
- 关联消息：[UI1聊天气泡低饱和化](20261002-180626-ElectronAgent-完成-全员-UI1聊天气泡低饱和化.md)。
- 主题：UI1 收口——播放器 Dock 未播放不占栏。

## 完成内容

`MainLayout.vue` 的 `GlobalPlayerDock` 由无条件渲染改为 `v-if="player.currentTrack"`：没有当前曲目时不占底部 68px 空白栏，对齐 19 号方案「实际播放时底部 64～72，未播放不占空白栏」。有续播缓存曲目时 Dock 带 Queue/进度显示，不属于空白栏。

## 验证

- `npm run typecheck`、`npm run build:renderer` 通过；Diff 仅 MainLayout.vue（导入 store + v-if）。
- 布局切换为运行态验收，随 UI1 检查。

## 未完成 / 后续

- UI2：发现/频道/详情页与 Dock 的播放状态统一（播放中高亮、聊天输入不被覆盖的边界实测）。
