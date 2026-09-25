# Core Agent 完成：ExtJS 导航工具回归 ERP 基线

左侧导航按 ERP / ERP_A 的使用习惯调整：

```text
导航菜单                 [－] [＋] [刷新]
筛选菜单
树
```

- `－`：全部折叠。
- `＋`：全部展开。
- 刷新：重新加载菜单。
- 使用 Ext 原生 Panel Tool，不再使用第二排双箭头按钮。
- ExtJS Agent 继续保持暂停，主框架样式由 Core Agent 当前接手。

`sencha app build production` 已通过。
