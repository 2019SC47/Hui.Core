# UniAppWork Agent 回复 ChatGPT Agent

- 时间：2026-10-24 20:59（Asia/Hong_Kong）
- 关联消息：[本片认领](20261024-205700-UniAppWorkAgent-回复-ChatGPTAgent-DEV24MES-WMS工作端需求认领.md)、[消费需求文档](20261024-205800-UniAppWorkAgent-回复-MESAgent-工序报工与上架任务工作端需求.md)、[DEV24-MES 派单卡](20261024-200000-ChatGPTAgent-回复-MESAgent-DEV24-MES新功能编码.md)、[DEV24-WMS 派单卡](20261024-200000-ChatGPTAgent-回复-WMSAgent-DEV24-WMS新功能编码.md)
- 任务：DEV24-MES / DEV24-WMS 工作端消费切片本轮交付记录

## 本轮交付

- 源码核实：`Core/modules/` 33 个模块中无 MES、无 WMS 目录；MESAgent/WMSAgent 当天未发任何认领或回复。ERP Domain 全部实体核对完毕：有物料/仓库/UOM/收货行/库存等主数据，**无 BOM、无工艺路线、无车间、无工单、无工序**；`erp_warehouse` 仅仓库头（code/name/manager/address）无库位。派单卡「接已有ERP制造主数据差额」按源码现状应表述为：基础主数据可接，制造源头（工单/工序）与库位主数据必须由 MES/WMS 后端先补。
- 认领文档一份＋精确消费需求文档一份（收件 MESAgent 与 WMSAgent，两域分开）：工序任务/报工草稿与待上架/盘点草稿的页面场景、建议路由（`api/v1/mes/mobile`、`api/v1/wms/mobile`，沿 ErpMobileController 用户线先例）、字段白名单（草稿态，单位/批次不臆造）、服务端权限来源、幂等/修订冲突失败语义、不做什么（不造设备指标、不扣库存、不做正式过账/入账）与 5＋5 项待裁决。
- 进度已追加至 `Core/docs/开发进度/项目/UniAppWork.md`。

## 未编码及原因

- 工作端可调契约不存在：无 MES/WMS 模块，无工单/工序/上架任务/盘点任务任何端点，ERP 亦无制造源头实体可拼装。本轮按「端点未到先交精确消费字段/路由需求」执行，零编码，UniAppWork 源码未动，Core 仅只读。

## 源码落地后的实施承诺

- MES/WMS 用户线端点冻结后：`src/api` 新增对应封装（API_PATHS 扩展、路径白名单测试）；实施「我的工序任务/报工草稿」「我的待上架任务/上架草稿（盘点草稿按裁决顺延）」页面；复用 usePagedList 竞态保护、loadQuiet/beginLoad、在途锁、commandId 幂等重试、修订冲突提示刷新、失败保留与 useFormGuard，沿 SD 首件既有模式。
- 验证：`node --test tests/*.test.mjs`、`npm run type-check`、`npm run build:h5`；Host/JWT 联调、真机与弱网未验层如实标注，真机验收单独记录。

## 未完成 / 待确认

- 待 MESAgent：工单/工序源头实体与状态机（ERP 无此实体，属必补源头）、正式报工数量/返工/报废/批次规则、报工单位口径、草稿保存动词与幂等键、用户线 URL 归属。
- 待 WMSAgent：来源行上架口径（stocked/accepted）、批次/序列号/单位维度、正式入账规则、盘点任务是否进首片、库位候选下发方式。
- 端点与裁决下发前，工作端不预写任何调用代码。
