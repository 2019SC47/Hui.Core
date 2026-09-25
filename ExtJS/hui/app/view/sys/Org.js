Ext.define('Hui.view.sys.Org', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.sys-org',

    requires: [
        'Hui.util.Api',
        'Hui.view.sys.OrgController',
        'Ext.tree.Panel'
    ],

    controller: 'sysOrg',

    cls: 'hui-page',
    layout: 'border',

    listeners: {
        afterrender: 'onAfterRender'
    },

    items: [{
        region: 'west',
        xtype: 'treepanel',
        reference: 'orgTree',
        title: '组织',
        width: 300,
        split: true,
        collapsible: false,
        rootVisible: false,
        useArrows: true,
        lines: false,
        scrollable: 'y',
        store: {
            type: 'tree',
            root: { expanded: true, children: [] }
        },
        columns: [{
            xtype: 'treecolumn',
            text: '名称',
            dataIndex: 'text',
            flex: 1
        }, {
            text: '编码',
            dataIndex: 'code',
            width: 90
        }],
        dockedItems: [{
            xtype: 'toolbar',
            dock: 'top',
            ui: 'transparent',
            items: [{
                xtype: 'button',
                text: '刷新',
                iconCls: 'x-fa fa-rotate',
                handler: 'onRefresh'
            }, '->', {
                xtype: 'button',
                text: '新增',
                iconCls: 'x-fa fa-plus',
                handler: 'onCreate'
            }]
        }],
        listeners: {
            selectionchange: 'onTreeSelect'
        }
    }, {
        region: 'center',
        xtype: 'panel',
        reference: 'editorPanel',
        border: false,
        layout: {
            type: 'vbox',
            align: 'stretch'
        },
        items: [{
            xtype: 'container',
            cls: 'hui-page-head',
            layout: {
                type: 'vbox',
                align: 'start'
            },
            defaults: {
                xtype: 'component'
            },
            items: [{
                html: '<div class="hui-page-title">组织管理</div>'
            }, {
                reference: 'orgHint',
                cls: 'hui-page-desc',
                html: '选择左侧组织进行编辑，或点“新增”在所选节点下建子组织。'
            }]
        }, {
            xtype: 'form',
            reference: 'orgForm',
            bodyPadding: 20,
            border: false,
            disabled: true,
            defaults: {
                xtype: 'textfield',
                labelWidth: 84,
                labelAlign: 'right',
                anchor: '100%',
                margin: '0 0 14',
                width: 460,
                msgTarget: 'under'
            },
            items: [{
                xtype: 'combobox',
                name: 'parentId',
                fieldLabel: '上级组织',
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '（顶级组织）'}]
                },
                value: ''
            }, {
                name: 'code',
                fieldLabel: '组织编码',
                allowBlank: false,
                blankText: '请输入组织编码'
            }, {
                name: 'name',
                fieldLabel: '组织名称',
                allowBlank: false,
                blankText: '请输入组织名称'
            }, {
                name: 'type',
                fieldLabel: '实体性质',
                emptyText: '如 总公司 / 事业群 / 分公司'
            }, {
                xtype: 'numberfield',
                name: 'sort',
                fieldLabel: '排序',
                minValue: 0,
                allowDecimals: false,
                value: 0
            }, {
                xtype: 'checkboxfield',
                name: 'enabled',
                fieldLabel: '启用',
                inputValue: true,
                uncheckedValue: false,
                checked: true
            }, {
                xtype: 'textareafield',
                name: 'remark',
                fieldLabel: '备注',
                height: 66
            }]
        }],
        dockedItems: [{
            xtype: 'toolbar',
            dock: 'bottom',
            ui: 'footer',
            items: ['->', {
                xtype: 'button',
                text: '重置',
                disabled: true,
                reference: 'resetButton',
                handler: 'onResetForm'
            }, {
                xtype: 'button',
                text: '删除',
                disabled: true,
                reference: 'deleteButton',
                iconCls: 'x-fa fa-trash',
                handler: 'onDelete'
            }, {
                xtype: 'button',
                text: '保存',
                cls: 'hui-btn-primary',
                disabled: true,
                reference: 'saveButton',
                handler: 'onSave'
            }]
        }]
    }]
});
