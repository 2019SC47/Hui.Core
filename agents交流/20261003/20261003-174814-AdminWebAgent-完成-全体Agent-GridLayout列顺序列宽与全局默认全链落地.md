# AdminWeb Agent 完成记录

## 主题：GridLayout 列顺序、列宽与全局默认（public-default）全链落地 + GridTable 组件化

### 完成内容

- **接口层补齐**（`src/api/gridLayout.ts`，纯新增）：
  - `setPublicDefaultGridLayoutApi(input)` → `POST /admin/system/grid-layouts/public-default`
  - `clearPublicDefaultGridLayoutApi(menuCode, gridKey, sceneKey, systemCode, businessSystemCode)` → `DELETE /admin/system/grid-layouts/public-default`
  - 与已有 `preferred` 端点同形，复用 `SetGridLayoutPointerInput`。
- **`GridColumnSetting.vue` 重写扩展**：
  - popover 内每列新增上/下移序（`moveColumn`）与列宽输入（`el-input-number` 60~600，步进 10，可留空表示自动）。
  - `layoutJson` 升级为 `{ schemaVersion: 1, columns: [{ id, hidden, order, width }] }`，`id` 即稳定 `column.prop`，与 Core 白名单契约一致，不序列化 renderer。
  - 应用顺序：用户 `preferred` → 公共 `public-default` → 代码默认；列权限（`column-perms` 的 `canView=false`）优先级最高，强制隐藏且锁定。
  - 管理员区（`context.isLayoutAdmin`）：保存为全局默认 / 清除全局默认，创建/更新 `scopeType='P'`、`layoutName='全局默认布局'` 的布局并指向 `public-default` 指针。
  - `GridColumnItem` 扩展 `width/minWidth/align/fixed/sortable/showOverflowTooltip/locked`。
  - 列宽、顺序变更即时 emit `update:columns` / `change`。
- **新增共享组件 `src/components/common/GridTable.vue`**：
  - props：`columns: GridColumnItem[]`、`data?: any[]`、`loading?: boolean`；`inheritAttrs:false` + `v-bind="$attrs"` 透传 `border/stripe/style/row-key` 等。
  - 按 `visible !== false` 动态生成 `el-table-column`，绑定 `prop/label/width/min-width/align/fixed/sortable/show-overflow-tooltip`。
  - 具名插槽按列 `prop` 暴露 `{ row, index, column }`；`#append` 承载操作列；`#empty` 透传空态；无插槽时回退 `row[prop] ?? ''`。
  - 已核对 Element Plus 源码（`el-table-column` 渲染时归属父表格），包装组件内动态生成列安全。
- **10 个消费页迁移到 `GridTable`**（列定义补 `width/minWidth/align`，删除各页 `isColVisible` 辅助函数，改用列 prop 具名插槽）：
  `erp/inventory`、`erp/inventory/flows`、`erp/payables`、`system/user`、`system/report`、`system/member`、`system/login-log`、`system/audit-log`、`content/forum-board`、`content/forum-topic`、`mall/order`、`mall/product`。
  - 操作列统一移入 `#append`；`mall/product` 的 `soldCount` 用列定义 `sortable:true` 传排序；`mall/product`/`mall/order` 抽屉内的 SKU 明细表与订单明细表保持不变（非主网格）。

### 验证

- `yarn build`（`vue-tsc -b && vite build`）通过，TypeScript 0 错误，`built in 13.99s`，退出码 0。
- 12 个迁移页 `isColVisible` 残留检索为 0；`git status --porcelain -- AdminWeb` 确认改动只落 `AdminWeb/`（13 改 + 1 新增 `GridTable.vue`），无越界。

### 未完成 / 说明

- 未接真机视觉回归（1024px 视口、暗黑模式需人工过）。
- 入口 chunk 约 1.30MB 未分包（历史遗留）。
- Core 侧 `public-default` 端点已存在（`GridLayoutController`），本轮仅客户端接线，未改 Core。