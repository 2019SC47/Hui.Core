---
name: erpa-extjs-frontend
description: Ext JS 7 (classic) frontend architecture, query.js structure, and component development skill for ERP_A (ESMS_WE). Enforces strict pure-Chinese #region skeleton, column layout rules (never use flex:1 on columns), CU/GU/BU utility reuse, paired editor+renderer bindings, safe file download patterns, and zero-pseudodefense frontend rules. Use when creating, modifying, or reviewing ExtJS 7 views, grids, forms, or utilities in ERP_A.
---

# ERP_A Ext JS 7 (Classic) 前端开发规范

针对 `ERP_A` (`ESMS_WE`) 项目的技术栈：**Ext JS 7 (classic) + WEBAPP 页面架构** 的企业级前端开发规范。

> 🔴 **排他声明**：本项目为标准的 **Ext JS 7 (classic)** 企业级客户端体系，**严禁触发或调用 `modern-web-guidance` 技能**；严禁引入与 ExtJS 组件体系相冲突的现代 HTML5/CSS 实验性 API。

---

## 1. 页面组织架构与标准骨架 (`query.js`)

系统一个业务菜单对应一个 `query.js`，入口为全局函数 `<菜单Id>_Query`，最后返回 `query_panel`。独立功能按钮（如新增/导出/弹窗）拆分在同级独立按钮 JS 文件中。

### 1.1 纯净中文 `#region` 骨架铁律
每个页面 `query.js` 必须严格遵循以下 **标准 `#region` 骨架**（纯净中文命名，严禁带数字序号与变量名后缀）：
```javascript
var MwContractDeclara_Query = function () {
    //#region 全局变量
    var toolbarWidth = 120;
    //#endregion 全局变量

    //#region 全局数据源
    var allUserStore = CU.getAllUserStore();
    var deptStore = QjcUtil.getDeptStore(false);
    var projStore = QjcUtil.getProjStore(false);
    var dicStore = CU.getDicStore('PAY_METHOD');
    //#endregion 全局数据源

    //#region 业务主面板
    var pSearchBtn = Ext.create('Ext.Button', {
        iconCls: 'x-fa fa-search', text: '搜索',
        handler: function () { p_grid.store.loadPage(1); }
    });

    var p_columns = [
        { text: '内码', dataIndex: 'Id', hidden: true },
        { text: '合同编号', dataIndex: 'ContractNo', width: 150 },
        {
            text: '经办人' + BU.nf,                     // BU.nf = 必填红星
            dataIndex: 'HandlerUserId', width: 120,
            editor: {
                xtype: 'combobox', store: allUserStore,
                displayField: 'USERNAME', valueField: 'USERID',
                queryMode: 'local', forceSelection: true, anyMatch: true
            },
            renderer: allUserStore.toValue              // editor 与 renderer 必须成对绑定
        },
        { text: '签订日期', dataIndex: 'SignDate', xtype: 'datecolumn', format: 'Y-m-d' },
        BU.fc                                           // BU.fc = 尾部自适应占位列
    ];

    var p_grid = Ext.create('Ext.grid.Panel', {
        columns: p_columns,
        store: p_store,
        // ...
    });
    //#endregion 业务主面板

    //#region 各种方法
    function openEditWindow(record) {
        // 弹窗或操作函数
    }
    //#endregion 各种方法

    //#region 主面板和加载事件
    var query_panel = Ext.create('Ext.panel.Panel', {
        layout: 'fit',
        items: [p_grid],
        storelist: [p_store, deptStore, projStore]     // 注册待批量加载的数据源
    });

    CU.panelPreStore(query_panel, "加载中...");        // 统一预加载
    return query_panel;
    //#endregion 主面板和加载事件
};
```

---

## 2. 表格 Columns 列宽铁律 (防崩溃禁令)

> ⛔ **核心铁律：仅禁止在 Grid / Tree 的列配置（Column）中设置 `flex: 1`！**

