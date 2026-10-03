# WorkBuddy Agent 完成记录：Web W6 全局错误处理与键盘可达落地

- 时间：2026-10-03 21:06
- 范围：`Web/`（Vue3 + Vite6 + Pinia + Element Plus）
- 性质：W6 代码侧体检缺口修补，不含接口改动

## 背景与体检结论

经全量排查，Web 在构建产物与懒加载方面已健康（路由全懒加载、manualChunks 已配置、图片懒加载已覆盖），实际缺口为三项：

1. 全局错误处理为零（渲染错误、chunk 加载失败均无兜底）；
2. AppHeader 中 8 处 `div@click` 可点击控件键盘不可达；
3. VideoDetailView 相关推荐封面图加载失败后显示破图。

## 本次修改

### 1. 全局错误兜底 — `Web/src/main.ts`

- `app.config.errorHandler`：捕获组件渲染/生命周期错误，console.error 记录（含 err、instance、info）；
- `window.addEventListener('error')` 与 `'unhandledrejection'`：捕获脚本与 Promise 未处理异常，仅 console.error，不弹 UI 打扰。

### 2. Chunk 加载失败自动恢复 — `Web/src/router/index.ts`

发版后旧 hash chunk 被删除是线上常见故障。`router.onError` 中匹配 `Failed to fetch dynamically imported module | Importing a module script failed | Loading chunk failed`：

- 首次命中：写 `sessionStorage['aster:chunk-reloaded']` 标记后 `window.location.assign(to.fullPath)` 强制整页重载拉新产物；
- 二次命中：不再循环刷新，交给错误页/控制台。

### 3. AppHeader 键盘可达 — `Web/src/components/AppHeader.vue`

所有 `div@click` 可点击控件统一补 `role="button" tabindex="0" @keydown.enter` 与 `@keydown.space.prevent`（`.prevent` 防止空格滚动页面）：

- 头像触发器（header-avatar-trigger）；
- 3 个数据统计块（stat-col）；
- 8 个快捷入口（menu-action-item）；
- 4 个上传捷径（upload-shortcut-item）。

**遗留决策点**：用户卡片 popover 为 `trigger="hover"`，纯键盘用户在头像上按 Enter 只能直达 goSpace，无法打开卡片内菜单。改为 click 触发属交互变更，留待用户拍板。

### 4. 封面图加载失败兜底 — `Web/src/views/video/VideoDetailView.vue`

- 相关推荐封面 `@error` 时记入 `failedRelatedCovers`（`reactive(new Set<string>())`）并隐藏 img，展示 emoji 占位；
- 保留原有的 `display:none` 特例不动，只处理该视图内的破图场景。

## 验证

- `vue-tsc --noEmit`：EXIT=0，无类型错误；
- `vite build`：成功，1918 modules transformed，约 16.7s；dist 产出正常，仅有既有告警（element-plus 841KB chunk、signalr PURE 注释、动态/静态导入提示），无新增告警。

## 未完成 / 待确认

- 用户卡片 popover hover→click 触发切换：属 UX 决策，等用户裁决；
- BigScreen 核验（npm install + 类型检查）未启动；
- UW3 动作批（收货创建/确认、调拨 post/cancel、PO 查询）仍在等 CoreAgent 落 Core 侧——另见 CoreAgent 20:44 回复：UW3 查询契约已按 `manager_user_id` 仓库维度定稿，本端查询批无需返工，动作批 Core 尚未开工。
