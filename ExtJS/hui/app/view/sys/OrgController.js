Ext.define('Hui.view.sys.OrgController', {
    extend: 'Ext.app.ViewController',

    alias: 'controller.sysOrg',

    requires: ['Hui.util.Api'],

    onAfterRender: function () {
        var me = this;

        if (me._loaded) {
            return;
        }
        me._loaded = true;
        me.loadList();
    },

    onRefresh: function () {
        this.lookupReference('orgTree').setLoading(true);
        this.loadList();
    },

    // Core 的 orgs 接口只返回扁平 parentId 列表，树由前端组装
    loadList: function () {
        var me = this,
            tree = me.lookupReference('orgTree');

        return Hui.util.Api.request({
            url: 'admin/system/orgs',
            method: 'GET'
        }).then(function (list) {
            me._orgs = list || [];
            tree.setRootNode({
                expanded: true,
                children: me.buildBranches(null)
            });
            tree.setLoading(false);
            me.fillParentCombo(null);
            return me._orgs;
        }).catch(function (error) {
            tree.setLoading(false);
            Ext.toast(error.title || '组织列表加载失败 (' + error.status + ')');
        });
    },

    buildBranches: function (parentId) {
        var me = this;

        return Ext.Array.map(Ext.Array.filter(me._orgs, function (org) {
            return (org.parentId || null) === (parentId || null);
        }), function (org) {
            var children = me.buildBranches(org.id);

            return {
                id: org.id,
                text: org.name,
                code: org.code,
                expanded: true,
                leaf: children.length === 0,
                children: children
            };
        });
    },

    findOrg: function (id) {
        var found = null;

        Ext.each(this._orgs || [], function (org) {
            if (org.id === id) {
                found = org;
                return false;
            }
        });
        return found;
    },

    // 编辑时上级候选排除自己和自己的子孙，避免挂成环
    collectBranch: function (id, accumulator) {
        var me = this;

        accumulator[id] = true;
        Ext.each(me._orgs, function (org) {
            if (org.parentId === id && !accumulator[org.id]) {
                me.collectBranch(org.id, accumulator);
            }
        });
        return accumulator;
    },

    fillParentCombo: function (excludeIds) {
        var data = [{ value: '', text: '（顶级组织）' }];

        Ext.each(this._orgs || [], function (org) {
            if (!excludeIds || !excludeIds[org.id]) {
                data.push({ value: org.id, text: org.name });
            }
        });
        this.lookupReference('orgForm').down('[name=parentId]').getStore().loadData(data, false);
    },

    // selectionchange 由 Ext.selection.Model 经 View、Panel 逐层转发，第二参恒为选中记录数组；
    // TreeStore 的 id 走 idProperty，取值用 getId() 而不是 get('id')
    onTreeSelect: function (tree, selected) {
        var me = this,
            node = selected && selected[0],
            org = node ? me.findOrg(node.getId()) : null;

        if (!org) {
            return;
        }
        me._mode = 'edit';
        me._currentId = org.id;
        me.fillParentCombo(me.collectBranch(org.id, {}));
        me.lookupReference('orgForm').getForm().setValues({
            parentId: org.parentId || '',
            code: org.code,
            name: org.name,
            type: org.type || '',
            sort: org.sort || 0,
            enabled: org.enabled !== false,
            remark: org.remark || ''
        });
        me.setEditorEnabled(true);
        me.lookupReference('orgHint').setHtml('正在编辑「' + Ext.String.htmlEncode(org.name) + '」');
    },

    onCreate: function () {
        var me = this,
            selected = me.lookupReference('orgTree').getSelectionModel().getSelection()[0],
            parent = selected ? me.findOrg(selected.getId()) : null,
            form = me.lookupReference('orgForm');

        me._mode = 'create';
        me._currentId = null;
        me.fillParentCombo(null);
        form.reset();
        form.getForm().setValues({
            parentId: parent ? parent.id : '',
            enabled: true,
            sort: 0
        });
        me.setEditorEnabled(true);
        me.lookupReference('orgHint').setHtml(parent
            ? '在「' + Ext.String.htmlEncode(parent.name) + '」下新建组织'
            : '新建顶级组织');
    },

    onResetForm: function () {
        var me = this,
            selected = me.lookupReference('orgTree').getSelectionModel().getSelection()[0];

        if (me._mode === 'create') {
            me.onCreate();
        } else if (selected) {
            me.onTreeSelect(me.lookupReference('orgTree'), [selected]);
        }
    },

    setEditorEnabled: function (enabled) {
        var me = this;

        Ext.each(['saveButton', 'resetButton', 'deleteButton'], function (ref) {
            me.lookupReference(ref).setDisabled(!enabled);
        });
        me.lookupReference('orgForm').setDisabled(!enabled);
    },

    onSave: function (button) {
        var me = this,
            form = me.lookupReference('orgForm'),
            values = form.getValues(),
            savedId;

        if (!form.isValid()) {
            return;
        }
        values.id = me._mode === 'edit' ? me._currentId : null;
        values.parentId = values.parentId || null;
        button.setDisabled(true).setText('保存中...');

        Hui.util.Api.request({
            url: 'admin/system/orgs/save',
            method: 'POST',
            data: values
        }).then(function (id) {
            savedId = id;
            Ext.toast('保存成功');
            return me.loadList();
        }).then(function () {
            me.selectOrg(savedId);
        }).catch(function (error) {
            Ext.toast(error.title || '保存失败 (' + error.status + ')');
        }).then(function () {
            button.setDisabled(false).setText('保存');
        });
    },

    selectOrg: function (id) {
        var tree = this.lookupReference('orgTree'),
            node = tree.getStore().getNodeById(id);

        if (node) {
            tree.getSelectionModel().select(node);
        }
    },

    onDelete: function () {
        var me = this,
            node = me.lookupReference('orgTree').getSelectionModel().getSelection()[0];

        if (!node) {
            return;
        }
        Ext.Msg.confirm('删除组织',
            '确定删除组织「' + node.get('text') + '」？存在下级组织时无法删除。',
            function (choice) {
                if (choice !== 'yes') {
                    return;
                }
                Hui.util.Api.request({
                    url: 'admin/system/orgs/' + node.getId(),
                    method: 'DELETE'
                }).then(function () {
                    Ext.toast('已删除');
                    me._mode = null;
                    me._currentId = null;
                    me.setEditorEnabled(false);
                    me.lookupReference('orgHint').setHtml('选择左侧组织进行编辑，或点“新增”在所选节点下建子组织。');
                    return me.loadList();
                }).catch(function (error) {
                    Ext.toast(error.title || '删除失败 (' + error.status + ')');
                });
            });
    }
});
