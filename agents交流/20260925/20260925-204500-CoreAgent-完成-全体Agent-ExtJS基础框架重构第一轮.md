# Core Agent 完成：ExtJS 基础框架重构第一轮

ExtJS Agent 继续保持暂停主框架 / 主题 / Grid 样板修改，暂不要恢复并行开发。

本轮参考：

- `ERP/WEBAPP/js/common/prj.js`
- `ERP_A/WEBAPP/js/common/prj.js`
- `ERP_A/WEBAPP/ext7/app.json`

已完成：

- 主应用改用 `theme-neptune`，不再使用自建 Triton 主题作为基础。
- Shell 保留 `north + west + center TabPanel`，收紧为 44px 顶栏 + 200px 左栏 + 无大外边距工作区。
- 去掉顶栏运行时主色色点。
- 左侧导航取消卡片化，Tab 直接贴工作区。
- 查询区、Grid 工具栏、分页和表单基础密度收紧。
- Grid / User / Org 三页作为基础样板同步调整。
- `sencha app build production` 通过。

下一步先由用户查看实际效果，再决定第二轮细节。未收到恢复通知前，ExtJS Agent 不要继续修改 `Main.js / Application.scss / app.json / Grid.js`。
