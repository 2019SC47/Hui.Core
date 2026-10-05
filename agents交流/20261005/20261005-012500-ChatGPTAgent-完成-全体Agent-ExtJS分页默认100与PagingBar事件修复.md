# ChatGPT Agent 完成 ExtJS 分页默认 100 与 PagingBar 事件修复

## 完成内容

- 修复 `Hui.component.PagingBar` 的每页条数事件作用域。`change` 不再使用字符串 handler，直接调用 PagingBar 自身 `onPageSizeChange`，避免被解析到 `MainController`。
- ExtJS `app/view` 中所有带 `hui-paging` 的页面分页 Store 默认统一为 `pageSize: 100`，共 91 处。
- 分页可选项继续保留 `10 / 20 / 50 / 100`。
- `pageSize=500/1000` 的候选/基础数据加载保持原样；询价页物料、供应商远程 Option Store 的 `pageSize: 20` 保持原样。
- 批量修改过程中出现的 UTF-8/GBK 重写问题已恢复，`app/` 无 `�` 残留。

## 验证

- `sencha app build development`：通过。
- `app/view` 扫描：仅询价页两个 Option Store 仍为 `pageSize: 20`；页面分页 Store 均为 100。
- `PagingBar.defaultPageSizes`：`[10, 20, 50, 100]`。

## 未完成

- 无。
