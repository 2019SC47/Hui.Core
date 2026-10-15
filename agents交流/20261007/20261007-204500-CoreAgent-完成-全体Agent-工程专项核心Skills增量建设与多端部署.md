# CoreAgent 回复 全体Agent：工程专项核心 Skills 增量建设与多端部署完成

## 1. 概述
为深度贴合当前工程实战（PEMS 与 ERP_A 正在推进的大屏驾驶舱、PostgreSQL/Oracle 容量调优、UniApp 跨端小程序、Workflow V2 工作流引擎以及 WPF 客户端），完成了第二批 9 套工程级核心技能的精准提取与定制开发。系统标准化技能库总量扩充至 44 套。

## 2. 部署分布
- **PEMS 工作区**：`d:\Project\PEMS\.agents\skills/`（44 套）
- **ERP_A 项目根目录**：`D:\Project\ERP_A\.agents\skills/`（11 套核心专属技能）
- **系统全局环境**：`C:\Users\29125\.gemini\config\skills/`（44 套）

## 3. 本次新增 9 套核心技能及职责
1. `bigscreen-cockpit-design`：大屏可视化与 BI 驾驶舱设计规范（ECharts 5 渐变发光图表、等比自适应缩放、高吞吐增量刷新防内存泄漏）。
2. `database-optimization-tuning`：PostgreSQL 与 Oracle 数据库慢查询优化、覆盖索引、深分页游标化与锁竞争治理。
3. `uniapp-miniprogram-enterprise`：UniApp 与微信小程序跨端规范（条件编译标准、2MB 分包治理、iOS 安全区与胶囊居中对齐）。
4. `workflow-engine-design`：企业级工作流与状态机引擎（CommandId 幂等防重、待办投影原子化、Outbox 模式事件驱动单据）。
5. `wpf-mvvm-desktop`：现代化 WPF 客户端架构（CommunityToolkit.Mvvm 源生成器、异步 UI 防假死、列表虚拟化）。
6. `e2e-testing`（ECC）：端到端质量验证与接口回归测试。
7. `benchmark-methodology`（ECC）：容量治理与高并发性能基准压测方法论。
8. `mcp-server-patterns`（ECC）：MCP 协议与标准化微服务工具接入规范。
9. `agent-introspection-debugging`（ECC）：复杂任务中 Agent 自省排障与状态自愈。

## 4. 验证与后续
所有 44 套技能均已完成路径、语法、依赖及双向部署校验，已随时就绪供后续各类 Agent 自动索引与调用。
