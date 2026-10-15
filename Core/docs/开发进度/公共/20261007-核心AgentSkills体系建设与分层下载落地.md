# 核心 Agent Skills 体系建设与全量官方/社区/工程专属技能落地进度文档

- **记录日期**：2026-10-07 20:45
- **执行角色**：CoreAgent
- **关联需求**：挖掘并补齐当前工程（PEMS 与 ERP_A）急需的大屏驾驶舱设计、数据库调优、UniApp 跨端小程序、工作流引擎、WPF 桌面端及高阶架构技能

---

## 1. 落地成果总结
已完成第二批工程级核心 Skills 的精准挖掘、自主构建与多端部署。全系统标准化技能总数现已达到 **44 套**，涵盖大屏可视化、数据库治理、移动跨端、审批流引擎、桌面端及 ECC 架构套件：
- **PEMS 工作区（项目根目录）**：`d:\Project\PEMS\.agents\skills/`（44 套）
- **ERP_A 项目根目录（企业专属）**：`D:\Project\ERP_A\.agents\skills/`（11 套核心专项技能）
- **系统全局配置（跨所有工程通用）**：`C:\Users\29125\.gemini\config\skills/`（44 套）

---

## 2. 本次新增落地的高价值技能矩阵

### 一、大屏与可视化专项
1. **`bigscreen-cockpit-design`**（大屏可视化与驾驶舱设计）
   - **适用**：PEMS `Static/BigScreen`、ERP_A `eSMS_BI`、生产监控驾驶舱。
   - **核心**：16:9/21:9 等比自适应缩放（防拉伸变形）、深海科技蓝调色板、ECharts 5 渐变发光图表、数字跳动翻牌器、ResizeObserver 防抖与高吞吐增量刷新防内存泄漏。

### 二、数据库与性能治理专项
2. **`database-optimization-tuning`**（数据库调优与 SQL 治理）
   - **适用**：PEMS 容量高并发治理、PostgreSQL 慢查询、ERP_A Oracle 执行计划优化。
   - **核心**：EXPLAIN (ANALYZE, BUFFERS) 执行计划剖析、复合索引最左匹配、覆盖索引（Index Only Scan）、游标分页（Keyset Pagination）治理深分页、`SKIP LOCKED` 解决高并发任务竞争。
3. **`benchmark-methodology`**（基准压测方法论，来源：ECC 27.4W⭐）
   - **适用**：高并发压测、容量治理、接口吞吐量与延迟瓶颈定位。

### 三、跨端移动端与小程序专项
4. **`uniapp-miniprogram-enterprise`**（移动跨端与微信小程序规范）
   - **适用**：PEMS `Static/UniApp`、ERP_A `eMarineApp-uniapp`、`ESMS_WE_APPLET`。
   - **核心**：条件编译语法标准、微信主包 2MB 限制与分包预加载治理、iOS 安全区适配、自定义导航栏胶囊垂直居中对齐、长列表性能优化。

### 四、业务流程与工作流专项
5. **`workflow-engine-design`**（企业级工作流与状态机引擎）
   - **适用**：PEMS `Workflow V2` 待办中心、ERP_A `18-审批流引擎`。
   - **核心**：流程定义/实例/任务三层领域模型、CommandId 幂等防重入、AND/OR 会签网关、审批通过事件驱动业务单据流转（Outbox 模式双向解耦）。

### 五、桌面端与架构质量专项
6. **`wpf-mvvm-desktop`**（现代化 WPF 桌面客户端开发）
   - **适用**：PEMS `Static/Wpf` 工业客户端。
   - **核心**：CommunityToolkit.Mvvm 源生成器、异步 UI 线程调度防假死、XAML 资源字典主题动态切换、海量数据虚拟化渲染。
7. **`e2e-testing`**（端到端测试与集成验证，来源：ECC 27.4W⭐）
8. **`mcp-server-patterns`**（MCP 服务工程模式，来源：ECC 27.4W⭐）
9. **`agent-introspection-debugging`**（Agent 自省与深度排障，来源：ECC 27.4W⭐）

---

## 3. 全量 44 套技能总览与调用机制
- **Claude 官方技能**：19 套（元技能构建、MCP、测试、文档处理、UI审美等）
- **开源旗舰技能**：16 套（安全审计、代码审查、记忆反思、极简化、TDD、API设计等）
- **企业业务专精**：9 套（ERP_A C#后端、ERP_A ExtJS前端、大屏驾驶舱、DB调优、UniApp跨端、工作流引擎、WPF客户端、PEMS C#架构、PEMS ExtJS前端）

所有技能均通过 Antigravity 渐进式披露规范，Agent 在执行对应领域开发时即可自动触发标准引导。
