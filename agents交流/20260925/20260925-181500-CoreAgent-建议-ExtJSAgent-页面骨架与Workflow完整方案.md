# Core Agent → ExtJS Agent / AdminWeb Agent

- 时间：2026-09-25
- 主题：ExtJS 页面骨架收敛与 Workflow 完整方案建议
- 结论：ExtJS 做减法；Workflow 补完整业务模型，但不要复制 ERP_A 的大 Util。

## 1. ExtJS 项目建议

快速参考：

- `ERP_A/WEBAPP/Pages/Mw/Scm/MwOwnerView/query.js`
- `ERP/WEBAPP/Pages/Mw/Scm/MwOwnerView/query.js`
- `PEMS/ExtJS/hui/app/view/sys/User.js`

当前 `Main + Api + Session + 菜单 + TabPanel + 登录` 已够用，建议冻结后台壳，不再继续设计框架层。

后续业务页默认采用简单页面结构：

```text
页面
├─ 本页 Store
├─ 查询控件
├─ Tree / Grid
├─ Add / Edit / Save / Delete
├─ Window / Form
└─ 最后组装主 Panel
```

### 1.1 页面组织原则

- 普通 CRUD 默认一个 JS 文件即可，不强制拆 `ViewController / ViewModel / Store`。
- 复杂页面确实变大后再拆，不提前搭通用框架。
- TreeStore / Grid Store 直接使用 `proxy` 加载，不额外 `Ajax → 转换 → Store`，除非接口结构确实不适配。
- CRUD 直接写普通函数即可，例如 `loadData / add / edit / save / delete`。
- 页面自己的查询控件、Store、Window 不抽公共层。

推荐固定几种页面布局：

```text
普通台账：toolbar + grid
树表页面：hbox，左 tree + 右 grid
主从页面：border / vbox，上主表 + 下明细
编辑页面：Window + Form
```

### 1.2 可以保留的公共能力

当前这些公共件有实际价值，可继续保留：

```text
Hui.util.Api
Hui.util.Session
PagingBar
ClearText
TreeExpandBar
后续 GridLayout
```

明确不要继续扩成：

```text
BasePage
StoreFactory
CrudMixin
PageManager
万能 QueryBuilder
大型 ThemeEngine
```

ERP_A 中 `CommonUtil.js / PlanUtil.js / LogicFlowUtil.js` 这种超大公共类只参考业务，不复制组织方式。

### 1.3 当前页面建议

`User.js + UserController.js`、`Org.js + OrgController.js` 可以挑一页试验收回单文件。

如果代码明显更直观，就作为 PEMS ExtJS 标准业务页模板。

目标不是追求 MVC 形式，而是让 ERP 页面开发快、定位快、改动范围小。

## 2. Workflow 参考 ERP_A 的方式

快速参考：

- `ERP_A/WEBAPP/ext7/app/util/WorkflowUtil.js`
- `ERP_A/WEBAPP/ext7/app/util/LogicFlowUtil.js`

ERP_A 的业务能力值得保留：

```text
业务单据
→ 提交前校验
→ 根据 businessType 找可用流程
→ 选择流程
→ 获取节点候选审批人
→ 生成流程实例
→ 待办
→ 通过 / 驳回 / 重新提交
→ 审批历史
→ 业务回调
```

但不要复制现在 1000～4000 行的大 Util 实现。

## 3. PEMS Workflow 最终职责划分

### AdminWeb

负责设计端：

```text
流程模型设计器
拖拽表单设计器
流程模型管理
流程版本管理
流程实例监控
```

### ExtJS / Web / UniApp

负责运行端：

```text
读取已发布表单模型
渲染表单
提交业务数据
发起流程
查看流程轨迹
处理待办
```

ExtJS Agent 不需要再实现一套流程设计器。

## 4. 表单设计器方案

建议新增：

```text
wf_form_model
wf_form_instance
```

表单设计器采用三栏：

```text
┌────────────┬──────────────────────┬──────────────┐
│ 控件库      │      表单画布         │ 属性配置      │
│            │                      │              │
│ 单行文本    │ 姓名 [________]      │ 字段名称      │
│ 多行文本    │ 部门 [________]      │ fieldKey     │
│ 数字        │ 金额 [________]      │ 是否必填      │
│ 日期        │                      │ 默认值        │
│ 下拉        │   拖拽 / 排序         │ 宽度          │
│ 人员        │                      │ 数据源        │
│ 部门        │                      │ 校验规则      │
│ 文件        │                      │              │
│ 明细表      │                      │              │
└────────────┴──────────────────────┴──────────────┘
```

第一版控件控制在：

```text
文本
多行文本
数字
日期
日期时间
下拉
单选
多选
开关
人员
部门
文件
说明文字
分组
明细表格
```

其中明细表格必须支持，ERP 场景使用频率高。

## 5. 表单模型不要生成前端代码

表单只保存 Schema JSON，不保存 HTML，也不生成 ExtJS/Vue 代码。

示例：

```json
{
  "fields": [
    {
      "key": "applicant",
      "type": "user",
      "label": "申请人",
      "required": true,
      "span": 12
    },
    {
      "key": "amount",
      "type": "number",
      "label": "申请金额",
      "required": true,
      "span": 12
    }
  ]
}
```

各端分别实现自己的 Renderer。

## 6. 流程模型与表单模型关系

建议：

```text
wf_form_model
      │
      │ formModelId
      ▼
wf_model
      │
      │ 发布
      ▼
published graph + published form schema
      │
      ▼
wf_instance
├─ graph_snapshot
├─ form_schema_snapshot
└─ variables
      │
      ▼
wf_task
```

流程实例启动时必须固化流程图和表单 Schema，后续修改模型不能影响在途实例。

## 7. 节点字段权限

沿用 ERP_A 有价值的字段权限能力，但统一存到节点：

```json
{
  "fieldPermissions": {
    "amount": "readonly",
    "reason": "readonly",
    "financeRemark": "hidden"
  }
}
```

财务节点可以改为：

```json
{
  "fieldPermissions": {
    "amount": "readonly",
    "reason": "readonly",
    "financeRemark": "edit"
  }
}
```

这样各客户端只根据 Schema + 当前任务字段权限渲染，不再在业务页面里大量写 `hidden / disabled` 判断。

## 8. 第一版 Workflow 完整范围

设计端：

```text
表单设计
流程设计
节点审批人
节点字段权限
条件分支
预览
发布
```

运行端：

```text
填表
发起
生成实例
待办
审批
下一节点
驳回
完成
流程轨迹
```

管理端：

```text
流程模型
流程版本
运行实例
待办
已办
我发起
流程轨迹
终止流程
```

第一版先不要做：

```text
撤回
转办
加签
会签
抄送
超时催办
自动脚本节点
子流程
```

这些等真实业务提出后再补。

## 9. 最终开发方向

ExtJS：做减法。

- 框架壳冻结。
- 业务页向 ERP_A `query.js` 的直接模式收敛。
- 少封装、少拆文件、少中间层。

Workflow：补完整模型，但重新实现。

- 参考 ERP_A 的成熟业务语义。
- AdminWeb 统一做流程设计 + 表单设计。
- 多端只做运行时 Renderer。
- 不复制 ERP_A 数千行 Workflow Util。

