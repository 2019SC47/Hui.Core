# PEMS 开发文档导航

从 [全线联动开发方案](全线联动开发方案.md) 了解当前目标、产品边界、实施顺序和验收，再按任务阅读专项路线与规范。

## 产品与实施

| 入口 | 内容 |
|---|---|
| [全线联动开发方案](全线联动开发方案.md) | 2026-10-02工作区基线、逐模块/逐项目实施、首批任务与跨端验收 |
| [方案与实施进度总览](方案与实施进度总览.md) | 当前真实状态、确认保留的扩展方向与下一步优先级 |
| [产品模块规划](产品模块规划.md) | 现有二十个 Core 模块与后续业务功能 |
| [扩展与演进约定](设计/扩展与演进约定.md) | 数据、协议、宿主与基础设施扩展 |
| [未来扩展业务与平台规划](设计/未来扩展业务与平台规划.md) | CRM/WMS/QMS/EAM/APS、AI Platform、IntegrationHub、Automation、Edge 等候选及启动条件 |
| [DocumentPlatform详细方案](设计/详细方案/26-DocumentPlatform详细方案.md) | 文档版本、预览处理，以及单/多文件下载、异步打包、缓存、Ticket 与 HTTP Range 断点续传 |
| [重点扩展实施方案](设计/详细方案/25-重点扩展实施方案.md) | 当前确定值得做的互联网、AI、平台和企业扩展，以及实际推进顺序 |
| [业务详细方案](设计/详细方案/README.md) | 2026-10-02目标重建：逐表字段、约束、接口、状态与实施批次 |
| [门户与各端UI重建](设计/详细方案/10-门户与各端UI重建方案.md) | 用户已选类bilibili门户；各端信息结构与首批草稿 |
| [AdminWeb与ExtJS布局](设计/详细方案/11-AdminWeb与ExtJS布局详细规划.md) | 现有骨架基础上的主题、主从、密度与模块页面规划 |
| [Core 路线](开发路线-Core.md) | 后端存量收口到制造与扩展 |
| [Web 路线](开发路线-Web.md) | 内容消费、创作、社交和交易 |
| [AdminWeb 路线](开发路线-AdminWeb.md) | 现代管理端 |
| [ExtJS 路线](开发路线-ExtJS.md) | 企业重数据管理端 |
| [H5 路线](开发路线-H5.md) / [UniApp 路线](开发路线-UniApp.md) | 移动 Web、小程序和 App |
| [Electron 路线](开发路线-Electron.md) / [WPF 路线](开发路线-WPF.md) | 桌面客户端 |
| [PartnerPortal 路线](开发路线-PartnerPortal.md) | 外部供应商、客户与外协企业协作门户 |
| [BigScreen 路线](开发路线-BigScreen.md) | 规划中的只读可视化项目 |

## 正式规范与专项设计

- [根开发规则](../AGENTS.md)、[Core 架构](../Core/docs/01-架构与分层.md)、[API 基础约定](../Core/docs/API基础约定.md)、[数据与事务](../Core/docs/数据与事务约定.md)、[UI 规范](UI设计规范.md)。
- [Workflow V2 完整方案](../Core/docs/设计/Workflow动态表单与流程平台完整方案.md)。
- [ERP](设计/详细方案/06-ERP详细方案.md)、[School](设计/详细方案/07-School详细方案.md)、[OA](设计/详细方案/03-OA详细方案.md)。
- [制造 / 图纸 / MES](设计/详细方案/09-制造图纸MES详细方案.md)、[PartnerPortal](设计/详细方案/21-PartnerPortal详细方案.md)、[BigScreen](设计/详细方案/22-BigScreen详细方案.md)、[AI Platform](设计/详细方案/23-AIPlatform详细方案.md)。

历史 Agent 交流和 Core 开发进度保留审计价值；已被当前正式方案完整覆盖的旧路线、旧优化稿和阶段性草案不再保留在 `docs`。

## 进度与协作

[Core 进度总览](../Core/docs/开发进度总览.md) 指向公共和各项目进度；[Agent 交流规则](../agents交流/README.md) 说明跨端确认与完成记录方式。已存在端点以 Core 源码、API 基础约定和项目进度为准；历史接口交接稿不再作为正式契约保留。
