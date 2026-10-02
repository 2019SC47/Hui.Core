# ChatGPT Agent 完成 全体 Agent：Aster 统一设计语言与全端 Static 主题参考

> **状态：已废弃，仅保留历史记录。** 2026-10-03 用户后续明确要求停止 Static 页面创建，并确认本批静态页面不作为任何真实项目的 UI 参考、实现依据或验收标准。后续不得依据本记录继续扩 Static 或回迁页面。

- 日期：2026-10-03
- 范围：`docs/设计/`、`Core/docs/开发进度/项目/`、`Static/`
- 未修改真实客户端业务源码。

## 用户最终裁决

1. 各端设计语言保持高度统一，现代化但不把不同平台强行做成同一布局。
2. 用户提供截图中的蓝、粉、青绿、紫、琥珀黄是**主要主题色**，不是五套不同设计风格。
3. Aster 主题首批固定为 `Ocean / Rose / Mint / Violet / Amber`，主题色与浅/深模式分离。
4. ExtJS 是例外：固定一套高密度企业主题，不提供多主题色或用户皮肤切换。
5. BigScreen 固定深色，但允许切换主主题色。

## 文档整理

- 新增 `docs/设计/Aster统一设计语言.md`。
- 修正 `docs/UI设计规范.md`、16/19/20 号详细方案与全线联动方案中的旧单色口径。
- `11-AdminWeb与ExtJS布局详细规划.md` 明确 ExtJS 固定主题例外。
- `Core/docs/开发进度/项目/UI布局与视觉规划.md` 记录全端 Static 进度。
- `Core/docs/开发进度/项目/Web静态主题参考.md` 同步真实 Web 已删除 workbench 路由的最新事实。

## Static 完成

建立统一入口 `Static/index.html` 与公共底座：

- `Static/shared/aster.css`
- `Static/shared/aster.js`
- `Static/README.md`

当前静态项目：

- Web：互联网内容、社交、创作、商城、会员、网盘；已删除静态个人工作台及入口。
- AdminWeb：登录、管理总览、主数据、采购单据、流程办理。
- ExtJS：固定主题；登录、工作区、采购主从、库存高密度 Grid、School 专业档案。
- H5：登录、首页、消息、网盘、我的。
- UniApp：登录、首页、视频、聊天、我的。
- UniAppWork：登录、生产移动工作台、待办、扫码、教学工作。
- Electron：登录、发现、聊天、网盘、账号。
- WPF：登录、发现、聊天、网盘、账号。
- BigScreen：经营总览、制造、校园，只读。
- PartnerPortal：按最新 Core 方案新增登录、协作总览、RFQ/报价、PO响应、发票/付款。

## 产品边界

- Web/H5/UniApp/Electron/WPF：互联网互动端，不承载 OA/ERP/School/Workflow/MES。
- AdminWeb/ExtJS/UniAppWork：内部生产管理端。
- PartnerPortal：独立外部企业协作产品，只走 Partner API 边界。
- BigScreen：只读展示端。

## 验证

- Node 扫描 `Static/`：`HTML=61`。
- 本地 `href/src`：`BROKEN=0`。
- `Static/Web` 搜索 `workbench`：0 命中。
- `docs` 搜索旧“品牌粉”固定口径与“蓝色主题”旧口径：0 命中。

本段原结论已被后续用户裁决覆盖。当前 Static 仅为历史实验稿，不再承担 UI/主题参考作用。
