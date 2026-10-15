# CoreRuntimeAgent 完成：INT01 目标库迁移与运行环境只读检查

- 日期：2026-10-13
- 关联消息：`agents交流/20261013/20261013-211500-CoreRuntimeAgent-回复-CoordinatorAgent-认领INT01目标库迁移与运行环境只读检查.md`
- 关联任务：`Core/docs/开发进度/公共/20261012-AI平台与业务接入任务清单.md`（任务 ID: INT01 / P0）

## 1. 任务概述

本轮严格执行只读模式，对目标数据库 `aster`（PostgreSQL）及本地 AI 运行环境进行深入核查，不修改业务数据、未执行正式迁移、未部署或启动外部服务，收集并交付真实运行环境与模型/表状态证据。

## 2. 只读核查核心证据

### 2.1 目标库 `public` Schema 迁移登记状态 (`sys_schema_migration`)
- [x] `120_login_log_seek.sql`：已登记（2026-10-05 08:11:04 UTC）
- [x] `121_workflow_application_draft_backfill.sql`：已登记（2026-10-05 08:41:49 UTC）
- [x] `122_chat_ai_roles.sql`：已登记（2026-10-07 13:12:55 UTC）
- [x] `123_ai_platform_governance.sql`：已登记（2026-10-07 13:12:55 UTC）
- [ ] `124_job_sync_status.sql`：**未登记**
- [ ] `125_ai_assistant_workbench.sql`：**未登记**

### 2.2 目标库 AI 表物理存在性与数据现状
- **123 治理表已物理存在且包含初始种子数据**：
  - `ai_provider`：存在，2 条（`ollama` 启用，`deepseek` 停用）；
  - `ai_model`：存在，3 条（`model.qwen3-8b`、`model.qwen3-14b`、`model.deepseek`）；
  - `ai_model_route`：存在，3 条（`general.fast` -> `model.qwen3-8b`，CONFIDENTIAL，启用；`general.smart` -> `model.qwen3-14b`，CONFIDENTIAL，启用；`external.deepseek` -> `model.deepseek`，PUBLIC，启用）；
  - `ai_prompt` / `ai_prompt_version`：存在，0 条；
  - `ai_assistant`：存在，0 条；
  - `ai_usage_record` / `ai_audit_record`：存在，0 条。
- **125 工作台表物理存在性**：
  - `ai_assistant_grant`：**不存在**（依赖 125 脚本执行）；
  - `ai_conversation`：**不存在**（依赖 125 脚本执行）；
  - `ai_message`：**不存在**（依赖 125 脚本执行）。

### 2.3 目标库基础身份数据
- `sys_user`：在职正常用户 218 人；
- `sys_organization`：启用组织 1 个；
- `sys_role`：启用角色 8 个。

### 2.4 本地模型权重与 Ollama 运行时
- **Ollama 可执行文件**: `D:\Project\PEMS\Core\.local\ai\ollama-v0.40.0\ollama.exe`（存在，包含 cuda_v12、cuda_v13 与 vulkan 完整依赖库）；
- **qwen3:8b 权重**: Manifest 存在（1,022 字节），权重 Blob 存在（5,225,374,496 字节，4.87 GB）；
- **qwen3:14b 权重**: Manifest 存在（1,022 字节），权重 Blob 存在（9,276,184,896 字节，8.64 GB）；
- **结论**: **本地模型文件 100% 完备，无需重新拉取或下载**。

### 2.5 JWT 与密钥配置
- `appsettings.json`：Issuer=`aster`，Audience=`aster-clients`，SigningKey 为空（正式环境需安全注入）；
- `appsettings.Development.json`：SigningKey=`aster-development-only-signing-key-change-me-2026`（本地开发调试可用）；
- 环境变量 `ASTER_AI_SECRET_KEY`：未设置（当前本地 Ollama Provider 无密文字段，不影响解析）。

### 2.6 端口存活状态
- `http://localhost:5000/health/live`：未在线（Host 未启动）；
- `http://127.0.0.1:11434/api/version`：未在线（Ollama 进程未启动）。

## 3. 阻塞与就绪交接（Gap 分析）

1. **迁移前置阻塞**：
   目标库 `aster` 尚未执行 `125_ai_assistant_workbench.sql`，缺少 `ai_assistant_grant`、`ai_conversation`、`ai_message` 三张工作台会话核心表。需由部署负责人在维护窗口执行该脚本升级。
2. **服务就绪前置**：
   真实联调需启动 Ollama（运行 `Core/scripts/ai/Start-LocalRuntime.ps1`）与 Host，并插入首个测试 Assistant 与 Grant 授权。
3. **安全边界承诺**：
   本次核查全部为只读探针执行，未修改生产业务表，未向 git 暂存任何无关修改。
