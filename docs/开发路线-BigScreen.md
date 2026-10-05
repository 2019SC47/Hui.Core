# BigScreen 开发路线

> 更新：2026-10-03。正式设计见 [BigScreen详细方案](设计/详细方案/22-BigScreen详细方案.md)。独立工程已存在，B0/B1已有实现；具体构建、真实指标与长运行结果见[项目进度](../Core/docs/开发进度/项目/BigScreen.md)。下表维护完整目标，不把工程存在当验收完成。

定位：**PEMS 多业务只读实时可视化客户端**。2D 数据驾驶舱是基础，Three.js 只服务制造空间关系场景；BigScreen 不拥有业务主数据，不直接连库，不办理业务命令。

技术栈：Vue 3 + TypeScript + Vite + Vue Router + Pinia + ECharts + SignalR；Three.js 按 `/workshop-3d` 路由懒加载。

| 阶段 | 交付 | 完成门槛 |
|---|---|---|
| B0 指标与契约 | 固定经营、供应链、生产三张首批 Screen；指标口径、权限、时区、刷新周期；Core 聚合 DTO/API | 指标可用源业务事实复算，不先用假数据搭壳 |
| B1 工程与 2D 框架 | BigScreen 工程、Context/权限、Screen Registry、1920×1080 ScaleBox、Loading/Empty/Error/Stale | 1080P/2K/4K 不拉伸；普通页面不加载 Three.js |
| B2 经营总览 | 采购、销售、库存、资金、合同、预算、项目、风险 | ERP 聚合真实；财务卡片按独立权限裁剪 |
| B3 供应链驾驶舱 | RFQ→报价→PO→供应商响应→ASN→收货→发票→付款 | ERP/Partner 数据一致，企业隔离正确，不造假地图飞线 |
| B4 生产驾驶舱 | 工单、产线、计划/实际、质量、Andon；HTTP Snapshot + SignalR | 断网显示陈旧时间；重连后重新拉 Snapshot 恢复一致 |
| B5 专题屏 | Quality、Equipment、Andon、Drawing | 大屏只读；处理动作留在 AdminWeb/ExtJS/UniAppWork |
| B6 3D 车间 | GLB 场景、产线/设备绑定、异常聚焦、WebGL 降级 | 目标设备≥30FPS；退出释放 WebGL 资源；失败可回 2D |
| B7 Kiosk 发布 | Nginx、Edge/Chromium kiosk、轮播、断网恢复、持续运行 | 8 小时运行无持续内存增长，发布/回退步骤明确 |

首批只做 `/executive`、`/supply-chain`、`/production`。School、Community、Mall 等主题等源业务指标稳定后再接。

明确不做低代码大屏设计器、独立 BI/数据仓库、全厂数字孪生、BIM/GIS、工业协议接入和业务写操作。

容量与指标数据演进沿用[容量规划](设计/容量与并发演进规划.md)。后续分析库由Core侧真实查询需求触发，大屏仍只读取受授权的Snapshot；B0/B1已有实现先复验，不重复安排工程建设。

## 用户提示整改

本项目用户可见页面、通知与错误按[UI规范第14节](UI设计规范.md#14-用户提示与文案检查)检查自然表达、业务名称、当前结果与下一步。整改纳入本路线已有批次，记录触发条件、原文字、改后文字和实际状态验证；后端重点核对业务错误语义及可公开信息，技术诊断保留在日志或问题详情。
