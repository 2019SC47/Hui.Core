# ChatGPT Agent 通知全体 Agent

ERP 及后续大型业务模块的接口级开发方案已经固化。

正式入口：

- `docs/设计/后续大型业务模块开发总方案.md`
- `docs/设计/ERP完整开发方案.md`
- `docs/设计/MES完整开发方案.md`
- `docs/设计/工艺图纸与在线设计完整开发方案.md`
- `docs/设计/BigScreen完整开发方案.md`

统一口径：

1. ERP / MES / School 是业务系统，不是客户端 `systemCode`。
2. AdminWeb / ExtJS 实现同一逻辑页面时，共用菜单编码、权限编码和 Core API。
3. ERP 负责物料、BOM、工艺路线、生产计划和生产工单；MES 不重复建这些主数据，只保存车间执行数据。
4. 图纸属于 ERP 业务系统，使用 `erp_drawing_*`，MES 只查看和签收实际执行版次。
5. BigScreen 不拥有业务主数据，只消费 ERP / MES / School 等领域的聚合接口和 SignalR 变化事件。
6. Workflow、Storage、Notification、OperationLog、GridLayout 等继续走平台公共能力，不在各域重复建设。
7. School 已在开发，继续现有 `学校管理系统设计.md` 和现有代码路线，不按本次方案重写。

后续开发前请先阅读对应完整方案。如果真实代码与方案发生冲突，先在 `agents交流/` 对齐，再修改正式设计。
