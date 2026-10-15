---
name: open-code-review
description: Alibaba's industrial code review skill with hybrid deterministic rule matching and LLM agent semantic review. Use for pull request review, diff inspection, and multi-language defect prevention.
---

# Alibaba Open Code Review (AI代码审查员)

Battle-tested at Alibaba scale. Combines deterministic pipeline checks (precise line-level rules, security, thread-safety, NPE checks) with AI contextual understanding.

## Core Rules & Execution

1. **Pre-Review Checklist**:
   - Inspect diff chunks and context lines.
   - Run deterministic rule matcher against `references/rule.json`.
   - Identify NullPointer, concurrency/thread-safety, XSS, and SQL injection risks.

2. **Inline Review Output**:
   - Provide file path, exact line numbers, severity (`BLOCKER`, `CRITICAL`, `WARNING`, `INFO`).
   - Give concrete fix recommendation rather than abstract comments.

## Reference Manuals
- See [rule.json](./references/rule.json) for Alibaba standard review rule taxonomy.
- See [AGENTS.md](./references/AGENTS.md) for reviewer persona and behavioral guidelines.
