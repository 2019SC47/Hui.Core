console.log('HUIPROBE module loaded');

Ext.define('Hui.view.demo.Grid', {
    extend: 'Ext.grid.Panel',

    requires: [
        'Hui.component.PagingBar',
        'Ext.grid.column.RowNumberer',
        'Ext.selection.CheckboxModel'
    ],

    selModel: {
        type: 'checkboxmodel',
        showHeaderCheckbox: true
    },

    store: {
        fields: ['code', 'name', 'category', 'qty', 'status', 'updated'],
        pageSize: 10,
        sorters: [{ property: 'code', direction: 'ASC' }],
        proxy: {
            type: 'memory',
            enablePaging: true,
            data: (function () {
                    var rows = [],
                        categories = ['岸桥', '场桥', '正面吊', '集卡', '皮带机'],
                        i;
                    for (i = 1; i <= 23; i++) {
                        rows.push({
                            code: 'EQ' + Ext.String.leftPad(String(i), 4, '0'),
                            name: categories[i % 5] + '-' + Ext.String.leftPad(String(i), 2, '0') + '号机',
                            category: categories[i % 5],
                            qty: (i * 37) % 96 + 2,
                            status: i % 4 === 0 ? '停用' : (i % 3 === 0 ? '维修' : '运行'),
                            updated: Ext.Date.add(new Date(2026, 8, 25), Ext.Date.DAY, -i).toISOString()
                        });
                    }
                    return rows;
            })(),
            listeners: {
                exception: function (proxy, response, operation) {
                    console.log('HUIPROBE exception err=' + (operation && operation.getError && operation.getError()) +
                        ' status=' + (operation && operation.getErrorCode && operation.getErrorCode()));
                },
                beforeread: function (operation) {
                    console.log('HUIPROBE beforeread start=' + operation.getStart() + ' limit=' + operation.getLimit());
                }
            }
        },
        listeners: {
            load: function (st, records) {
                console.log('HUIPROBE store.load n=' + records.length + ' total=' + st.getTotalCount() + ' page=' + st.currentPage);
            }
        }
    },

    columns: [
        { xtype: 'rownumberer', width: 40 },
        { text: '设备编号', dataIndex: 'code', width: 110 },
        { text: '设备名称', dataIndex: 'name', flex: 1, minWidth: 160 },
        { text: '类别', dataIndex: 'category', width: 90 },
        { text: '点检项', dataIndex: 'qty', width: 80, align: 'right' },
        {
            text: '状态', dataIndex: 'status', width: 80,
            renderer: function (value) {
                var cls = value === '运行' ? 'hui-tag-ok' : (value === '维修' ? 'hui-tag-warn' : 'hui-tag-off');
                return '<span class="hui-tag ' + cls + '">' + value + '</span>';
            }
        },
        { text: '更新日期', dataIndex: 'updated', width: 110, renderer: function (value) { return Ext.Date.format(new Date(value), 'Y-m-d'); } }
    ],

    dockedItems: [{
        xtype: 'hui-paging',
        dock: 'bottom'
    }],

    viewConfig: {
        stripeRows: true
    }
});
