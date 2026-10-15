# AI Platform 本地模型实测

日期：2026-10-07。原始结果：`Core/.local/ai/model-evaluation.json`，运行脚本：`Core/scripts/ai/Test-LocalModels.ps1`。

## 环境与安装

Ollama 0.40.0 独立 Windows 包已安装，官方 SHA256：`3623e256762ca89bd6fa99b0cc4106401919ce9df926411673e632e3ea287bb5`。服务监听127.0.0.1:11434，禁用Ollama cloud，单模型、单推理并发。安装和模型存储均在仓库忽略目录 `Core/.local/ai/`，没有改全局PATH。

硬件：i7-14650HX、RTX4050 Laptop 6141MiB、驱动572.16。进程报告可用内存上限34124718080字节，这不是当前剩余内存。使用CUDA12.8路径；本次只验证这台机器，没有证明最低硬件要求。

模型目录精确2个：预期2、实际2、缺失0、额外0。两个模型均完成Ollama下载校验，完整manifest存在，实际生成成功；不是只发现partial文件。

| 模型 | 磁盘模型字节数 | manifest digest |
|---|---:|---|
| qwen3:8b | 5225388164 | 500a1f067a9f782620b40bee6f7b0c89e17ae61f686b92c24933e4ca4b2b8b41 |
| qwen3:14b | 9276198565 | bdbd181c33f2ed1b31c972991882db3cf4d192569092138a7d29e973cd9debe8 |

两者量化均为Q4_K_M。下载曾遇到慢连接，保留断点重连后完成，没有把下载中的预分配空间计为完成量。

## 固定用例

两种模型各5项，共10项，自动检查均通过。temperature=0、seed=42、think=false、num_ctx=4096、num_predict=160。

| 用例 | 自动检查范围 |
|---|---|
| chinese | 中文以及采购/订单/收货关键词，不检查全部业务语义 |
| json | PO-2026-001与quantity=12 |
| schema | 同上，并用JSON Schema约束字段类型、必填和禁止额外字段 |
| tool | 合成purchase_order_get工具与orderNo参数；没有执行真实ERP用例 |
| context | 从约2340输入Token的资料定位PO-2026-099；不是模型最大上下文验收 |

## 测量

这是单次、小样本开发机测量，不是P50/P95、业务准确率或生产容量承诺。生成速度由Ollama的eval_count/eval_duration计算；显存值为/api/ps报告的模型分配，不能当作整机总占用。模型存在CPU卸载，runtimeSize也不是进程实际RSS。

| 指标 | Qwen3 8B | Qwen3 14B |
|---|---:|---:|
| 五项生成速度范围，Token/秒 | 22.30～24.54 | 9.31～10.35 |
| 中文冷加载首Token，毫秒 | 3971 | 6168 |
| 中文总耗时，毫秒 | 5003 | 9700 |
| JSON温热首Token，毫秒 | 177 | 676 |
| 工具完整参数首次到达，毫秒 | 1439 | 3495 |
| context首Token，毫秒 | 1833 | 4561 |
| 模型分配显存，字节 | 4211186072 | 4183660953 |
| runtimeSize，字节 | 5974377100 | 10153550150 |

8B的Schema为单独冷加载补测，14B的Schema在同一批温热执行，两者Schema总延迟不直接比较。原始报告保留所有单项值和回答。

## 人工复核与选择

8B中文回答把收货单说成“卖方确认货物已送达”的凭证，主体存在业务错误；自动中文检查的true不代表该回答业务正确。14B该样本明确采购方或仓库确认收到货物，主体较合理。只有一个样本，不能据此给出整体准确率。

这台6GB显存开发机默认 `general.fast=qwen3:8b`，`general.smart=qwen3:14b` 保留显式选择；不会自动切到DeepSeek。此结论针对开发便利与速度，正式ERP助手仍需源业务Tool事实、更大评测集和权限验收。

## Core验证与未完成项

54项检查通过：50项隔离协议/HTTP管线检查，加两个模型各2项真实Core Adapter生成和JSON检查。主Host最终增量Build为0警告、0错误。运行时在下载脚本退出后仍可访问；验证后卸载模型释放显存，磁盘权重保留。

DeepSeek/OpenAI-Compatible 适配和假HTTP契约已验证，本机没有进行真实外部云调用。后续已补数据库 Provider / Model / Route、Prompt / Assistant、Usage/Audit 与 AdminWeb 治理页；正式 Host 以数据库治理目录为权威，外部 Cloud Provider 仅 PUBLIC 自由文本并要求逐次同意外发。仍未做断公网实测、生产并发容量或正式业务质量验收；独立 Conversation、通用 Tool Runtime 与 RAG 仍待后续。
