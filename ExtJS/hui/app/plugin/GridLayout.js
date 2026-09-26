/**
 * 列布局插件：为表格挂上「菜单编码 + 表格键 + 场景」维度的布局方案能力。
 * 引擎在 Hui.util.GridLayoutManager，插件只负责生命周期、列头菜单与编辑守卫。
 *
 * 页面写法：plugins: { pLayout: { layoutKey: 'm_grid' } }
 * menuCode 省略时取所在页签面板的 menuCode（外壳写入），同一页面多张表格必须各自给出 layoutKey。
 */
Ext.define('Hui.plugin.GridLayout', {
    extend: 'Ext.plugin.Abstract',

    alias: 'plugin.pLayout',

    requires: ['Hui.util.Api', 'Hui.util.GridLayoutManager'],

    autoLoad: true,

    autoReloadOnReconfigure: true,

    //复杂表格（树形列、锁列表、运行期动态列）可关掉运行期切换，避免重配打断业务状态
    allowLayoutSwitch: true,

    //列权限总闸，关闭时连权限数据都不取
    allowColumnPermission: false,

    //true 出「列权限配置...」按角色细分，false 只出「列显示配置...」维护全局那一层
    allowGroupColumnPermission: false,

    sceneKey: 'DEFAULT',

    menuCode: null,

    layoutKey: null,

    init: function (grid) {
        var me = this;

        me.grid = grid;
        me.baseColumns = grid.initialConfig.columns || [];
        me.applyingLayout = false;

        grid.on('afterrender', me.onAfterRender, me, { single: true });
        grid.on('reconfigure', me.onReconfigure, me);
        grid.on('beforegridlayoutapply', me.onBeforeLayoutApply, me);
        grid.on('gridlayoutapplied', me.onLayoutApplied, me);
    },

    //插件构造时表格还没有父组件，menuCode/layoutKey 只能等 afterrender 再解析
    resolveIdentity: function () {
        var me = this,
            grid = me.grid,
            initialConfig = grid.initialConfig,
            menuCode = me.menuCode || initialConfig.menuCode || me.getPanelMenuCode(),
            layoutKey = me.layoutKey || initialConfig.layoutKey || initialConfig.layoutId || initialConfig.itemId || initialConfig.id;

        if (!menuCode) {
            Ext.raise('列布局插件必须配置 menuCode，或把表格放在带 menuCode 的页面面板里');
        }
        if (!layoutKey || String(layoutKey).indexOf('ext-comp-') === 0) {
            Ext.raise('列布局插件必须配置 layoutKey/layoutId，或为表格配置 layoutId、itemId、定制 id');
        }

        me.menuCode = menuCode;
        me.layoutKey = layoutKey;
        grid.menuCode = menuCode;
        grid.layoutKey = layoutKey;
        grid.layoutSceneKey = me.sceneKey;
    },

    //菜单页面板由外壳写入 menuCode，表格不必重复声明
    getPanelMenuCode: function () {
        var panel = this.grid.up('panel');

        while (panel) {
            if (panel.menuCode) {
                return panel.menuCode;
            }
            panel = panel.up('panel');
        }
        return null;
    },

    onAfterRender: function () {
        this.resolveIdentity();
        this.rebuildHeaderMenus();
        this.bindEditGuards();

        if (this.autoLoad !== false) {
            this.load();
        }
    },

    //编辑权限统一从编辑入口拦截
    bindEditGuards: function () {
        var me = this,
            grid = me.grid,
            grids = grid.lockedGrid ? [grid, grid.lockedGrid, grid.normalGrid] : [grid];

        Ext.Array.each(grids, function (item) {
            Ext.Array.each(['cellediting', 'rowediting'], function (ptype) {
                var editing = item.findPlugin(ptype);
                if (editing && !editing.__permEditGuarded) {
                    editing.__permEditGuarded = true;
                    editing.on('beforeedit', function (editor, context) {
                        return GridLayoutManager.canEditColumn(grid, context.column);
                    });
                }
            });
        });

        //checkcolumn 不走编辑插件，列重建后需要重新挂
        Ext.Array.each(grid.query('checkcolumn'), function (column) {
            if (!GridLayoutManager.canEditColumn(grid, column) && !column.disabled) {
                column.setDisabled(true);
            }
            if (!column.__permEditGuarded) {
                column.__permEditGuarded = true;
                column.on('beforecheckchange', function (checkColumn) {
                    return GridLayoutManager.canEditColumn(grid, checkColumn);
                });
            }
        });
    },

    //整体重建列后列头菜单还挂在旧 headerContainer 上，条目会指向已销毁的插件实例
    rebuildHeaderMenus: function () {
        var me = this,
            grids = me.grid.lockedGrid ? [me.grid.lockedGrid, me.grid.normalGrid] : [me.grid];

        Ext.Array.each(grids, function (grid) {
            var headerContainer = grid.getHeaderContainer();
            if (headerContainer.menu) {
                headerContainer.menu.destroy();
                headerContainer.menu = null;
            }
            me.addHeaderMenu(headerContainer);
        });
    },

    addHeaderMenu: function (headerContainer) {
        var me = this,
            menu = headerContainer.getMenu();

        if (menu.gridLayoutPlugin === me) {
            return;
        }
        menu.gridLayoutPlugin = me;

        var layoutItem = menu.add({
            text: '布局：原始布局',
            iconCls: 'x-fa fa-columns',
            menu: {
                items: [{ text: '加载中...', disabled: true }]
            }
        });
        layoutItem.menu.on('beforeshow', function () {
            me.refreshLayoutSubMenu(layoutItem.menu);
        });

        var saveItem = menu.add({
            text: '保存布局',
            iconCls: 'x-fa fa-save',
            menu: {
                items: [
                    {
                        text: '保存当前布局',
                        iconCls: 'x-fa fa-save',
                        handler: function () {
                            GridLayoutManager.saveCurrentLayout(me.grid);
                        }
                    },
                    {
                        text: '另存为新布局...',
                        iconCls: 'x-fa fa-save',
                        handler: function () {
                            me.openSaveDialog();
                        }
                    },
                    '-',
                    {
                        text: '删除当前布局',
                        iconCls: 'x-fa fa-remove',
                        handler: function () {
                            GridLayoutManager.deleteCurrentLayout(me.grid);
                        }
                    }
                ]
            }
        });
        saveItem.menu.on('beforeshow', function () {
            saveItem.menu.items.getAt(0).setDisabled(!GridLayoutManager.canSaveCurrent(me.grid));
            saveItem.menu.items.getAt(3).setDisabled(!GridLayoutManager.canDeleteCurrent(me.grid));
        });

        menu.on('beforeshow', function () {
            layoutItem.setText('布局：' + GridLayoutManager.getCurrentLayoutText(me.grid));
        });
    },

    //列头子菜单数据直接从布局上下文读取
    refreshLayoutSubMenu: function (subMenu) {
        var me = this;

        GridLayoutManager.loadLayoutList(me.grid, function (data) {
            if (subMenu.destroyed) {
                return;
            }

            var context = GridLayoutManager.prepareContext(me.grid),
                currentCode = context.selectedLayoutCode || '$DEFAULT',
                canSwitch = GridLayoutManager.isSwitchAllowed(me.grid),
                items = [],
                personalLayouts = Ext.Array.filter(data.layouts, function (item) {
                    return item.scopeType === 'U';
                }),
                publicLayouts = Ext.Array.filter(data.layouts, function (item) {
                    return item.scopeType === 'P';
                });

            if (personalLayouts.length) {
                items.push({ text: '我的方案', disabled: true });
                Ext.Array.each(personalLayouts, function (item) {
                    items.push(me.createLayoutMenuItem(item, currentCode, canSwitch));
                });
            }
            if (publicLayouts.length) {
                if (items.length) {
                    items.push('-');
                }
                items.push({ text: '管理员方案', disabled: true });
                Ext.Array.each(publicLayouts, function (item) {
                    items.push(me.createLayoutMenuItem(item, currentCode, canSwitch));
                });
            }
            if (items.length) {
                items.push('-');
            }

            items.push(me.createLayoutMenuItem({ layoutName: '原始布局', layoutCode: '$DEFAULT' }, currentCode, canSwitch));
            items.push('-');
            items.push({
                text: '恢复系统默认',
                iconCls: 'x-fa fa-undo',
                disabled: !canSwitch,
                handler: function (menuItem) {
                    me.runAfterHeaderMenuHide(menuItem, function () {
                        GridLayoutManager.restoreSystemDefault(me.grid);
                    });
                }
            });
            items.push({
                text: '管理布局...',
                iconCls: 'x-fa fa-wrench',
                handler: function () {
                    if (GridLayoutManager.isLayoutAdmin(me.grid)) {
                        GridLayoutManager.openAdminLayoutDialog(me.grid);
                    } else {
                        GridLayoutManager.openMyLayoutDialog(me.grid);
                    }
                }
            });
            items.push({
                text: '查看当前布局...',
                iconCls: 'x-fa fa-search',
                handler: function () {
                    GridLayoutManager.openLayoutPreview(me.grid, null);
                }
            });
            if (GridLayoutManager.isLayoutAdmin(me.grid) && me.allowColumnPermission) {
                items.push({
                    text: me.allowGroupColumnPermission ? '列权限配置...' : '列显示配置...',
                    iconCls: 'x-fa fa-eye-slash',
                    handler: function (menuItem) {
                        me.runAfterHeaderMenuHide(menuItem, function () {
                            if (me.allowGroupColumnPermission) {
                                GridLayoutManager.openPermDialog(me.grid);
                            } else {
                                GridLayoutManager.openGlobalCfgDialog(me.grid);
                            }
                        });
                    }
                });
            }

            subMenu.removeAll();
            subMenu.add(items);
        });
    },

    createLayoutMenuItem: function (layout, currentCode, canSwitch) {
        var me = this,
            text = layout.layoutName;

        if (layout.isPreferred) {
            text += '　　我的默认';
        }
        return {
            xtype: 'menucheckitem',
            text: text,
            disabled: !canSwitch,
            checked: layout.layoutCode === currentCode,
            handler: function (menuItem) {
                me.runAfterHeaderMenuHide(menuItem, function () {
                    GridLayoutManager.apply(me.grid, null, { layoutCode: layout.layoutCode, force: true });
                });
            }
        };
    },

    //菜单还开着就 reconfigure 会让列头菜单的 activeHeader 悬空，先收起菜单再执行
    runAfterHeaderMenuHide: function (menuItem, callback) {
        var headerMenu = menuItem.parentMenu.ownerCmp.parentMenu;
        headerMenu.on('hide', callback, null, { single: true });
        headerMenu.hide();
    },

    resolveSceneKey: function () {
        if (Ext.isFunction(this.sceneKey)) {
            return this.sceneKey(this.grid);
        }
        return this.sceneKey;
    },

    load: function (options, callback) {
        var me = this,
            sceneKey;

        options = options || {};
        if (options.columns) {
            me.baseColumns = options.columns;
        }

        sceneKey = Ext.isDefined(options.sceneKey) ? options.sceneKey : me.resolveSceneKey();
        if (!sceneKey) {
            return;
        }

        GridLayoutManager.apply(me.grid, me.baseColumns, {
            sceneKey: sceneKey,
            layoutCode: options.layoutCode,
            force: options.force === true
        }, callback);
    },

    openSaveDialog: function () {
        GridLayoutManager.openSaveDialog(this.grid);
    },

    onReconfigure: function (grid, store, columns) {
        if (this.applyingLayout || !columns) {
            return;
        }

        this.baseColumns = columns;
        GridLayoutManager.refreshBaseColumns(grid, columns);
        this.bindEditGuards();
        if (grid.rendered && this.autoReloadOnReconfigure !== false && this.resolveSceneKey()) {
            this.load({ force: true });
        }
    },

    onBeforeLayoutApply: function () {
        this.applyingLayout = true;
    },

    onLayoutApplied: function () {
        this.applyingLayout = false;
        this.rebuildHeaderMenus();
        this.bindEditGuards();
    },

    destroy: function () {
        var grid = this.grid;

        if (grid && !grid.destroyed) {
            grid.un('reconfigure', this.onReconfigure, this);
            grid.un('beforegridlayoutapply', this.onBeforeLayoutApply, this);
            grid.un('gridlayoutapplied', this.onLayoutApplied, this);
        }
        this.callParent();
    }
});
