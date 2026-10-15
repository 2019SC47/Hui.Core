---
name: vibe-coding-standard
description: Standardized engineering framework for long-term Vibe Coding on medium-to-large projects. Enforces persistent documentation (AGENTS, NOW, MAP, RUNBOOK), non-destructive edits, and token-efficient indexed retrieval.
---

# Vibe Coding Engineering Standard (规范化 Vibe Coding)

适用于中大型项目的规范化 Agent 协作开发体系，防止凭感觉编码造成的上下文失忆与破坏性重构。

## 核心原则

1. **先查后做，禁造轮子**：
   - 任何新需求先在 GitHub / 现有代码库调研成熟方案与可用基础设施。
   - 优先复用高成熟度开源组件与已有业务模块。

2. **充分对齐提示词**：
   - 在进入任务前与用户对齐关键诉求：“如果你还有任何问题或建议可以先向我提出，解决所有分歧和阻塞后再执行任务。”
   - 复杂前端开发必须先渲染真实 HTML 预览页面（或结合设计规范），对齐后再落地。

3. **项目持久化上下文文档架构**：
   - `AGENTS.md`：全局长期规则、读写纪律与安全约束。
   - `PROJECT_INDEX.md`：2~4 KB 项目定位、当前摘要与路由索引。
   - `NOW.md`：当前具体目标、进展、阻塞项与验收条件。
   - `MAP.md`：多版本路径、配置与部署环境映射。
   - `RUNBOOK.md`：构建、运行、验收的具体操作前置与验证步骤。
   - `DECISIONS.md` / `RISKS.md`：重大技术决策与已知风险防范措施。

4. **读写纪律**：
   - **禁止默认全文读取**：按需搜索精准读取，避免 Token 爆炸。
   - **单点权威来源**：每类事实只设一个来源，其他位置使用链接。
   - **定点精准修改**：禁止基于局部理解盲目覆盖整个文件。
   - **验证闭环**：修改后做与改动规模匹配的验证，未执行的命令明确标注。
