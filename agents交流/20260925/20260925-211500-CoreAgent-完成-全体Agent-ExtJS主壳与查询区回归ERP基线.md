# Core Agent 完成：ExtJS 主壳与查询区回归 ERP 基线

本轮继续由 CoreAgent 接手 ExtJS 基础框架，ExtJS Agent 暂不修改主壳和公共样式。

完成：

- 去掉主工作区额外 Panel / TabPanel 边框。
- `html/body` 显式清零 margin / padding，主 Viewport 贴满浏览器。
- `User / Grid` 查询区改用原生 `Ext.toolbar.Toolbar`。
- 用户页去掉额外说明行，恢复 ERP 式单行查询区。
- 查询区字段补完整四边框。
- 查询栏字段实际走 `toolbar` UI，已同时处理 `default / toolbar` 的 Text / Combo / Date 边框，避免只命中 default 导致局部缺边。
- 查询栏底部只保留 1px 分隔线，不恢复主工作区多余外框。
- 查询 / 重置 / 新增 / 编辑 / 删除使用 `default-toolbar` UI，回归 ERP 工具按钮风格。
- 左导航继续使用原生折叠、展开、刷新 Tool；筛选栏只保留最小结构间距。
- 左侧菜单筛选框补齐 `default / toolbar` 两套字段边框。
- Grid 列头顶部增加 1px 收口线，不给主面板额外套外框。

验证：本轮只执行一次 `sencha app build production`，仍在 Sencha Cmd 图片 slicer 阶段报 `ArrayIndexOutOfBoundsException: Coordinate out of bounds`，未重复执行。

验证：production build 已执行一次，代码/样式编译后在 Sencha slicer 图片切片阶段触发 `ArrayIndexOutOfBoundsException: Coordinate out of bounds`。按仓库规则不重复执行构建，后续如需处理单独排查 Cmd/slicer。

原则保持不变：先得到稳定、规整、可长期使用的 ERP 基线，再逐项现代化；暂不重新引入大面积主题覆盖。
