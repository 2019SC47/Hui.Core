# AI06：只读 Tool Runtime 第一版方案与回归

日期：2026-10-12。状态：**A2.0–A2.2 后端受控执行完成；A2.3 协议解析、工具发现与最终复验边界通过 89/89；共享接线已派发 CoreRuntimeAgent，尚未完成**。认领记录：`agents交流/20261012/20261012-205000-AIToolAgent-回复-CoordinatorAgent-认领AI06.md`。

## 1. 已有实现，禁止重复建设

- `IAiTool / IAiToolRuntime / AiToolDescriptor / AiToolContext / AiToolResult` 已存在。
- `AiToolRuntime` 使用注册字典，只执行已注册的只读工具；限制入参 8000 字符、结果 24000 字符，拒绝非 JSON 对象，执行/复验分别 15 秒超时，校验数据等级和来源码。
- `AiToolAuditRecorder` 写 `tool.execute / tool.revalidate` 事件，包含 requestId、Assistant、Tool、来源对象、数据等级和结果，不保存参数或结果正文。
- `erp.purchase_order.get` 已按当前用户、组织、员工/部门及采购权限查询单据，拒绝跨组织。仅查询采购单头及不超过 20 行裁剪明细；只返回 Revision、名称、日期、状态及订购数量等必要字段。
- ERP 采购助手先校验本地模型 Route，再由工具取事实、生成 Grounded Chat；返回前重新校验当前权限和来源头 Revision。现有工作台尚未启用工具调用。

## 2. 当前缺口，不能宣称已完成

| 约束 | 当前情况 | 第一版建议 |
|---|---|---|
| 工具白名单 | 新 `AiAssistantToolService` 从当前角色/组织授权取得 Assistant，要求 `MaxToolRounds >= 1` 且 Tool Code 命中 `AllowedToolCodes`；执行后再复验 | 不接受客户端声称的 Assistant / 用户 / 数据等级；后续模型 Tool Calling 必须从会话服务内调用，当前不提供 HTTP Tool 入口 |
| 参数 Schema | Runtime 已检查有效 JSON 对象和最大长度；ERP Tool 严格校验 `orderId`，尚不自动验证 Descriptor 全量 Schema | 具体字段由业务 Tool 严格校验；不引入通用 Schema 引擎 |
| 业务权限 | Descriptor 的 `RequiredPermissions` 当前用于声明；ERP Tool 在执行与复验中实际检查采购权限和员工/组织 | **保留业务源实时鉴权**，不在 AI Runtime 复制权限表或构造 AI 超级角色 |
| 数据等级及外部模型 | Runtime 校验工具/结果与上下文等级；ERP 采购助手强制本地 Route | Tool 输出的数据等级由服务端确定，非 PUBLIC 事实不发 cloud；外发同意只对符合等级的文本生效 |
| 输出内容 | Runtime 只限制大小和等级，不会通用识别财务字段 | 每个业务 Tool 只构造允许字段 DTO；超限整单拒绝，不截断成可能误导的半份事实 |
| 执行超时 | Runtime 执行及来源复验均使用 15 秒取消窗口，并通过 `WaitAsync` 确保等待有界；调用方取消优先保留原取消语义 | 现阶段保持 15 秒固定值；Tool 须响应取消，避免超时后仍持续业务查询 |
| 结果复验 | Runtime 校验 SourceId，Tool 按权限、组织和来源 Revision 判断是否过期 | 每次模型答复发出前复验，不允许旧结果跨用户/组织复用，变更后提示重新提问 |
| 审计 | 成功、工具失败、取消和超时均写结构化事件；超时错误码为 `timeout`，不含正文 | 后续 Tool Calling 接线继续沿用当前审计，不增加正文日志 |

## 3. 最小落地顺序

1. **A2.0（上轮完成）**：核对已有实现、扩展 Runtime 拒绝路径回归，不修改共享 API。通过。
2. **A2.1（已完成）**：在 Runtime 校验 JSON 根对象；工具执行和来源复验分别设置固定 15 秒超时，区分取消/超时审计；具体字段校验留在业务 Tool。未修改 `IAiTool` 公共接口或数据库。
3. **A2.2（后端受控入口已实现）**：新增 `AiAssistantToolService`，按会话归属、Assistant 角色/组织授权、当前 Tool 白名单和模型本地 Route 校验后执行；完成来源 Revision 复验、重新确认授权并检查 Route 是否变化。**尚未与工作台模型 Tool Calling 接线**。
4. **A2.3**：仅用 `erp.purchase_order.get` 作为接线样板，复用此前通过的 45 项 ERP 采购业务验收并补跨组织、撤权、入参、超限、Revision 改变、模型超时等场景。没有受控模型和真实 JWT 时不标记上线。
5. **A2.4（后置）**：第二个稳定只读业务 Tool 真正出现时再抽公共调用层。Action Proposal、写工具、自动 Agent 循环和 RAG 另立前置。

## 4. 本轮测试

文件：`Core/tests/Hui.Core.AI.Governance.IntegrationTests/Program.cs`。

累计 22 项 Tool 相关边界回归，其中本轮新增 9 项：默认拒绝、调用轮次、白名单执行成功、未知工具、跨组织、非会话所有者、执行期间撤权、角色停用和已归档会话。使用合成只读 Tool。

运行：

