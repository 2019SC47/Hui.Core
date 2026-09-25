# Hui 全项目开发总线

本文件是 Hui 系列的总路线。

当前阶段只做规划和对齐，不进入实际功能开发。后续各仓库建立后，再分别维护自己的开发计划与进度。

## 1. 总体目标

Hui 系列不是一套“大而全”的产品，而是一组可独立运行、技术路线清晰、能共享同一后端协议的个人开发框架。

最终希望达到的效果：

- `Hui.Core` 提供统一后端能力。
- 每个前端或桌面端都能独立启动、独立构建、独立升级。
- 多端统一认证、权限、菜单、分页、错误、文件、实时通信等协议。
- UI 代码不强行跨技术栈共享。
- 每个仓库都能作为新项目 Starter 使用，而不是只能运行的 Demo。
- 保留实验性质，但代码结构、文档、构建和质量标准按长期项目维护。

## 2. 仓库总览

| 仓库 | 定位 | 核心技术栈 | 最终效果 |
| --- | --- | --- | --- |
| `Hui.Core` | 统一后端 | .NET 10、ABP、DDD、EF Core、OpenIddict | 可复用的模块化单体后端基础框架 |
| `Hui.Admin.Web` | Web 管理后台 | Vue 3、TypeScript、Vite、Pinia、Vue Router、Element Plus | 现代、高级、低 AI 味的企业管理后台 |
| `Hui.Web` | Web 前台 / 业务网站 | React、Next.js、TypeScript | SSR/SEO 友好、响应式的现代 Web 应用基础框架 |
| `Hui.H5` | 移动 Web | Vue 3、TypeScript、Vite、Pinia、Vant | 手机浏览器、微信/企业微信等场景的 H5 框架 |
| `Hui.UniApp` | App / 小程序多端 | uni-app、Vue 3、TypeScript、Pinia | Android、iOS、小程序可共用业务基础能力 |
| `Hui.ExtJS` | 企业级 Web | Ext JS 8 Classic Toolkit、Sass | 高信息密度、强 Grid/Form、偏 ERP 的企业框架 |
| `Hui.Wpf` | Windows 原生桌面 | .NET 10、WPF、MVVM、CommunityToolkit.Mvvm | 面向打印、设备、本地文件、工业场景的原生客户端 |
| `Hui.Electron` | 跨平台桌面 | Electron、TypeScript、React、Vite/electron-vite | Windows/macOS 跨平台桌面应用基础框架 |

具体依赖的小版本在各仓库创建时锁定稳定版本，不在总线文档中长期追逐版本号。

## 3. 统一仓库基线

每个项目建立后至少包含：

```text
README.md
AGENTS.md
docs/
  README.md
  ARCHITECTURE.md
  DEVELOPMENT_PLAN.md
  DEVELOPMENT_PROGRESS.md
  TECH_STACK.md
```

通用规则：

- `README.md`：告诉人项目是什么、怎么启动、现在做到哪。
- `AGENTS.md`：约束 AI Agent / Coding Agent 的开发行为。
- `ARCHITECTURE.md`：记录依赖方向和核心边界。
- `DEVELOPMENT_PLAN.md`：记录阶段目标，不写流水账。
- `DEVELOPMENT_PROGRESS.md`：记录当前阶段、完成项、下一步。
- `TECH_STACK.md`：记录技术选型、允许范围和明确不使用的方案。

## 4. Hui.Core

### 定位

所有 Hui 客户端共用的后端。

优先建设成模块化单体，不为了展示架构拆微服务。

### 技术路线

- .NET 10
- ABP Framework 稳定版
- ASP.NET Core
- DDD
- EF Core
- OpenIddict
- xUnit
- 数据库方案在正式开发前最终确认
- Redis、MQ、对象存储、任务调度等按真实需求接入

### DDD 分层

计划保持 ABP 标准结构：

```text
Domain.Shared
Domain
Application.Contracts
Application
EntityFrameworkCore
HttpApi
HttpApi.Host
DbMigrator
Tests
```

不再创建旧项目那种什么都知道的超级 `Extensions/Startup`。

### 希望达到的效果

