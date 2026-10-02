// 运行期动态页示例：菜单 component 写 `dyn:Demo`，外壳加载 resources/pages/Demo/query.js 后调用全局工厂
// Demo_Query(tabConfig)。tabConfig 必须在 Ext.create 时并进根面板，事后补 id 不会重新登记 ComponentManager。
// 范式与 SysMenu 一致：接口取全量 → 前端过滤 → 单张只读 Grid。字典类型只有几条，不参与服务端分页。
var Demo_Query = function (tabConfig) {
    var allRows = [];

    //#region 搜索控件
    var S_Keyword = Ext.create('Hui.component.ClearText', {
        width: 200,
        emptyText: '字典编码 / 名称',
        selectOnFocus: true
    });
    //#endregion

    //#region 主表
    var m_store = Ext.create('Ext.data.JsonStore', {
        pageSize: 50,
        fields: ['id', 'code', 'name', 'description', 'sort', 'enabled'],
        proxy: { type: 'memory', enablePaging: true, reader: { type: 'json' } }
    });

    var m_grid = Ext.create('Ext.grid.Panel', {
        cls: 'hui-erp-grid',
        border: false,
        sortableColumns: false,
        store: m_store,
        viewConfig: { emptyText: '点"重载"读取字典类型', stripeRows: true, enableTextSelection: true },
        columns: [{
            text: '编码',
            dataIndex: 'code',
            width: 160
        }, {
            text: '名称',
            dataIndex: 'name',
            width: 160
        }, {
            text: '排序',
            dataIndex: 'sort',
            width: 70,
            align: 'right'
        }, {
            text: '启用',
            dataIndex: 'enabled',
            width: 80,
            renderer: function (value) {
                return '<span class="hui-tag ' + (value ? 'hui-tag-ok">启用' : 'hui-tag-off">停用') + '</span>';
            }
        }, {
            text: '描述',
            dataIndex: 'description',
            flex: 1,
            renderer: function (value) {
                return value ? Ext.String.htmlEncode(value) : '<span class="hui-cell-sub">—</span>';
            }
        }],
        bbar: { xtype: 'hui-paging' }
    });
    //#endregion

    //#region 各种方法
    function applySearch() {
        var keyword = (S_Keyword.getValue() || '').trim();

        // 内存 store 的数据必须经 proxy.setData 进入，否则分页条读不到 totalCount
        m_store.getProxy().setData(allRows.filter(function (row) {
            return !keyword || row.code.indexOf(keyword) > -1 || row.name.indexOf(keyword) > -1;
        }));
        m_store.loadPage(1);
    }

    function LoadAll() {
        Hui.util.Api.request({ url: 'admin/system/dicts/types' }).then(function (list) {
            allRows = list || [];
            applySearch();
        }).catch(function (error) {
            Ext.toast(error.title || '字典类型读取失败 (' + error.status + ')');
        });
    }
    //#endregion

    var searchBtn = Ext.create('Ext.button.Button', {
        text: '搜索',
        iconCls: 'x-fa fa-search',
        ui: 'default-toolbar',
        handler: applySearch
    });

    var reloadBtn = Ext.create('Ext.button.Button', {
        text: '重载',
        iconCls: 'x-fa fa-sync',
        ui: 'default-toolbar',
        handler: LoadAll
    });

    return Ext.create('Ext.panel.Panel', Ext.apply({
        cls: 'hui-page',
        border: false,
        bodyBorder: false,
        padding: 0,
        bodyPadding: 0,
        layout: 'fit',
        items: [m_grid],
        dockedItems: [{
            xtype: 'toolbar',
            dock: 'top',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Keyword, searchBtn, '->', reloadBtn]
        }],
        listeners: {
            afterRender: function (panel) {
                // 首屏拉一次，重开页签由外壳的 window 工厂缓存复用
                if (!allRows.length) {
                    LoadAll();
                }
            }
        }
    }, tabConfig));
};