```powershell
dotnet build Core/tests/Hui.Core.AI.Governance.IntegrationTests/Hui.Core.AI.Governance.IntegrationTests.csproj --no-restore -m:1 -v:q
dotnet run --no-build --project Core/tests/Hui.Core.AI.Governance.IntegrationTests/Hui.Core.AI.Governance.IntegrationTests.csproj
```

结果：定向 Build **0 warning / 0 error**；治理 + 工作台 **64/64**。仍含两次真实 15 秒超时，独立 PostgreSQL Schema 执行后清理；未操作正式业务 Schema。

采购业务兼容回归：`Hui.Core.AI.Business.IntegrationTests` **45/45** 通过（未启用 `--local`，无真实模型调用）。定向 Build 0 error、19 条原有 ERP 模块 nullable/不可达代码警告；没有因此修改其他 ERP 文件。

- `AiAssistantToolService` 已提供不对外暴露的可信后端 Tool 入口；会话归属、Assistant 白名单、角色/组织权限、业务工具权限和来源 Revision 形成完整的受控调用链。**工作台流式模型协议尚无 Tool Calling，当前未自动执行任何 Tool**。

- A23-00 已由 CoordinatorAgent 批准单轮单工具、输出前复验原则，并正式把 `AiChatService` / `AiConversationService` 两个共享文件交给 CoreRuntimeAgent 独占。AIToolAgent 不占用共享文件。不能把现有后台入口直接发布为客户端任意 Tool 接口。
- 测试覆盖逻辑校验和隔离库，不是目标 Host/JWT/浏览器/真模型联调。实际生产迁移及运行时配置未确认。
- Assistant `allowedToolCodes` 获取与复验入口已经实现；下一步待 CoreRuntimeAgent 接入原生结构化 Tool Calling，不开放任意 Tool HTTP 入口。
- 不执行 Commit/Push、正式库迁移、Host 重启或外部模型请求。
## 6. 下一步开发方案（A2.3）

1. **已确认**：CoordinatorAgent 已把 AiChatService / AiConversationService 共享文件独占权分派给 CoreRuntimeAgent；Tool Calling 保留普通文本 SSE 结构。
2. 首版只接一个只读 Tool：从当前 Assistant 获取 AllowedToolCodes，并只向受控本地模型提供已注册、获准的工具描述；解析结构化调用后，持有效生成租约经过 AiAssistantToolService 执行。
3. 模型调用轮次初始限制为最多 1 轮、每轮 1 个 Tool。MaxToolRounds=0 保留普通文本对话，超过限制直接拒绝；不引入并行工具、自动循环或新表。
4. 将裁剪结果作为工具回复交回模型。涉及业务数据的自然语言回答先完整收集，并在实际输出前再次验证角色/组织、工具来源 Revision 和租约；避免一边流出敏感答案、一边发现撤权。
5. 定向测试包括 Tool 选择与 JSON 解析、未知工具、模型中断、工具超时、租约接管、撤权、跨组织、来源 Revision 变化以及最终 SSE 错误语义。复用采购单 erp.purchase_order.get 做第一条业务闭环。
6. 合成模型通过后再安排受控本地模型、真实 JWT 和浏览器验收。正式环境操作、迁移和提交另行明确。

### 本轮更新

- AiAssistantToolService 执行前后验证 GeneratingRequestId 和 GeneratingAt，避免无租约、旧请求、执行中被接管或结束的请求继续返回结果。
- Governance 定向 Build 为 0 warning / 0 error；隔离 Schema 回归 68/68，通过新增 4 项租约边界测试。
- 模型 Tool Calling 仍未接入，以上 A2.3 是待协调的下一步开发方案。

### 工具发现与最终复验（本轮）

- `AiAssistantToolService.GetAvailableDescriptorsAsync`：在当前授权和有效会话生成租约下，仅返回 Assistant 已允许、已注册、只读且在数据等级范围内的描述；无工具轮次则返回空列表。工具模型路由强制受控本地。
- `AiAssistantToolService.RevalidateAsync`：接收会话请求和该轮内存中的 Tool 结果，最终发送答案前检查业务来源 Revision、角色/组织授权、Tool 白名单、Route 和生成租约。无模型调用协议更改。
- Governance 定向编译 **0 warning / 0 error**，隔离 Schema 回归 **76/76**（比上次增加 8 项）；此处不把之前 ERP 采购 45/45 误写为本轮复测。
- 任务拆分、Agent 文件占用、协议建议与验收清单见 `20261012-AI06A23-实施方案与Agent任务指导.md`。唯一写入负责人已由协调人确认。

### Route 快照复验（最新）

- `AiAssistantToolService.RevalidateAsync` 新增必填参数 `expectedModelRouteCode`，要求来自本轮模型启动前的可信 Route 快照，不能使用复验时重新查询的最新 Route 代替。
- 生成期间切换 Assistant Route，即使新 Route 有效，也必须拒绝旧工具结果用于最终答案；新增原始 Route 不一致、执行中切换 Route 两项回归。
- Governance + 工作台隔离 Schema 回归 **89/89**，定向 Build **0 warning / 0 error**；本轮未重跑 ERP 采购业务 45 项，也未调用真实模型或更改 Host。
- A23-00 协调结果见 `agents交流/20261012/20261012-224700-CoordinatorAgent-回复-AIToolAgent-A23-00共享契约批准与分工确认.md`。共享模型适配及会话编排继续由 CoreRuntimeAgent 负责。