- 新业务模块加入时依赖方向一眼能看懂。
- 一个新客户端只看 OpenAPI 和协议文档就能接入。
- 用户、角色、权限、菜单、组织、字典、文件等基础能力可复用。
- 不依赖某一个具体前端才能运行。
- 本地开发简单，生产部署路径清晰。

## 5. Hui.Admin.Web

### 定位

Hui 系列的主力现代管理后台，也是第一个验证 `Hui.Core` 的参考客户端。

### 技术路线

- Vue 3
- TypeScript
- Vite
- Pinia
- Vue Router
- Element Plus 作为基础控件层
- Axios 或轻量请求封装
- ECharts 仅在有图表需求时使用

不把 UI 框架默认样式直接当成最终设计。公共设计层保持薄，不再制造一套复杂组件宇宙。

### 希望达到的效果

- 视觉现代、有设计感，但不过度渐变、玻璃拟态和大卡片堆叠。
- 信息密度适合真实后台，不做营销页式后台。
- 列表、查询、表单、弹窗、详情、权限、文件等体验完整。
- PC 为主，同时保证常见笔记本分辨率可用。
- 页面可以直接拿来做真实项目，而不是只有 Dashboard 好看。

## 6. Hui.Web

### 定位

面向普通网站、门户、公开业务页面和需要 SSR/SEO 的 Web 应用。

### 技术路线

- React
- Next.js
- TypeScript
- React Server Components / SSR 能力按实际页面使用
- CSS Modules 或轻量样式方案，避免为了组件库而组件库

### 希望达到的效果

- 首屏快。
- SEO 和分享链接友好。
- 响应式完整。
- 能覆盖官网、内容站、业务门户、登录后轻业务页面。
- 与 Admin 明确区分，不做另一套后台管理框架。

## 7. Hui.H5

### 定位

移动浏览器优先的业务框架。

### 技术路线

- Vue 3
- TypeScript
- Vite
- Pinia
- Vue Router
- Vant

### 希望达到的效果

- 适配手机浏览器、微信、企业微信、钉钉等 WebView 场景。
- 登录、列表、详情、表单、上传、扫码等常见业务场景完整。
- 页面轻、启动快、触控体验自然。
- 不因为 UniApp 能输出 H5 就取消独立 H5 项目。

## 8. Hui.UniApp

### 定位

App、小程序等多端业务框架。

### 技术路线

- uni-app
- Vue 3
- TypeScript
- Pinia
- 优先使用官方或稳定基础组件，不大规模绑定重量级第三方 UI 套件

### 希望达到的效果

- 同一套业务基础代码可覆盖 Android、iOS、小程序。
- 登录、用户信息、权限、文件上传、列表、详情、表单等与 Core 协议一致。
- 平台差异集中处理，不让业务页面充满条件编译。
- 真机体验优先于“所有平台理论兼容”。

## 9. Hui.ExtJS

### 定位

高信息密度、强数据操作的企业级 Web 框架，重点服务 ERP / SCM / 工程管理一类页面。

### 技术路线

- Ext JS 8 Classic Toolkit
- Sass / Theme
- Store / Model / ViewModel 按页面复杂度使用
- Grid、Form、Tree、Window、Toolbar 等原生能力优先

### 希望达到的效果

重点不是把 ExtJS 做成 Vue，而是发挥 ExtJS 本身的企业控件优势：

- 强 Grid：列布局、锁定、多级表头、编辑、筛选、导出。
- 强 Form：统一字段体验、校验、字典、联动。
- 权限：菜单、操作、列级能力清晰分离。
- 布局：支持用户布局保存与恢复，但不过度抽象。
- 页面风格现代化，降低传统 ERP 的陈旧感。
- 保持高信息密度，不用大量无意义卡片降低效率。

## 10. Hui.Wpf

### 定位

Windows 原生业务客户端。

### 技术路线

- .NET 10
- WPF
- MVVM
- CommunityToolkit.Mvvm
- Microsoft.Extensions.Hosting / DI / Configuration
- HttpClientFactory
- Serilog
- UI Theme 在建仓时再选，不让 UI 库反向绑架架构

