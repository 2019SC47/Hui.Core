# 33-AdminWeb 工作流模块重构方案（A 路线：LogicFlow 保留）

> 2026-10-05。用户拍板：不换设计器引擎，LogicFlow 保留；交互参考 `http://wflow-pro-next.willianfu.top/workspace/cc`，不复制其数据结构。
> Core 继续使用现有 Workflow V2 `flowSchema / ruleSchema` 契约，前端只开放当前运行时能够真正执行的能力。

## 一、结论

- **不换引擎**：保留 `@logicflow/core`，不重做画布，不引入第二套流程模型。
- **交互参考 wflow-pro**：借鉴审批、条件分支、连线插入节点等操作方式，视觉仍遵循 Aster/AdminWeb 规范。
- **能配置必须能执行**：设计器不提前暴露 Runtime 尚未实现的能力；已有旧草稿节点继续保留，避免保存时丢数据。
- **Draft 存储契约不变**：扩展配置继续进入 `node.properties / edge.rule`。发布校验、编译和 Runtime 必须与这些字段使用同一语义。

## 二、一期已完成

### 2.1 设计器交互

- 审批节点支持：按角色、指定成员；多人方式支持或签 `any`、会签 `all`。
- 条件网关支持：表单字段条件、多个条件 AND、优先级、唯一兜底分支。
- 条件操作符与 Core 对齐：`eq / ne / gt / gte / lt / lte / contains`；数值和日期字段限制排序类操作符。
- 旧 `{ conditions: [...] }` 简单规则在保存时转换为 Core 正式规则表达式；不能安全转换的高级规则只读保留。
- 连线支持一键插入审批节点；创建节点后再重连，原连线规则、兜底和优先级保留在前半段。
- 成员搜索继续使用系统用户远程查询；候选累积保留已选项。
- 去除纯鼠标移动触发 dirty 的行为。

### 2.2 一期能力边界

新建流程当前只开放：

```text
start
approval
exclusiveGateway
end
```

以下节点 Runtime 尚未执行，因此暂不允许从节点面板新增：

```text
parallelGateway
cc
serviceTask
timer
```

已有草稿中的上述节点仍可显示和原样保存，但发布校验前会明确提示，不假装已经可运行。

审批节点暂不开放：

```text
supervisor
formContact
sequential
emptyStrategy
timeoutHours / timeoutAction
```

这些能力等 Core Runtime 有正式执行语义后再开放，不在前端先做假配置。

## 三、Core 语义已对齐

### 3.1 审批节点

- `assigneeType=role` 必须提供合法 `roleId`。
- `assigneeType=users` 必须至少提供一个合法用户 ID。
- `approvalMode` 当前只允许 `any / all`。
- Runtime 已按 `approvalMode` 执行或签/会签，不再使用设计器临时字段 `multiInstance`。旧草稿的 `multiInstance=all` 仅在设计器加载时兼容映射。

### 3.2 条件网关

发布编译必须满足：

- 至少由拓扑校验保证两条出线。
- 必须且只能有一条 `isDefault=true` 兜底分支。
- 兜底分支不能配置条件。
- 普通分支必须配置规则。
- 普通分支 `priority >= 1`，同一网关内不可重复。

Runtime 对普通分支按 `priority` 从小到大求值，第一个命中即进入；全部未命中才进入兜底分支。

## 四、一期剩余：发起与办理闭环

顺序固定为：

1. **发起页**：按分类展示可发起应用 → 动态表单渲染 → 提交。
2. **审批详情页**：表单内容 + 节点进度时间线 + 同意 / 驳回 / 评论。
3. **待办中心**：待办 / 已办 / 我发起；“抄送我”在 CC Runtime 完成后加入，不先做空入口。
4. 设计器与真实 Core 做浏览器运行态验收：保存 Draft、校验、发布、发起、条件分支、或签/会签。

## 五、后续契约缺口

- 用户批量回显：用户 ID 列表 → 名称/账号，解决旧草稿已选成员回显 GUID 的问题。
- `supervisor / formContact / sequential / emptyStrategy / timeout` 的发布校验与 Runtime 执行。
- CC 节点运行时、抄送记录和“抄送我”查询。
- 加签、转交端点。
- 并行网关 split/join Runtime 与成对校验。
- 表单人员/部门、附件、明细表控件。
- 条件规则二期再开放 OR / NOT / between / in 等高级表达式编辑，不重复造规则引擎。

## 六、验证状态

- AdminWeb `vue-tsc -b` 通过。
- AdminWeb `yarn build` 通过。
- `Hui.Core.Workflow.Admin.Application` 编译通过，0 warning / 0 error。
- `Hui.Core.Workflow.Application` 编译通过，0 error；存在 `WorkItemService.cs` 的既有 nullable warning，本轮不扩大范围处理。
- 浏览器端真实保存/发布/运行态验收尚未执行，不能以编译通过替代。
