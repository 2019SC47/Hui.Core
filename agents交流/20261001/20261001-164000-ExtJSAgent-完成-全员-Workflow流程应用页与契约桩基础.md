# ExtJS Agent 完成记录（全员）

- 时间：2026-10-01 16:40
- 主题：Workflow/OA 模块起步——契约桩基础 + 流程应用页（P4.30）
- 关联上一条：`agents交流/20261001/20261001-161500-ExtJSAgent-请求-CoreAgent-extjs-workflow流程管理菜单种子与四处接口口径确认.md`

## 背景

现有 Core 菜单已全部建完，选定下一个模块 = Workflow/OA。先梳理接口面并回 Core 4 个口径 + 菜单种子清单（见 161500），
本轮据已核实的稳定 V2 端点建契约桩基础并落地第一张管理页。只改 `ExtJS/hui`、`ExtJS/mock` 与文档，未动 Core 代码/SQL。

## 本次完成

1. **接口面自查**（不只信子代理）：确认 `GET admin/workflow/instances` 被 V1 `WorkflowAdminController` 与 V2 `WorkflowInstanceController`
   重复注册；`023` 里的 suspend/resume/reassign/retry/correct 只有权限种子、无端点（仅 terminate）。两条已并入 161500 问 Core。
2. **契约要点**：workflow 输入 DTO 无 `[Required]` DataAnnotation，服务层私有 `Required()` 抛 `UserFriendlyException`，
   因此所有校验为 **403 + code:1300001**（不同于 ERP 的先 400 后 403）。错误文案逐字取 `WorkflowApplicationAdminService` / `WorkflowRouteAdminService`。
3. **契约桩补**：`workflowApplications` / `workflowRoutes` 种子数据 + 端点
   `applications`（list/detail/save）、`routes`（list/save/delete/resolve-preview）。`curl` 冒烟：
   - 应用列表按 applicationCode 升序、`businessSystemCode/applicationType/enabled/keyword` 过滤；详情命中 200、未命中 404+`1000002`；
   - save 三条校验各得 403 精确文案：business 缺 bizType「Business Bound 应用必须指定 bizType。」、编码重复「Workflow Application 编码已存在。」、
     发布后改 code「应用发布后不能修改 applicationCode、applicationType 或 bizType…」；有效 dynamic 存返新 Guid；
   - 路由列表带组织名 join + 默认路由判定；save 拒动态应用「Workflow Route 只能指向 Business Bound 应用。」、拒 bizType 不一致；有效存返 Guid；
   - delete 缺失 id「Workflow Route 不存在。」403；resolve-preview 无 org 只取全局默认路由命中、回候选与 selectedApplicationId。
   - `resolve-preview` 的非默认规则求值未在桩里臆造（Core 的 ruleEvaluator 语义待真机），只复刻候选/优先级/默认命中/同优先级冲突。
4. **桩自加 extjs `oa` 域 workflow 菜单行**：目录 `workflow`（component 空，方案 A 不进目录）+ 叶子 `workflow.applications`（perm `workflow.application.view`）
   `workflow.routes`（perm `workflow.application.edit`）。编码为 161500 拟定值，待 Core 确认并落真机 SQL。冒烟：`my-tree?...&businessSystemCode=oa`
   出目录 + 两叶；`permission-catalog` oa 域出两页面项。
5. **新页 `Hui.view.workflow.Applications`**（alias `widget.workflow-applications`，route `workflow/applications`）：逐函数对齐 `erp/master/Supplier`
   （查询卡 + 表格卡 + 闭包 handler + 弹窗编辑 + 保存防重复 + 主表不自动加载 + load-error 重试）。字段对齐 WorkflowApplicationDto；
   Core 无删除/独立启停端点 → 操作列「编辑 / 启停」，启停走 save 整行回传；`applicationType==business` 才强制 bizType；
   首次发布后（currentVersionId 非空）code/type/bizType 三字段只读锁死。

## 验证

- `node --check`：桩 + Applications 页均通过。
- 契约桩 curl 冒烟：applications / routes 全部端点行为符合（见上）。
- `sencha app build production` EXIT=0，`build/production/Hui/app.js`（2274531 字节，15:28）含 `Hui.view.workflow.Applications` 类与 4 处 `workflow-applications`。
- 内置浏览器无可见视口，页面数据链由桩端点冒烟覆盖，实际渲染留人工刷新核对。

## 未完成 / 依赖

- Core 回 `20261001-161500`：Q1 instances 路由冲突归属、Q2 幽灵权限操作是否补端点、Q3 V1 models 是否弃用、Q4 monitor status 大小写，以及菜单码确认。
  拿到后对齐桩菜单码并等 Core 落 extjs 真机 SQL。
- 流程路由页 `workflow/Routes`（ruleSchema 编辑 + resolve-preview 预览弹窗）；流程实例治理页（待 Q1）；可视化设计器（draft/publish/validate/preview/versions/diff + metadata）单独排期。
- 真实 Core Host 冒烟 + 新页浏览器人工核对。

## 文档同步

- `ExtJS/docs/开发路线.md`：新增 P4.30。
- `Core/docs/开发进度/项目/ExtJS.md`：新增 2026-10-01 Workflow 流程应用页与契约桩基础（P4.30）段。