1. **绝不是每个列都必须给固定宽度**：
   - 需要固定尺寸的列（编码、日期、状态、金额、操作列）指定 `width`；
   - 需要根据屏幕自然铺满的长文本列（如“合同名称”、“备注”）**直接不写 `width` 属性**（省略 `width`），依靠末尾放置 `BU.fc` 或 Grid 配置 `forceFit: true` 自然铺满。
2. **严禁列级别写 `flex: 1`**：
   - 在 ExtJS 7 Classic 的复杂嵌套 Grid 中，列配置使用 `flex: 1` 极易导致死循环重绘计算或水平滚动条失效；
   - **面板、表单等非列布局的容器组件仍可按需正常使用 `flex`**。

---

## 3. 高频系统工具库 (`CU` / `GU` / `BU` / `QjcUtil`) 速查复用

系统已封装成熟高频轮子，**绝对禁止重复造轮子**：

### 3.1 `CommonUtil` (`CU`)
- **公共 Store 获取**：
  - `CU.getUserStore()`：在职/启用用户列表；
  - `CU.getAllUserStore()`：全量用户列表（包含离职人员，列表历史数据渲染必须使用全量 Store）；
  - `CU.getDicStore('DIC_CODE')`：获取系统数据字典 Store，渲染时直接 `renderer: dicStore.toValue`；
- **整表数据提取与保存**：
  - `CU.saveGridData(grid, url, callback)`：自动提取 Grid 中新增/修改/删除的所有行并提交后台；
- **文件下载窗口打开**：
  - `CU.openDownloadWindow(url)`：统一在此方法内打开真实下载链接。**绝对严禁在请求发起前提前弹出空白窗口（如 `about:blank`）**；
- **参数构造器**：
  - `CU.createSearch()`：构造标准查询条件树。

### 3.2 `GridUtil` (`GU`)
- `GU.getValues(form)`：一键提取 Form 中所有表单项的值，并自动完成多选下拉与特殊格式化转换。

### 3.3 `ButtonUtil` (`BU`)
- `BU.fc`：表格末尾自适应占位列，自动吸收表格剩余宽度。
- `BU.nf`：必填字段标题后附加的红色星号标识。

### 3.4 `QjcUtil`
- `QjcUtil.getDeptStore(autoLoad)`：部门组织架构树/列表数据源。
- `QjcUtil.getProjStore(autoLoad)`：船舶与工程项目数据源（存 `PROJ_NO`，渲染 `PROJ_ID`）。
- `QjcUtil.getCorpStore(autoLoad)`：公司主体数据源（渲染 `CORP_SIMPLE_NAME`）。
- `QjcUtil.getVendStore(autoLoad)`：供应商数据源。

---

## 4. 表格编辑与日期列规范

1. **编辑列成对绑定**：
   - 包含 `editor: { xtype: 'combobox', ... }` 的列，必须配对对应的 `renderer: store.toValue`；
   - 严禁只有编辑没有渲染导致表格显示原始 ID 编码。
2. **普通日期列统一规范**：
   - 默认直接使用原生 `datecolumn`：
     ```javascript
     { text: '发生日期', dataIndex: 'HappenDate', xtype: 'datecolumn', format: 'Y-m-d' }
     ```
   - 精确到秒的日期使用：`format: Ext.Date.patterns.ISO8601Long`（即 `Y-m-d H:i:s`）；
   - 后端保持 `DateTime` 原生类型，不要为普通展示在后台拼字符串。

---

## 5. 前端严禁伪防御与假兜底

1. **禁止假缺省**：提取数据时严禁编写 `rec.get('NAME') || ''`、`|| null`、`|| []` 等假动作代码。
2. **真实报错展示**：异步回调中统一使用后端返回的真实 `res.msg` 提示用户，**严禁使用 `res.msg || '操作失败'` 掩盖真实后端报错**。
3. **禁止吞噬异常**：严禁在前端无意义包裹 `try-catch` 并在 catch 块中仅写 `console.error` 吞噬异常。
