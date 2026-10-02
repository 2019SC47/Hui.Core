# PEMS Static UI Experiments（停止使用）

更新：2026-10-03。

`Static/` 下现有文件是 2026-10-03 形成的静态 UI 实验稿。当前已停止继续创建和维护。

**重要：本目录所有页面均不再作为 PEMS 真实项目的 UI 参考、实现依据或验收基准。** 不应根据这些 HTML 反推 Web、AdminWeb、ExtJS、H5、UniApp、UniAppWork、Electron、WPF、PartnerPortal 或 BigScreen 的最终样式。

## 历史说明

这些实验稿曾尝试统一以下视觉变量，但该实现结果已经停止采用：

- 统一字体层级、间距、边界、状态、焦点、图标语义与组件反馈；
- 普通客户端提供五套主要主题色：`Ocean / Rose / Mint / Violet / Amber`；
- 每套主题支持浅色、深色或按客户端能力跟随系统；
- **ExtJS 是例外：固定一套高密度企业主题，不提供多主题色或用户皮肤切换**；
- BigScreen 默认固定深色，仅切换主主题色；
- 主题色只改变 Accent 相关 Token，不改变布局、字体、圆角档位和业务语义色。

## 项目目录

- `Web/`：互联网内容、社交、商城、会员、创作、个人文件。
- `H5/`：互联网移动 Web。
- `UniApp/`：互联网移动客户端。
- `Electron/`、`Wpf/`：互联网桌面客户端。
- `AdminWeb/`：现代生产管理与运营后台。
- `ExtJS/`：高密度生产管理工作区，固定主题。
- `UniAppWork/`：独立生产管理移动端。
- `PartnerPortal/`：供应商、客户、外协单位外部企业协作门户。
- `BigScreen/`：只读经营、制造、校园展示端。
- `shared/`：Aster 公共静态 Token、组件壳与主题演示逻辑。

## 产品边界

互联网互动端 `Web / H5 / UniApp / Electron / WPF` 不承载 OA、ERP、School、Workflow 办理或 MES。

生产管理端 `AdminWeb / ExtJS / UniAppWork` 承载内部 OA、ERP、School、Workflow、图纸/MES。

`PartnerPortal` 是独立外部企业协作产品，不调用内部 ERP Admin API；`BigScreen` 只读。

## 使用限制

- 不继续补页。
- 不再做视觉验收。
- 不从本目录复制页面布局或组件样式到真实项目。
- 如需继续 UI 设计，应直接基于真实客户端、正式设计文档和新的用户确认结果推进。

## 历史入口

## 验证

2026-10-03 使用 Node 扫描 `Static/` 全部 61 个 HTML，本地 `href/src` 断链为 0。校验脚本为临时文件，验证后已删除。


`Static/index.html` 仍可用于查看历史实验结果，但仅供回溯，不代表当前设计方向。
