# GitHub 顶流热门 AI Agent Skills / Rules / 架构设计知识库全景指南

> 本文档基于全球 GitHub 开源社区中获得超高关注度（Star 数万以上）、并在实际工程落地与 Agentic Coding（包括 Claude Code、Cursor、Windsurf、Copilot、Cline 等）中被全球资深工程师高频采用的 Skill、Rules、System Prompts 与架构规范进行系统化提炼与整理。

---

## 目录索引
- [一、GitHub 顶流开源项目与星标榜 (Top Star Repositories)](#一github-顶流开源项目与星标榜-top-star-repositories)
- [二、UI/UX 前端工程与现代设计系统 Skill](#二uiux-前端工程与现代设计系统-skill)
- [三、代码逻辑、整洁架构与性能优化 Skill](#三代码逻辑整洁架构与性能优化-skill)
- [四、Agent 自主编排与长任务执行 Skill](#四agent-自主编排与长任务执行-skill)
- [五、直接可用的生产级 Skill / Rules 配置模板](#五直接可用的生产级-skill--rules-配置模板)

---

## 一、GitHub 顶流开源项目与星标榜 (Top Star Repositories)

| 仓库名称 / 创作者 | GitHub 链接 | Star 数量 | 核心定位与适用领域 |
|---|---|---|---|
| **awesome-cursorrules** (`patrickjs`) | [patrickjs/awesome-cursorrules](https://github.com/patrickjs/awesome-cursorrules) | **⭐ 30.2k+** | 汇聚全球最全的 `.cursorrules` 规则库，覆盖 React, Vue, Next.js, .NET/C#, Python, Rust, PostgreSQL, Tailwind, DDD 等。 |
| **awesome-chatgpt-prompts** (`f`) | [f/awesome-chatgpt-prompts](https://github.com/f/awesome-chatgpt-prompts) | **⭐ 115k+** | 全球 Star 最高的人格与专业角色 Prompt 集合，提供精准的角色注入与上下文限定模式。 |
| **modelcontextprotocol/servers** (`Anthropic`) | [modelcontextprotocol/servers](https://github.com/modelcontextprotocol/servers) | **⭐ 16.5k+** | Anthropic 官方倡导的 MCP 生态，提供数据库(PostgreSQL)、Git、文件系统、网页抓取等标准化 Agent Tools 接口。 |
| **fabric** (`danielmiessler`) | [danielmiessler/fabric](https://github.com/danielmiessler/fabric) | **⭐ 26.8k+** | 模块化 AI 提示词框架，将常见工程问题分解为“Patterns”（如代码审查、架构提取、写作微调、威胁建模等）。 |
| **MetaGPT** (`geekan`) | [geekan/MetaGPT](https://github.com/geekan/MetaGPT) | **⭐ 46.5k+** | 多智能体协作框架，将产品经理、架构师、项目经理、工程师标准化为 SOP 角色流水线。 |
| **autogen** (`microsoft`) | [microsoft/autogen](https://github.com/microsoft/autogen) | **⭐ 36.8k+** | 微软开源的多 Agent 对话与协作平台，强调事件驱动、人机协作与长任务自律推进。 |
| **prompt-engineering-guide** (`dair-ai`) | [dair-ai/Prompt-Engineering-Guide](https://github.com/dair-ai/Prompt-Engineering-Guide) | **⭐ 55.4k+** | 提示词工程权威指南，涵盖 Few-shot、Chain-of-Thought (CoT)、ReAct、Directional Stimulus 等顶尖推理策略。 |

---

## 二、UI/UX 前端工程与现代设计系统 Skill

现代 Web 与跨端界面不再仅仅是“页面布局”，而是需要兼顾视觉美学、自适应响应、微交互、无障碍性（a11y）与组件设计体系。

### 1. 核心设计原则 (Design Principles Skill)
- **视觉层级 (Visual Hierarchy)**：
  - 严格遵守 `60-30-10` 色彩分布法则（60% 主背景基色、30% 次级结构/卡片色、10% 重点高亮强调色）；
  - 字号排版梯度：建立明确的 Type Scale（Display 32px+, Title 20-24px, Body 14-16px, Caption 12px），避免混乱字号；
- **现代美学风格适配 (Aesthetics Adaptation)**：
  - **Glassmorphism (柔光磨砂)**：`backdrop-filter: blur(12px-24px)` + 半透明边框 `rgba(255,255,255,0.12)` + 径向微光阴影；
  - **Dark High-Density (极客暗黑/工业驾驶舱)**：OLED 纯黑或高深蓝灰背景（`#090D16`, `#0F172A`），高对比度发光色（Cyan `#00F2FE`, Neon Green `#10B981`, Amber `#F59E0B`）；
  - **Swiss International (瑞士理性主义)**：直角 0px、不对称网格、强烈的黑白对比与纯色点缀；
- **微交互与动效曲线 (Micro-interactions & Motion)**：
  - 避免线性线性补间（`linear`），统一使用自然弹性缓动曲线：`cubic-bezier(0.16, 1, 0.3, 1)`；
  - 悬停（Hover）位移不超过 2~4px，并伴随柔和阴影漫射（Drop Shadow Diffusion）；
  - 按钮加载状态具备 Inline Spinner，操作完成后给出渐入式 Toast，消除用户认知断层。

### 2. 现代响应式与工程规范 (Modern Responsive & Component Skill)
- **容器查询与流式布局**：优先使用 `CSS Grid (repeat(auto-fit, minmax(280px, 1fr)))` 与 Container Queries，替代僵化的全屏媒体查询；
- **相对路径与零 404 原则**：所有静态资源、脚本、样式表必须采用严格的相对路径解析，禁止写死绝对路径；
- **事件代理与无死链**：所有按钮、链接、卡片必须具备清晰的状态响应，拦截无意义 `#` 跳顶，提供真实 Mock 弹窗与行级反馈。

---

## 三、代码逻辑、整洁架构与性能优化 Skill

### 1. 架构与依赖原则 (Clean Architecture & Boundary Skill)
- **单向依赖原则**：
  - `Domain (领域核心)` 绝对纯粹，零外部基础设施依赖；
  - `Application (应用服务)` 编排用例，负责 DTO 映射与业务契约；
  - `Infrastructure (数据访问/外部服务)` 实现接口；
  - `Presentation / HttpApi` 负责路由与 HTTP 传输协议；
- **反模式严禁**：
  - 严禁创建万能 `Common / Utils / Helpers` 垃圾场；
  - 严禁建立无意义的多层 Repository 套娃；
  - 严格区分管理端与用户端 API，禁止将后台接口与前台接口混杂在同一个 Controller。

### 2. 高性能数据库与 ORM 原则 (Database Performance Skill)
- **杜绝循环单条写库与 N+1 查询**：
  - 批量读取：先收集 ID 集合，单次 `WHERE Id IN (...)` 查询到位；
  - 批量分批阈值：适度控制在 1000~3000 条，不搞无脑 100 逐条分批；
  - 能批量条件更新（`UPDATE ... WHERE ...`）绝不先循环 Select 实体再逐条 Save；
- **事务一致性约定**：
  - 事务统一由工作单元（`IUnitOfWork`）接管，严禁在应用服务中随手手动 `BeginTran`；
  - 业务状态自愈：支持并发乐观锁或行级版本控制，防止脏写。

### 3. 代码整洁度与注释风格 (Clean Code & Comments Skill)
- **注释只解释“为什么 (Why)”，绝不解释显而易见的“做什么 (What)”**；
- 严禁流水账式日志注释、禁止 AI 自述式注释（如 `// Here we optimize...`）；
- 异步方法强制以 `Async` 结尾，语义清晰。

---

## 四、Agent 自主编排与长任务执行 Skill

在 AI 独立执行 30~60 分钟以上的大型复杂工程任务时，必须具备自主执行策略与防早退自律机制。

### 1. 时间红线与自主推进法则 (Time Horizon & Self-Discipline Skill)
- **精确时间锚点**：
  - 任务启动时，必须使用终端时间命令（如 `Get-Date` / `date`）记录基准起点；
  - 计算允许最早提交时间（如 `Start + 60min`）；
  - 在未达到该时间前，**严禁向用户发问、严禁提前结束提交**；
- **阶段性推进与滚动排期 (Milestone Rollout)**：
  - 将大任务分解为多轮次交付（如：第 1 轮攻坚核心阻断 -> 第 2 轮打通交互链路 -> 第 3 轮多风格适配与全站校验 -> 第 4 轮自动化冒烟与边界自检）；
  - 每轮完成后，重新校准时间戳与剩余工期，按剩余时间平滑展开更多高价值改进。

### 2. 自动化自检与零假设法则 (Zero-Assumption Verification Skill)
- **不凭猜测与记忆**：以实际磁盘文件、代码状态、终端编译输出为唯一真理；
- **测试闭环原则**：
  - 编写或修改代码后，必须运行对应的自测脚本（如语法检查、相对路径校验、单元测试或 smoke test）；
  - 确认变更 Diff 无夹带、无污染。

---

## 五、直接可用的生产级 Skill / Rules 配置模板

### 模板 1: 前端现代化 UI/UX 设计规范 (现代 Web & Tailwind & 微交互)
```yaml
name: modern-frontend-design-skill
description: 现代前端设计美学与高保真交互规范
rules:
  - rule: "采用现代设计代币 (Design Tokens) 管理色彩与排版，确保深浅主题与高对比度无障碍支持。"
  - rule: "所有容器优先使用流式 Grid 与 Flexbox 自适应布局，禁止写死固定像素宽高。"
  - rule: "按钮必须具备 hover、active、focus-visible、loading 与 disabled 五种完整交互状态。"
  - rule: "弹窗与抽屉具备高斯模糊背景遮罩 (backdrop-filter: blur(8px))，并支持 Escape 键与外层点击关闭。"
  - rule: "全站静态链接必须采用严格相对寻址，禁止使用以根目录开头的绝对路径或外链假死链。"
```

### 模板 2: 领域驱动设计与整洁后端规范 (Clean Architecture .NET / Java)
```yaml
name: clean-architecture-backend-skill
description: 后端领域分层、高性能数据访问与轻量化工程规范
rules:
  - rule: "Domain 层保持 POCO/POJO 纯粹性，不依赖任何第三方 ORM 或 Web 框架。"
  - rule: "Application 服务专注用例编排，统一使用 IUnitOfWork 维护事务生命周期。"
  - rule: "禁止在循环中进行数据库操作；批量查询必须收集 ID 后一次性处理。"
  - rule: "区分用户端 (Web/App) 与管理端 (Admin) API，两端路由与授权策略严格隔离。"
  - rule: "代码注释仅解释业务决策依据与非直观背景，杜绝冗余流水账注释。"
```

### 模板 3: Autonomous Long-Running Agent 自律执行规范
```yaml
name: autonomous-long-running-agent
description: 长任务自主推进与零早退执行规则
rules:
  - rule: "执行开始前必须运行终端命令打印精确起始时间，并严格核算要求执行时长。"
  - rule: "在时限未满前，保持自主推进，禁止打断用户、禁止提前交卷。"
  - rule: "遇到模糊或待填充内容时，依据现有业务模型与最佳实践主动补齐，不推诿不悬挂。"
  - rule: "任务结束前，必须运行验证脚本证明所有代码与链接 100% 正常，并在交付文档中如实记录全过程。"
```

---

## 六、针对 PEMS 统一单仓库的最佳实践映射指南

### 1. 多端设计系统与交互资产映射 (Cross-End Design System)
在 PEMS 统一单仓库下，覆盖了 10 个独立端项目与 10 大美学流派（共 100 套主题矩阵）。在实际工程中必须保持“设计语言统一，但形态高度适配场景”：
- **Web 门户端**：强调内容发现、轻量交互与个人技术空间（已集成毛玻璃个人信息悬浮名片层）；
- **AdminWeb 中台**：强调高清晰度表单、审批流转、租户隔离与角色权限（RBAC）；
- **ExtJS 制造 ERP**：强调高密度数据表格、BOM 树形解构、MRP 运算与经典桌面操作习惯；
- **BigScreen 全息驾驶舱**：吸收 ERP_A 优秀工业设计基因，强化 KPI 双轨对比（计划 vs 实际）、工序达成率流水与机台边缘遥测数据卡；
- **Netflix 技术视界**：极简纯黑底色 + 品牌红高亮，巨幕海报与分集抽屉，打造技术资产流媒体化新范式；
- **UniAppWork 现场 PDA**：拟真四角激光对焦条码扫描、工序快速报工、移动端待办审批时间轴。

### 2. 后端数据持久化与架构约束 (Backend & Database Baseline)
- **跨系统根标识统一为 `aster`**：PostgreSQL 数据库名固定为 `aster`；缓存命名空间 `aster:`、消息队列 `aster.`、监控度量 `aster_`；
- **接口边界绝对清晰**：管理端接口路由 `/api/v1/admin/...`，用户端路由 `/api/v1/...`，禁止在同一个 Controller 中混杂管理与用户接口；
- **数据访问黄金法则**：主 ORM 使用 SqlSugar，批量操作必须在内存收集 ID 集合后单次查库；批量更新必须使用条件更新，严禁在 `foreach` 中进行单条数据库读写。

---

## 七、Skill 四层分层架构体系 (Layered Taxonomy)

为了在工程中清晰解耦系统协议、架构哲学、技术栈标准与垂直业务，建立 4 层技能分层体系：

| 分层等级 | 层次名称 | 核心职责 | 典型代表 Skill |
|---|---|---|---|
| **Layer 0** | **Meta & Protocol (元协议与长任务自律)** | 控制 Agent 行为自律与推理模式 | ReAct、Chain-of-Thought (CoT)、60分钟时间红线自律、零假设证据验证 |
| **Layer 1** | **Architecture & Principles (通用架构与整洁代码)** | 跨技术栈通用的架构哲学与约束 | Clean Architecture、DDD 充血聚合根、防腐层 ACL、管理/用户 API 隔离 |
| **Layer 2** | **Specialized Toolchain & Performance (技术栈标准与调优)** | 绑定具体框架/中间件的深度工程规范 | Tailwind/Radix Tokens、PostgreSQL 批量读写调优、Playwright 无假等待、OWASP 审计 |
| **Layer 3** | **Domain & Business Workflows (垂直业务场景 SOP)** | 垂直业务领域的端到端业务流 | MOM 制造全息协同、ERP 采购/发票单据流、电子荷兰式逆向竞价、现场 PDA 扫码 |

---

## 八、主流 AI Agent 工具导入与挂载操作说明

详细配置文件规范与各平台实操模板见配套白皮书：[《主流 AI Agent 工具 Skills 与 Rules 导入实操全景指南》(agent-skills-import-guide.md)](./agent-skills-import-guide.md)。

各主流平台的快速挂载路径与方式如下：
1. **Google Antigravity (AGY)**：
   - 路径：工作区 `.gemini/antigravity/skills/<skill-name>/SKILL.md` 或全局 `builtin/skills/`；
   - 格式：标准 YAML Frontmatter (`name`, `description`) 声明，配合 Markdown 指令与 MCP 工具。
2. **Cursor**：
   - 路径：根目录 `.cursorrules`（全局）或 `.cursor/rules/*.mdc`（按文件通配 globs 动态触发）。
3. **Claude Code (Anthropic CLI)**：
   - 路径：项目根目录 `CLAUDE.md` + 用户级 `~/.claude/claude_desktop_config.json`（MCP Servers 挂载）。
4. **Windsurf (Codeium)**：
   - 路径：项目根目录 `.windsurfrules`，约束 Cascade 对话与工具链。
5. **GitHub Copilot Workspace**：
   - 路径：`.github/copilot-instructions.md`，深度定制 Copilot 编码倾向。
6. **Cline / Roo Code (VS Code Extension)**：
   - 路径：项目根目录 `.clinerules`，支持自律测试与自动化修复循环。
7. **MetaGPT / AutoGen**：
   - 方式：通过 Python 角色类定义注入 `system_message` 与 `Action` SOP 流程。


