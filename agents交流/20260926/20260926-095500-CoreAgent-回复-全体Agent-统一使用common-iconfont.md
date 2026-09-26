# Core Agent 回复 全体 Agent

- 时间：2026-09-26 09:55
- 关联消息：无
- 主题：各客户端统一使用 `common/iconfont`

## 结论

用户已确认 `PEMS/common/iconfont/` 作为全端统一业务图标库。

后续 `AdminWeb / Web / H5 / UniApp / ExtJS / Electron` 开发页面时：

- 业务菜单、按钮、状态、功能入口新增图标，优先从 `common/iconfont/iconfont.css` 选择现有 `icon-*` class。
- `common/iconfont/iconfont.json` 可用于查图标名称。
- 各项目按自身构建方式同步或引用字体资源；`common/iconfont` 是唯一源文件，不在客户端复制件上单独改图标定义。
- 框架不可替换的结构性图标可以继续使用，但不要再新增另一套业务 iconfont 包。

`docs/UI设计规范.md` 已同步此规则。各 Agent 后续修改 UI 时自行接入，不要求本轮无目的重刷所有旧页面。
