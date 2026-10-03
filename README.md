# PEMS / Hui

个人长期开发仓库。

当前采用单仓库管理。后端、管理端、H5、小程序等项目都放在本仓库内，但保持独立目录和独立技术边界。

## 目录

- `Core/`：后端核心工程。
- `AdminWeb/`：管理后台。
- `H5/`：移动 H5。
- `UniApp/`：UniApp，小程序 / App。
- `Web/`：互联网 Web / 门户。
- `ExtJS/`：ExtJS 7 企业重数据管理端。
- `Wpf/`：Windows 原生互联网桌面端。
- `Electron/`：跨平台互联网桌面端。
- `UniAppWork/`：独立生产管理移动端。
- `BigScreen/`：只读实时可视化端。
- PartnerPortal：外部企业协作门户，方案完成、工程待实施。
- `docs/`：整个 Hui 仓库的架构、规划和 Agent 任务说明。

原则：一个 Git 仓库，各项目独立开发，不做跨技术栈的 UI 大共享层。

开发从[文档导航](docs/README.md)进入：十一项目完整路线、23个Core模块功能、跨端依赖、存量优化与容量演进分别维护。当前已有代码不代表完成真实链或发布验收，具体状态查项目进度。

## 启动

每个项目根目录都提供 `start.cmd`，双击或在命令行执行即可启动当前项目：

| 项目 | 启动命令 | 默认地址 |
|---|---|---|
| Core | `Core\start.cmd` | `http://localhost:5000` |
| AdminWeb | `AdminWeb\start.cmd` | `http://localhost:3000` |
| Web | `Web\start.cmd` | `http://localhost:5173` |
| H5 | `H5\start.cmd` | `http://localhost:5174` |
| UniApp | `UniApp\start.cmd` | H5 `http://localhost:5175` |
| Electron | `Electron\start.cmd` | 桌面端 |
| ExtJS | `ExtJS\start.cmd` | `http://localhost:1841/hui/` |
| Wpf | `Wpf\start.cmd` | 桌面端 |

仓库根目录执行 `start-all.cmd` 可一次启动全部项目。
