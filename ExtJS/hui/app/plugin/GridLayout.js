/**
 * 列布局插件：把表格的列顺序、列宽、显隐按「菜单 + 表格键」存到后端，重开页面时还原。
 * 只覆盖 ERP_A / ESMS 里最常用的那一层；多方案、我的默认方案、列权限不在此实现。
 */
Ext.define('Hui.plugin.GridLayout', {
    extend: 'Ext.plugin.Abstract',

    alias: 'plugin.hui-gridlayout',

    requires: ['Hui.util.Api'],

    // 同一页面多张表格时的区分键，页面必须给稳定值（如 m_grid / u_grid）
    layoutKey: null,

    // 不给则取所在页签的菜单编码（外壳写入的 menuCode）
    menuCode: null,

    init: function (grid) {
        var me = this;

        if (!me.layoutKey) {
            Ext.raise('Hui.plugin.GridLayout 必须配置 layoutKey，否则同页多表会互相覆盖布局');
        }
        me.grid = grid;
        grid.on('afterrender', me.onAfterRender, me, { single: true });
    },

    onAfterRender: function () {
        var me = this,
            menuCode = me.getMenuCode();

        if (!menuCode) {
            Ext.raise('Hui.plugin.GridLayout 取不到 menuCode：表格不在带 menuCode 的页面面板里，且插件未显式配置');
        }
        // 基线要在套用远端布局之前采集，"恢复默认"才有可对照的原始列序与列宽
        me.baseColumns = me.collect();
        me.addHeaderMenu(menuCode);
        me.load(menuCode);
    },

    getMenuCode: function () {
        var panel = this.menuCode ? null : this.grid.up('panel');

        if (this.menuCode) {
            return this.menuCode;
        }
        while (panel) {
            if (panel.menuCode) {
                return panel.menuCode;
            }
            panel = panel.up('panel');
        }
        return null;
    },

    addHeaderMenu: function (menuCode) {
        var me = this,
            menu = me.grid.headerCt.getMenu(),
            saveItem, resetItem;

        if (!menu || menu.hasGridLayout) {
            return;
        }
        menu.hasGridLayout = true;
        saveItem = Ext.create('Ext.menu.Item', {
            text: '保存列布局',
            iconCls: 'x-fa fa-save',
            handler: function () {
                me.save(menuCode);
            }
        });
        resetItem = Ext.create('Ext.menu.Item', {
            text: '恢复默认布局',
            iconCls: 'x-fa fa-undo',
            handler: function () {
                me.reset(menuCode);
            }
        });
        menu.add('-', saveItem, resetItem);
    },

    // 只收有 dataIndex 的列：填充列、操作列这些没有稳定业务键，存下来也没法还原
    collect: function () {
        var columns = [];

        Ext.each(this.grid.headerCt.getGridColumns(), function (header) {
            if (!header.dataIndex) {
                return;
            }
            columns.push({
                dataIndex: header.dataIndex,
                seq: columns.length,
                width: header.getWidth(),
                hidden: header.hidden === true
            });
        });
        return columns;
    },

    apply: function (columns) {
        var headerCt = this.grid.headerCt,
            savedMap = {},
            heads = headerCt.getGridColumns(),
            ordered = [],
            dataSlots = [];

        Ext.each(columns, function (item) {
            var header = Ext.Array.findBy(heads, function (candidate) {
                return candidate.dataIndex === item.dataIndex;
            });

            if (header) {
                savedMap[item.dataIndex] = item;
                ordered.push({ header: header, state: item });
            }
        });
        // 布局里没有的列（新加的列）排在保存时那份之后，不会被吞掉
        Ext.each(heads, function (header) {
            if (header.dataIndex && !savedMap[header.dataIndex]) {
                ordered.push({ header: header });
            }
        });

        // 重排只在数据列的槽位之间进行：勾选列与填充列没有稳定业务键，不参与换位
        Ext.each(headerCt.items.items, function (header, index) {
            if (header.dataIndex) {
                dataSlots.push(index);
            }
        });
        Ext.each(ordered, function (entry, index) {
            var slot = dataSlots[index];

            if (slot !== undefined && headerCt.items.indexOf(entry.header) !== slot) {
                headerCt.move(entry.header, slot);
            }
        });

        Ext.each(ordered, function (entry) {
            if (!entry.state) {
                return;
            }
            if (entry.state.width) {
                entry.header.setWidth(entry.state.width);
            }
            entry.header.setHidden(entry.state.hidden === true);
        });
    },

    load: function (menuCode) {
        var me = this;

        Hui.util.Api.request({
            url: 'admin/system/grid-layouts?menuCode=' + menuCode + '&layoutKey=' + me.layoutKey
        }).then(function (list) {
            Ext.each(list || [], function (layout) {
                if (layout.layoutKey === me.layoutKey) {
                    me.apply(layout.columns || []);
                }
            });
        }).catch(function (error) {
            // 布局是锦上添花，读不到不能挡住表格本身显示
            Ext.toast(error.title || '列布局加载失败 (' + error.status + ')');
        });
    },

    save: function (menuCode) {
        var me = this;

        Hui.util.Api.request({
            url: 'admin/system/grid-layouts/save',
            method: 'POST',
            data: {
                menuCode: menuCode,
                layoutKey: me.layoutKey,
                columns: me.collect()
            }
        }).then(function () {
            Ext.toast('列布局已保存，下次打开生效');
        }).catch(function (error) {
            Ext.toast(error.title || '列布局保存失败 (' + error.status + ')');
        });
    },

    reset: function (menuCode) {
        var me = this;

        Hui.util.Api.request({
            url: 'admin/system/grid-layouts?menuCode=' + menuCode + '&layoutKey=' + me.layoutKey,
            method: 'DELETE'
        }).then(function () {
            me.apply(me.baseColumns);
            Ext.toast('已恢复默认布局');
        }).catch(function (error) {
            Ext.toast(error.title || '恢复默认失败 (' + error.status + ')');
        });
    }
});
