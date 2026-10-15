# 主流 AI Agent 工具 Skills 与 Rules 导入实操全景指南

> 本指南详细说明如何将标准化 AI Agent Skills / Rules 导入到当前业界主流的代码生成与自治 Agent 工具中（包括 Google Antigravity、Cursor、Claude Code、Windsurf、GitHub Copilot、Cline / Roo Code、MetaGPT、AutoGen 等），实现规范、约束与工具链的无缝挂载。

---

## 目录索引
1. [一、Skill 四层分层架构体系 (Layered Taxonomy)](#一skill-四层分层架构体系-layered-taxonomy)
2. [二、Google Antigravity (AGY) 导入与挂载规范](#二google-antigravity-agy-导入与挂载规范)
3. [三、Cursor (.cursorrules 与 .mdc 体系) 导入规范](#三cursor-cursorrules-与-mdc-体系-导入规范)
4. [四、Claude Code (CLAUDE.md 与 MCP 体系) 导入规范](#四claude-code-claudemd-与-mcp-体系-导入规范)
5. [五、Windsurf (.windsurfrules) 导入规范](#五windsurf-windsurfrules-导入规范)
6. [六、GitHub Copilot (.github/copilot-instructions.md) 导入规范](#六github-copilot-githubcopilot-instructionsmd-导入规范)
7. [七、Cline / Roo Code (.clinerules) 导入规范](#七cline--roo-code-clinerules-导入规范)
8. [八、MetaGPT / AutoGen 多智能体框架配置规范](#八metagpt--autogen-多智能体框架配置规范)

---

## 一、Skill 四层分层架构体系 (Layered Taxonomy)

为了避免将各类规则混杂为单一不可维护的超长 Prompt，我们将工程级 Skills 分为 4 个清晰解耦的层次：

```mermaid
graph TD
  L0["<b>Layer 0: Meta & Protocol (元协议与长任务自律)</b><br>ReAct 推理、思维链 (CoT)、时间红线自律、零假设验证"] --> L1["<b>Layer 1: Architecture & Principles (通用架构与整洁代码)</b><br>Clean Architecture 分层、DDD 领域模型、单向依赖、Admin/Consumer 隔离"]
  L1 --> L2["<b>Layer 2: Specialized Toolchain & Standards (技术栈标准与调优)</b><br>Tailwind/Radix Design Tokens、PostgreSQL 批量读写调优、Playwright E2E、OWASP 安全"]
  L2 --> L3["<b>Layer 3: Domain & Business Workflows (垂直业务场景 SOP)</b><br>MOM 制造全息协同、ERP 采购/发票单据流、电子逆向招投标、现场 PDA 报工"]
```

### 层次定义与职责
- **Layer 0 (元协议层)**：控制 Agent 自身的行为准则。包括时间红线坚守（如 60 分钟不早退）、终端命令证据核验、零假设原则（以代码和编译为准，不凭臆测）；
- **Layer 1 (通用架构层)**：跨技术栈通用的软件设计哲学。包括领域纯洁性、防腐层 (ACL)、避免大杂烩通用工具包、事务工作单元 (IUnitOfWork)；
- **Layer 2 (专项工具与性能层)**：绑定具体技术栈的最佳实践。例如 PostgreSQL 数据库批量查询 (收集 ID 单次查库)、CSS 变量 Design Tokens、无假等待 E2E 测试；
- **Layer 3 (垂直业务场景层)**：直接面向具体业务用例。例如工业 MOM 生产工单闭环、多轮荷兰式逆向竞价、现场 PDA 扫码过账。

---

## 二、Google Antigravity (AGY) 导入与挂载规范

Google Antigravity 采用文件系统目录驱动的专业技能体系（Skills System）。

### 1. 目录结构
在项目工作区或全局用户配置目录下创建对应技能文件夹：
```text
.gemini/antigravity/skills/<skill-name>/
├── SKILL.md            # 核心指令文件（必须包含 YAML Frontmatter）
├── scripts/            # 可选：辅助可执行脚本（Python / PowerShell / Node.js）
├── examples/           # 可选：参考实现用例与样板代码
└── resources/          # 可选：模板文件与资产
```

### 2. `SKILL.md` 文件格式模板
```yaml
---
name: clean-architecture-dotnet
description: 工业级 Clean Architecture 与高性能 PostgreSQL 数据访问规范
---

# Clean Architecture & Database Guidelines

## 核心原则
1. 严格遵守 Domain -> Application -> Infrastructure -> Presentation 单向依赖。
2. 批量数据库查询严禁在循环内逐条读取；统一先收集 ID 集合，单次 WHERE Id IN (...) 查库。
3. 批量更新使用条件更新，严禁先 Select 实体再逐条 Save。
```

### 3. 工具与 MCP 挂载
在 Antigravity 中，Skill 可以配合 MCP (Model Context Protocol) 工具使用。通过在系统提示词或 Skill 中声明工具的使用规范，Agent 能够在需要时自动调用对应的 `run_command`、`view_file` 或 MCP 扩展。

---

## 三、Cursor (.cursorrules 与 .mdc 体系) 导入规范

Cursor 支持项目根目录单文件规则，以及现代多文件条件触发规则。

### 1. 方式 A：经典项目级单文件 (`.cursorrules`)
在代码仓库根目录创建 `.cursorrules` 文件：
```markdown
# PEMS Engineering Rules for Cursor

- 语言与运行时: .NET 10, C# 13, PostgreSQL, SqlSugar.
- 静态页面规范: 必须 100% 相对寻址，严格遵循 60-30-10 配色法则与 Glassmorphism 设计代币。
- 数据库访问规范: 禁止 N+1 循环查库；大批量更新统一按 ~3000 条分批。
- 接口物理隔离: 管理端 /api/v1/admin/* 与用户端 /api/v1/* 接口必须分属不同控制器。
```

### 2. 方式 B：现代模块化条件规则 (`.cursor/rules/*.mdc`)
在项目根目录创建 `.cursor/rules/` 目录，按模块建立 `.mdc` 文件：
- **前端规则** (`.cursor/rules/frontend.mdc`)：
  ```markdown
  ---
  description: 前端组件与样式开发规范
  globs: "**/*.{html,css,js,vue,tsx}"
  ---
  - 所有按钮必须具备 hover、active、focus-visible 与 loading 四态反馈。
  - 严禁假死链接，所有跳转必须使用严格相对路径。
  ```
- **后端规则** (`.cursor/rules/backend.mdc`)：
  ```markdown
  ---
  description: 后端应用层与数据层开发规范
  globs: "**/*.cs"
  ---
  - 事务必须通过 IUnitOfWork 维护，业务层禁止显式 BeginTran。
  - 异步方法强制以 Async 结尾。
  ```

---

## 四、Claude Code (CLAUDE.md 与 MCP 体系) 导入规范

Claude Code (Anthropic 官方 CLI 工具) 深度读取根目录下的 `CLAUDE.md`，并支持标准化 MCP Servers。

### 1. `CLAUDE.md` 配置
在仓库根目录下放置 `CLAUDE.md`：
```markdown
# CLAUDE.md - PEMS Project Instructions

## Commands
- Build: `dotnet build`
- Test: `dotnet test`
- Link Check: `python Static/verify_all_links.py`
- Smoke Test: `python Static/test_static_smoke.py`

## Architecture Baseline
- Resource root name: `aster` (PostgreSQL db name is strictly `aster`).
- Database rules: Main ORM is SqlSugar; collect IDs before batch queries; avoid raw SQL.
- Commit rules: Follow Conventional Commits; always verify link integrity before commit.
```

### 2. MCP 配置文件集成
在 `~/.claude/claude_desktop_config.json` 或项目级的 `.claude.json` 中挂载工具：
```json
{
  "mcpServers": {
    "postgres": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-postgres", "postgresql://aster:pwd@localhost:5432/aster"]
    },
    "filesystem": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "D:\\Project\\PEMS"]
    }
  }
}
```

---

## 五、Windsurf (.windsurfrules) 导入规范

Windsurf (Codeium) 通过 `.windsurfrules` 控制 Cascade 的代码决策。

### 1. 配置文件放置
在项目根目录下创建 `.windsurfrules`：
```markdown
# Windsurf Cascade System Rules

## Behavior Guidelines
1. Always confirm facts via terminal execution and real files before proposing changes.
2. For long tasks, do not conclude early. Complete progressive multi-turn iterations.
3. Ensure zero broken links across all web applications.

## Technical Stack
- Backend: ASP.NET Core (.NET 10), SqlSugar ORM, PostgreSQL.
- Frontend: Vanilla HTML5/CSS3/ES6+, Design Tokens, Glassmorphism, Dual-Track KPI Bars.
```

---

## 六、GitHub Copilot (.github/copilot-instructions.md) 导入规范

GitHub Copilot 支持在 `.github` 目录下放置定制指令。

### 1. 配置文件放置
创建 `.github/copilot-instructions.md`：
```markdown
# GitHub Copilot Custom Instructions

- When generating C# code, use latest modern syntax (top-level statements, record types, nullable reference types).
- When writing database logic, use SqlSugar methods (`InsertRange`, `UpdateRange`) rather than loop-based single inserts.
- Avoid introducing third-party libraries not already present in the csproj file.
```

---

## 七、Cline / Roo Code (.clinerules) 导入规范

Cline（前身为 Claude Dev）与 Roo Code 是 VS Code 上的开源自主 Agent 插件。

### 1. 配置文件放置
在项目根目录下创建 `.clinerules`：
```markdown
# Cline Autonomous Agent Rules

## Verification First
- After modifying any code, run python Static/verify_all_links.py and Static/test_static_smoke.py.
- If errors are detected, fix them immediately before asking user for confirmation.

## Performance
- Never loop single DB calls.
- Enforce relative paths for all assets.
```

---

## 八、MetaGPT / AutoGen 多智能体框架配置规范

对于多智能体编排框架，可通过结构化代码将 Skill 转化为智能体 Role 的 System Prompt 与 Action 工具链。

### 1. MetaGPT 角色注入示例 (Python)
```python
from metagpt.roles import Role
from metagpt.schema import Message

class ArchitectAgent(Role):
    name: str = "LinChen"
    profile: str = "Principal Enterprise Software Architect"
    goal: str = "Design robust multi-tenant software architecture under PEMS standard"
    constraints: str = (
        "Strictly adhere to Clean Architecture. "
        "Enforce aster unified root resource naming. "
        "Batch database queries by collecting IDs first."
    )

    async def _act(self) -> Message:
        # 角色依据 constraints 自动化执行用例拆解
        pass
```

### 2. AutoGen 配置示例 (Python)
```python
import autogen

config_list = [{"model": "claude-3-7-sonnet", "api_key": "YOUR_KEY"}]

architect_agent = autogen.AssistantAgent(
    name="Enterprise_Architect",
    system_message="""You are the PEMS Chief Software Architect.
Rules:
1. Always use 100% relative addressing for static deliverables.
2. Follow ERP_A visual guidelines: dual-track KPI bars, glowing accents.
3. Batch queries with threshold ~3000; never loop single DB writes.""",
    llm_config={"config_list": config_list}
)
```

---

## 九、总结与多端适配映射表

| Agent 平台 | 主配置文件位置 | 文件格式 | 推荐适用分层 |
|---|---|---|---|
| **Google Antigravity** | `.gemini/antigravity/skills/<name>/SKILL.md` | YAML Frontmatter + Markdown | **L0, L1, L2, L3 全能** |
| **Cursor** | `.cursorrules` 或 `.cursor/rules/*.mdc` | Markdown / MDC (Globs) | **L1 架构、L2 工具链** |
| **Claude Code** | `CLAUDE.md` + `~/.claude/claude_desktop_config.json` | Markdown + JSON (MCP) | **L0 自律、L2 MCP工具** |
| **Windsurf** | `.windsurfrules` | Markdown | **L1 架构、L3 业务SOP** |
| **GitHub Copilot** | `.github/copilot-instructions.md` | Markdown | **L1 代码风格、L2 语法** |
| **Cline / Roo Code** | `.clinerules` | Markdown | **L0 自治验证、L2 工具** |
| **MetaGPT / AutoGen** | Python Class `system_message` | Python 字符串 | **L0 SOP编排、L3 业务链** |