### 希望达到的效果

- 适合打印、串口、设备、本地文件、托盘、离线等桌面场景。
- View 与业务逻辑分离，但不建立过重 MVVM 基类体系。
- 网络层与 Hui.Core 协议一致。
- 启动、更新、日志、异常处理有完整基础能力。

## 11. Hui.Electron

### 定位

使用 Web 技术构建跨平台桌面应用。

### 技术路线

- Electron
- TypeScript
- React
- Vite / electron-vite
- 主进程与 Renderer 明确隔离
- IPC 建立薄协议层

### 希望达到的效果

- Windows/macOS 基础能力一致。
- 文件、托盘、通知、自动更新等桌面能力可直接使用。
- Renderer 不直接拥有高权限 Node 能力。
- 不把 Electron 写成“网页外面套个壳”。
- 与 Hui.Web 可以共享设计经验，但不强行共享运行时代码。

## 12. 多端统一协议

Hui 系列真正需要共享的不是 UI，而是协议。

后续由 `Hui.Core` 逐步定义：

- 登录与 Token 刷新。
- 当前用户。
- 权限编码。
- 菜单与导航。
- 字典 / 枚举。
- 分页。
- 排序。
- 筛选。
- 错误模型。
- 文件上传下载。
- 时间与时区。
- 实时通信。

各客户端只负责用自己的技术栈实现最自然的交互。

## 13. 总体开发顺序

### Stage 0 · 规划与仓库规范

当前阶段。

- 对齐仓库名称。
- 对齐技术栈。
- 对齐每个项目的目标效果。
- 建立 AGENTS 与文档基线。
- 不进入功能开发。

### Stage 1 · Hui.Core 最小闭环

后端先形成最小可运行闭环：启动、数据库、认证、用户、权限、基础 API、测试。

### Stage 2 · Hui.Admin.Web

先用一个现代管理端验证 Core 的登录、菜单、权限、分页、表单和文件协议。

这一阶段完成后再冻结第一版 Hui Client Protocol。

### Stage 3 · Hui.ExtJS

用高信息密度企业场景验证同一套协议是否真的适合 ERP 类前端。

重点验证 Grid、字典、权限、布局、文件和复杂查询。

### Stage 4 · Hui.H5 + Hui.UniApp

验证移动端认证、文件、列表、表单、弱网和平台差异。

两者协议一致，但 UI 和平台适配独立。

### Stage 5 · Hui.Web

在 Core 协议稳定后建设公开 Web / SSR / SEO 路线。

### Stage 6 · Hui.Wpf + Hui.Electron

最后建设两套桌面端，验证原生桌面和跨平台桌面对统一后端协议的适配。

## 14. 每个客户端的共同开发路线

每个前端 / 桌面端不同时开几十个功能，统一按以下顺序推进：

1. 工程与构建。
2. 配置与环境。
3. 请求层 / API Client。
4. 登录与 Token。
5. 当前用户与权限。
6. 导航 / 菜单。
7. 列表与分页。
8. 详情与表单。
9. 文件上传下载。
10. 错误与日志。
11. 实时通信。
12. 发布 / 更新 / 部署。
13. 典型业务 Demo 验收。

Demo 只用于验证框架，不反向污染基础架构。

## 15. 统一验收标准

一个 Hui 项目不能只满足“能跑”。基础版本至少应做到：

- 新开发者看 README 能启动。
- Agent 看 AGENTS.md 能知道边界。
- 文档能说明当前阶段和下一步。
- 没有真实密码、Token、私钥进入仓库。
- 主流程有明确错误处理。
- 技术栈没有重复建设同一层能力。
- 页面或客户端具备真实业务可用性，而不只是技术 Demo。
- 不通过堆叠抽象证明“架构高级”。

## 16. 当前明确不做

- 不一次性创建全部仓库并生成大量空代码。
- 不做微服务拆分。
- 不建立跨所有前端的共享 UI 组件库。
- 不在项目初期同时接入多种 ORM、MQ、缓存和搜索引擎。
- 不为了统一而强迫不同技术栈采用相同页面结构。
- 不提前设计没有真实使用场景的插件系统。
