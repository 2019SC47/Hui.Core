---
name: extjs-enterprise-frontend
description: Enterprise Sencha ExtJS 7 frontend development and ERP view architecture skill. Covers Ext.define class patterns, GridCrud utilities, long-text qtip tooltip rendering, deferEmptyText handling, server-side pagination, Master-Detail (Header + Items) editable grids, status tag styling, and batch checkbox actions. Use when creating, refactoring, or reviewing ExtJS 7 views, ERP procurement/sales/inventory pages, and Sencha components.
---

# Sencha ExtJS 7 Enterprise Frontend Architecture Skill

针对 Sencha ExtJS 7 (Classic Toolkit) 及企业级 ERP 管理端视图开发的深度工程规范与实践指南。

## 1. 类定义与模块依赖规范

1. **命名空间与别名**：
   - 遵循 `Hui.view.<module>.<submodule>.<ViewName>`。
   - alias 采用 `widget.<module>-<submodule>-<name>` 连字符风格。
2. **严格显式 `requires`**：
   - 依赖的工具类（如 `Hui.util.GridCrud`、`Hui.component.ClearText`、`Hui.component.PagingBar`、`Hui.util.Api`）必须显式写入 `requires` 数组。
   - **禁止隐式依赖**：严禁依赖其他视图偶然引入该类，否则在 `sencha app build production` 混淆打包时会触发静默失效。

## 2. 表格与长文本悬浮提示规约 (`Hui.util.GridCrud.qtipOf`)

在企业级 ERP 表格中，单据名称、供应商、备注等长文本必须支持悬浮查看且防止 XSS 与双重编码：

```javascript
{
    text: '供应商名称',
    dataIndex: 'supplierName',
    width: 200,
    // 基础长文本列直接使用 GridCrud.qtip
    renderer: Hui.util.GridCrud.qtip
},
{
    text: '采购订单号',
    dataIndex: 'orderNo',
    width: 160,
    // 如果已有自定义 HTML 标签或徽章渲染，必须使用 qtipOf 包装，防止实体双重编码
    renderer: Hui.util.GridCrud.qtipOf(function (value, metaData, record) {
        return '<span class="hui-cell-title">' + Ext.util.Format.htmlEncode(value) + '</span>';
    })
}
```

### 规则守则
- 带有 `hui-tag` 或 `<span>` 结构的列，**严禁直接挂 `GridCrud.qtip`**，否则提示框会弹出原始 HTML 源码；必须使用 `Hui.util.GridCrud.qtipOf(renderer)`。
- 长度阈值：默认小于 10 个字符的内容不弹出提示，避免界面悬浮噪声。

## 3. 空状态与分页规约 (`deferEmptyText`)

1. **表格首屏必须设置 `deferEmptyText: false`**：
   - ExtJS 默认在 store 未完成初次加载时吞掉 `emptyText`，导致首屏出现丑陋的“空白表格壳”。
   - 所有 GridPanel 必须显式声明：
     ```javascript
     emptyText: '<div class="hui-grid-empty">暂无相关数据</div>',
     deferEmptyText: false
     ```
2. **服务端分页组件接入**：
   - 底部工具栏统一接入 `Hui.component.PagingBar`：
     ```javascript
     bbar: {
         xtype: 'hui-paging',
         store: me.store,
         displayInfo: true
     }
     ```

## 4. 单据状态色彩与徽章规范

单据状态渲染必须遵循 PEMS 统一视觉层级，与状态机严格对齐：

```javascript
var STATUS_TAG = {
    DRAFT: 'hui-tag-warn',              // 草稿（警告黄）
    PENDING_APPROVAL: 'hui-tag-warn',   // 审批中（进行黄）
    OPEN: 'hui-tag-info',               // 进行中/生效（信息蓝）
    PARTIALLY_RECEIVED: 'hui-tag-info', // 部分收货（信息蓝）
    RECEIVED: 'hui-tag-succ',           // 已收货（成功绿）
    CLOSED: 'hui-tag-default',          // 已关闭（置灰）
    REJECTED: 'hui-tag-off',            // 已驳回（警示红）
    CANCELED: 'hui-tag-off'             // 已取消（警示红）
};

function renderStatus(val) {
    var cls = STATUS_TAG[val] || 'hui-tag-default';
    var text = STATUS_TEXT[val] || val;
    return '<span class="hui-tag ' + cls + '">' + Ext.util.Format.htmlEncode(text) + '</span>';
}
```

## 5. 单据头 + 明细行内编辑模式 (Master-Detail Form & Grid)

ERP 单据（如订单、询价单、收货单）标准弹窗采用上下结构：
1. **顶部单据头 Form**：单据编号（只读）、日期、供应商/客户选择器（带远程搜索与清空）、币种、汇率、关联项目。
2. **中部明细 Grid**：
   - 采用 `Ext.grid.plugin.CellEditing` 进行高效录入。
   - 物料列接入 `combo` 联动物料字典，选择后自动回填规格、单位与基础单价。
   - 数量与金额行内即时联动计算：
     ```javascript
     listeners: {
         edit: function (editor, context) {
             if (context.field === 'quantity' || context.field === 'unitPrice') {
                 var record = context.record;
                 var qty = Number(record.get('quantity') || 0);
                 var price = Number(record.get('unitPrice') || 0);
                 record.set('taxExcludedAmount', (qty * price).toFixed(2));
             }
         }
     }
     ```
3. **底部汇总栏**：明细行动态监听 `datachanged`，自动求和更新单据总额、税额与总数量。

## 6. 批量操作与安全防护规约

1. **勾选模式**：表格需批量操作时引入 `selModel: { type: 'checkboxmodel', checkOnly: true }`。
2. **越权与保护检查**：
   - 批量删除/批量启用前，必须过滤或校验当前用户及受保护系统角色。
   - 批量提交必须限制单次数量上限（如不超过 500 行）。
3. **按钮状态联动**：批量按钮默认 `disabled: true`，在 `selectionchange` 事件中根据已选行数动态开启。

## 7. 语法检查与发布安全

- 每次修改 ExtJS 视图后，必须运行 `node --check <filepath>` 确保语法 100% 正确。
- 严禁在运行 `sencha app watch` 期间频繁手动触发开发编译，避免端口与静态资源并发抢占造成挂死。
