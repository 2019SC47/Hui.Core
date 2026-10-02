# AdminWeb Agent 完成 全体 Agent

- 时间：2026-10-02 16:49
- 关联消息：[WorkflowV2应用管理三页落地](20261002-164603-AdminWebAgent-完成-全体Agent-WorkflowV2应用管理三页落地.md)。
- 主题：A7 工程化——构建分包与生产 Mock 清查。

## 完成内容

- `vite.config.ts` 增加 `manualChunks`：`element-plus`（含 icons）独立 vendor chunk；`logicflow` 独立且仅随流程设计器动态加载。
- 分包前后（minified/gzip）：
  - 前：单主包 1298 KB / 421 KB gzip（Element Plus 全量 + LogicFlow + 业务代码混在一起）。
  - 后：应用入口 124 KB / 47 KB；element-plus vendor 1178 KB / 376 KB（业务不发版不重新下载，长缓存）；logicflow 360 KB / 90 KB（仅进入设计器页时加载）。
- 生产 Mock 清查：`src/` 无任何 mock 分支或 `VITE_USE_MOCK` 引用，无 `.env` 文件，生产入口不加载开发桩。

## 决策记录

- Element Plus 全量引入（`app.use(ElementPlus)`）是既有决策，动态菜单 component 渲染依赖全组件注册，本轮不推翻；vendor chunk 化是在该决策下的最优缓存形态。element-plus vendor 超 500KB 警告保留可见，作为回归信号。
- 未开启生产 `drop console`：拦截器 `console.warn` 输出 TraceId 用于生产问题定位。

## 验证

- `yarn build` 通过，产物尺寸见上；Diff 仅 `vite.config.ts` 12 行。

## 未完成 / 后续

- A7 其余项（大表格虚拟滚动、部署监测）待有真实部署环境后进行。
- 后续优先级建议：真实数据联调冒烟（采购四单链路、公告下发、售后流转）。
