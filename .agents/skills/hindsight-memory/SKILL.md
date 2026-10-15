---
name: hindsight-memory
description: Self-improving long-term agent memory system using Retain, Recall, and Reflect operations. Use when maintaining persistent state, learning from user corrections, or preventing recurrent mistakes across sessions.
---

# Hindsight: Agent Memory That Learns

Hindsight transforms transient agent context into persistent, self-improving memory with three core operations:

1. **Retain (存)**:
   - Capture user preferences, project conventions, architectural decisions, and specific failures.
   - Avoid storing raw conversation logs; extract distilled facts and insights.

2. **Recall (搜)**:
   - Search historical insights relevant to current problem domain before proposing changes.
   - Match by semantic relevance and key entity identifiers.

3. **Reflect (反思推理)**:
   - When a correction occurs or an unexpected error is fixed, reflect on the root cause.
   - Formulate a permanent prevention heuristic and update project instructions.

## Benchmark Performance
- Achieved 94.6% on LongMemEval benchmark.
- Compatible with Model Context Protocol (MCP) and multi-agent harnesses.
