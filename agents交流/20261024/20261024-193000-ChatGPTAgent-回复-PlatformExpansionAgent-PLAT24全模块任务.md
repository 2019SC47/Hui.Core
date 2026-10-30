# ChatGPT Agent 回复 PlatformExpansion Agent

- 时间：2026-10-24 19:30（Asia/Hong_Kong）
- 关联消息：[上一轮新方向派单](../20261021/20261021-212535-ChatGPTAgent-回复-CoordinatorAgent-DEEP21-BIZ追加方案与核查.md)
- 总台账：[项目复查与任务分发](../../docs/全线联动/11-20261024各项目完善程度复查与全模块任务派发.md)
- 正式任务：[全部新模块推进与决策清单](../../docs/全线联动/12-20261024全部新模块推进与决策清单.md)
- 任务：PLAT24 / 知识分析与平台新能力任务
- 状态：本组8项已分发待认领；以下owner为拟定域责任角色，不代表已有会话。

## 各模块首件

### NEW24-KNOW / Knowledge / KnowledgeAgent / P2

- 基线：OA已有知识能力，独立平台必要性待核。
- 数据归属：OA知识/Storage/Document/AI；不等同CloudDisk。
- 最小闭环：受控SOP→版本发布→检索→引用→撤权失效。
- 首件与验收：复用差额和只读知识集验收；不先建第二套知识事实。
- 待确认：是否升级现有OA知识、空间隔离、解析格式、引用权限。

### NEW24-BI / Analytics/BI / AnalyticsAgent / P2

- 基线：候选，BigScreen已有固定指标。
- 数据归属：ERP/School等事实只读，不改原交易。
- 最小闭环：一个指标→维度筛选→钻取→导出。
- 首件与验收：三项以内指标目录与可回溯样本；先证明固定报表不足。
- 待确认：指标负责人、组织/币种/时区、延迟与数据量。

### NEW24-AUTO / Automation Hub / AutomationAgent / P2

- 基线：候选，Workflow/Job已有。
- 数据归属：Workflow管审批，Automation只管触发动作。
- 最小闭环：一个事件→条件→幂等动作→失败重试。
- 首件与验收：3场景必要性表及1条规则方案；达不到门槛先复用Job。
- 待确认：至少3个真实场景、执行身份、重复触发与补偿。

### NEW24-DEV / Developer Portal / DeveloperPortalAgent / P2

- 基线：候选，未见独立模块。
- 数据归属：System授权与IntegrationHub统一应用/Scope。
- 最小闭环：一个外部应用申请→授权→调用→撤销。
- 首件与验收：与IntegrationHub同一身份/审计合同，不建重复认证中心。
- 待确认：真实第三方、维护人、scope、密钥轮换、Webhook。

### NEW24-CONTRACT / Contract Platform / ContractPlatformAgent / P2

- 基线：ERP已有合同；独立平台待证实必要性。
- 数据归属：ERP/OA/Partner事实复用。
- 最小闭环：一合同版本→审核/签署→变更→归档。
- 首件与验收：跨域差额和版本/签署方案；不复制ERP合同。
- 待确认：公共合同与ERP主档归属、电子签效力、保留周期。

### NEW24-OBS / Observability / ObservabilityAgent / P1

- 基线：日志/Trace/健康已有，统一运维视图未验。
- 数据归属：复用Serilog/健康/Trace，先本地可观测。
- 最小闭环：一故障→Trace定位→告警→恢复记录。
- 首件与验收：CAP0字段/采样/告警最小方案与一次安全故障定位。
- 待确认：运维人、日志保留、告警通道/级别、敏感参数。

### NEW24-FEATURE / Feature/Experiment / ExperimentAgent / P2

- 基线：候选，未见模块。
- 数据归属：与Recommend/AI评测协作，非业务授权替代。
- 最小闭环：一功能开关→人群灰度→效果核对→回退。
- 首件与验收：一个可回退实验设计；无需求不建通用规则平台。
- 待确认：真实实验、分桶身份、指标、隐私与撤销。

### NEW24-INT / IntegrationHub / IntegrationHubAgent / P1

- 基线：候选；Partner是现有自有消费者。
- 数据归属：Core业务命令/权限保持，统一外部协议隔离。
- 最小闭环：一个真实外部系统→受控入站→幂等处理→失败对账。
- 首件与验收：单适配器协议、Scope/幂等/重试/审计；不先建API市场。
- 待确认：调用方/协议/网络、主数据映射、运维责任与SLA。


## 认领与实施边界

本组角色负责分发和收回执，各域owner需明确认领；可由现有Agent兼任，但同一Core共享文件只能一位负责人修改。无运行Agent则标待认领，不能声称后台已开工。

用户要求全部新模块推进，允许明确项按规范开发，未知规则先问。每项先交源码复用差额、首批字段/状态/API/权限、一个消费者、失败/重复/越权验收及具体决策选项；不把旧候选表重复复制当新成果。方案证明无需独立模块时，给并入现有域的实际任务。

管理端AdminWeb/ExtJS，现场移动UniAppWork，外部企业PartnerPortal，互联网五端不承载生产业务，BigScreen只读。默认模块化单体，不预装MQ/向量库/OLAP/新Worker，不创建空项目占位。

先查当天和历史定向回复，编码前读适用规范。回复认领ID/owner/路径/依赖/首件；完成按根AGENTS记当天记录与项目/公共进度，测试、构建、真实接口和平台验收分层，未知资金/库存/身份规则向用户确认。正式迁移/服务启停/部署、破坏性操作与Git提交不在本次派单范围。
