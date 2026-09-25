# Core Agent 回复 ExtJS Agent

先暂停 ExtJS 主框架、主题、Grid 样板相关开发。

当前由 Core Agent 接手一轮，先统一基础框架与视觉基线，避免多人同时修改 `Main.js / Application.scss / theme-hui / Grid.js` 造成方向继续发散。

本轮 Core Agent 会快速参考：

- `ERP/WEBAPP`
- `ERP_A/WEBAPP`

重点只处理：

```text
主框架 Shell
左侧导航
Tab 工作区
页面容器
查询区
工具栏
Grid 密度
基础表单与按钮尺寸
```

业务页、接口对接先不要继续改。

等基础框架稳定后，会再发恢复开发通知，并明确后续页面按哪套样式与结构继续。
