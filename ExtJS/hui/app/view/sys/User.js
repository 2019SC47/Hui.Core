Ext.define('Hui.view.sys.User', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.sys-user',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.component.ClearText',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    // 样板页：查询卡 + 表格卡，写法对齐 ERP_A MW 系列 query.js（单文件、闭包 handler、普通函数做 CRUD）
    initComponent: function () {
        var me = this;

        //#region 查询控件
        var S_Keyword = Ext.create('Hui.component.ClearText', {
                width: 210,
                emptyText: '账号 / 登录名 / 姓名',
                selectOnFocus: true
            }),
            S_State = Ext.create('Ext.form.field.ComboBox', {
                width: 110,
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {
                    fields: ['value', 'text'],
                    data: [{value: '', text: '全部状态'}, {value: 1, text: '启用'}, {value: 0, text: '停用'}]
                },
                value: ''
            });

        function GetSearch() {
            return {
                keyword: (S_Keyword.getValue() || '').trim(),
                state: S_State.getValue() === undefined ? '' : S_State.getValue()
            };
        }
        //#endregion

        //#region 加载失败提示
        var loadErrorCmp = Ext.create('Ext.Component', {
            cls: 'hui-load-error',
            hidden: true,
            margin: '0 0 12',
            listeners: {
                element: 'el',
                click: function (event, target) {
                    if (target && target.getAttribute('data-action') === 'retry') {
                        event.preventDefault();
                        ReloadGrid();
                    }
                }
            }
        });

        function showLoadError(error) {
            loadErrorCmp.setHtml('<i class="x-fa fa-triangle-exclamation"></i>' +
                Ext.String.htmlEncode(error.title || '请求失败 (' + error.status + ')') +
                (error.traceId ? ' · traceId ' + Ext.String.htmlEncode(error.traceId) : '') +
                '<a class="hui-link" href="#" data-action="retry">重试</a>');
            loadErrorCmp.show();
        }

        function hideLoadError() {
            loadErrorCmp.hide();
        }
        //#endregion

        //#region 主表
        // 服务端分页只认 pageIndex/pageSize，不支持客户端排序，列排序已关闭
        var m_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'account', 'loginName', 'name', 'state', 'lastLoginAt', 'remark'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/system/users'),
                pageParam: 'pageIndex',
                startParam: null,
                limitParam: 'pageSize',
                sortParam: null,
                directionParam: null,
                groupParam: null,
                noCache: true,
                reader: {
                    type: 'json',
                    rootProperty: 'data.items',
                    totalProperty: 'data.totalCount'
                }
            },
            listeners: {
                beforeload: function (store) {
                    Ext.apply(store.proxy.extraParams, GetSearch());
                },
                load: function (store, records, successful, operation) {
                    if (successful) {
                        hideLoadError();
                        return;
                    }
                    showLoadError(Hui.util.Api.buildError(operation.getResponse()));
                }
            }
        });

        var m_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ ptype: 'pLayout', layoutKey: 'm_grid' }],
            selModel: {
                selType: 'checkboxmodel',
                ignoreRightMouseSelection: true
            },
            store: m_store,
            viewConfig: {
                emptyText: '填写条件后点"查询"加载数据',
                stripeRows: true,
                enableTextSelection: true
            },
            columns: [{
                text: '账号',
                dataIndex: 'account',
                width: 150
            }, {
                text: '姓名',
                dataIndex: 'name',
                width: 130
            }, {
                text: '登录名',
                dataIndex: 'loginName',
                width: 130
            }, {
                text: '状态',
                dataIndex: 'state',
                width: 100,
                renderer: function (value) {
                    return '<span class="hui-tag ' + (value === 1 ? 'hui-tag-ok">启用' : 'hui-tag-off">停用') + '</span>';
                }
            }, {
                text: '最后登录',
                dataIndex: 'lastLoginAt',
                width: 160,
                renderer: function (value) {
                    return value ? Ext.Date.format(new Date(value), 'Y-m-d H:i') : '—';
                }
            }, {
                text: '备注',
                dataIndex: 'remark',
                flex: 1,
                renderer: Hui.util.GridCrud.qtip
            }, {
                text: '操作', width: 108, menuDisabled: true,
                renderer: function () {
                    return '<a class="hui-link" data-act="edit">编辑</a><span class="hui-col-sep">|</span>' +
                        '<a class="hui-link" data-act="delete">删除</a>';
                }
            }],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 各种方法
        function Search() {
            m_store.loadPage(1);
        }

        function ReloadGrid() {
            m_store.loadPage(m_store.currentPage);
        }

        function Reset() {
            S_Keyword.reset();
            S_State.reset();
            Search();
        }

        function buildForm(isEdit) {
            return {
                xtype: 'form',
                bodyPadding: 16,
                defaults: {
                    xtype: 'textfield',
                    anchor: '100%',
                    labelWidth: 72,
                    msgTarget: 'under'
                },
                items: [{
                    name: 'account',
                    fieldLabel: '账号',
                    allowBlank: false,
                    blankText: '请输入账号',
                    readOnly: isEdit
                }, {
                    name: 'loginName',
                    fieldLabel: '登录名',
                    emptyText: '留空则与账号相同'
                }, {
                    name: 'name',
                    fieldLabel: '姓名',
                    allowBlank: false,
                    blankText: '请输入姓名'
                }, {
                    name: 'password',
                    fieldLabel: '密码',
                    inputType: 'password',
                    allowBlank: isEdit,
                    blankText: '新增用户必须设置密码',
                    emptyText: isEdit ? '留空表示不修改' : '至少 6 位'
                }, {
                    xtype: 'combobox',
                    name: 'state',
                    fieldLabel: '状态',
                    editable: false,
                    queryMode: 'local',
                    displayField: 'text',
                    valueField: 'value',
                    store: {
                        fields: ['value', 'text'],
                        data: [{value: 1, text: '启用'}, {value: 0, text: '停用'}]
                    },
                    value: 1
                }, {
                    xtype: 'textareafield',
                    name: 'remark',
                    fieldLabel: '备注',
                    height: 66
                }]
            };
        }

        function openEditor(record) {
            var isEdit = !!record,
                form = Ext.create(buildForm(isEdit)),
                win;

            win = Ext.create('Ext.window.Window', {
                title: isEdit ? '编辑用户 · ' + record.get('account') : '新增用户',
                width: 480,
                modal: true,
                resizable: false,
                constrain: true,
                layout: 'fit',
                items: [form],
                buttons: [{
                    text: '取消',
                    handler: function () {
                        win.close();
                    }
                }, {
                    text: '保存',
                    handler: function (button) {
                        Save(win, record, button, form);
                    }
                }]
            });

            if (isEdit) {
                form.getForm().setValues({
                    account: record.get('account'),
                    loginName: record.get('loginName'),
                    name: record.get('name'),
                    state: record.get('state'),
                    remark: record.get('remark')
                });
            }
            win.show();
        }

        function Save(win, record, button, form) {
            var basic = form.getForm(),
                values;

            if (!basic.isValid()) {
                return;
            }
            values = basic.getValues();
            values.id = record ? record.get('id') : null;
            if (record && !values.password) {
                delete values.password;
            }
            button.setDisabled(true).setText('保存中...');

            Hui.util.Api.request({
                url: 'admin/system/users/save',
                method: 'POST',
                data: values
            }).then(function () {
                Ext.toast('保存成功');
                win.close();
                ReloadGrid();
            }).catch(function (error) {
                button.setDisabled(false).setText('保存');
                Ext.toast(error.title || '保存失败 (' + error.status + ')');
            });
        }

        function DeleteGrid(record) {
            Ext.Msg.confirm('删除用户',
                '确定删除账号「' + Ext.String.htmlEncode(record.get('account')) + '」？该操作不可恢复。',
                function (choice) {
                    if (choice !== 'yes') {
                        return;
                    }
                    Hui.util.Api.request({
                        url: 'admin/system/users/' + record.get('id'),
                        method: 'DELETE'
                    }).then(function () {
                        Ext.toast('已删除');
                        ReloadGrid();
                    }).catch(function (error) {
                        Ext.toast(error.title || '删除失败 (' + error.status + ')');
                    });
                });
        }
        //#region 批量与导入导出
        // 导出走 JSON + base64 而不是文件流：下载请求要带 Authorization，
        // window.open 和隐藏表单跳转都塞不进请求头。MIME 由服务端给，前端不按扩展名猜。
        function saveBase64(fileName, base64, contentType) {
            var bytes = window.atob(base64),
                buf = new Uint8Array(bytes.length),
                url, link;

            for (var i = 0; i < bytes.length; i++) {
                buf[i] = bytes.charCodeAt(i);
            }
            url = window.URL.createObjectURL(new Blob([buf], {
                type: contentType || 'application/octet-stream'
            }));
            link = document.createElement('a');
            link.href = url;
            link.download = fileName;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        }

        function batchEnable() {
            Hui.util.GridCrud.batchAction({
                grid: m_grid,
                url: 'admin/system/users/batch-state',
                label: '启用',
                prompt: '先勾选要启用的用户',
                buildPayload: function (ids) {
                    return { ids: ids, state: 1 };
                },
                reload: ReloadGrid
            });
        }

        function batchDelete() {
            Hui.util.GridCrud.deleteRows({
                grid: m_grid,
                url: 'admin/system/users',
                label: '用户',
                prompt: '先勾选要删除的用户',
                title: '删除用户',
                confirmText: function (saved) {
                    return '确定删除选中的 ' + saved.length + ' 个账号？删除后不可恢复。';
                },
                reload: ReloadGrid
            });
        }

        function ExportUsers(button) {
            button.setDisabled(true).setText('导出中...');
            Hui.util.Api.request({
                url: 'admin/system/users/export',
                method: 'POST',
                data: GetSearch()
            }).then(function (data) {
                if (!data || !data.content) {
                    Ext.toast('服务端没有返回可下载的文件');
                    return;
                }
                if (!data.fileName || !data.contentType) {
                    Ext.toast('服务端返回的下载信息缺少文件名或类型');
                    return;
                }
                saveBase64(data.fileName, data.content, data.contentType);
                Ext.toast('已导出 ' + (data.rowCount || 0) + ' 个用户');
            }).catch(function (error) {
                Ext.toast(error.title || '导出失败 (' + error.status + ')');
            }).then(function () {
                button.setDisabled(false).setText('导出');
            });
        }

        function openImportWin() {
            var resultStore = Ext.create('Ext.data.JsonStore', {
                    fields: ['row', 'account', 'ok', 'message']
                }),
                fileField = Ext.create('Ext.form.field.File', {
                    name: 'file',
                    fieldLabel: 'Excel 文件',
                    buttonText: '选择文件',
                    allowBlank: false,
                    blankText: '请选择要导入的文件',
                    msgTarget: 'under'
                }),
                resultGrid = Ext.create('Ext.grid.Panel', {
                    title: '校验结果',
                    margin: '12 0 0',
                    height: 220,
                    hidden: true,
                    store: resultStore,
                    columns: [{
                        text: '行号', dataIndex: 'row', width: 66, align: 'right'
                    }, {
                        text: '账号', dataIndex: 'account', width: 150
                    }, {
                        text: '结果', dataIndex: 'ok', width: 80, menuDisabled: true,
                        renderer: function (value) {
                            return '<span class="hui-tag ' + (value ? 'hui-tag-ok">通过' : 'hui-tag-off">不通过') + '</span>';
                        }
                    }, {
                        text: '说明', dataIndex: 'message', flex: 1,
                        renderer: Hui.util.GridCrud.qtip
                    }]
                }),
                btnImport = Ext.create('Ext.button.Button', {
                    text: '确认导入',
                    disabled: true,
                    handler: function () {
                        postFile('admin/system/users/import', btnImport, function (data) {
                            var failures = (data && data.failures) || [];

                            btnImport.setDisabled(true);
                            if (failures.length) {
                                Ext.Msg.alert('导入结果', '已导入 ' + ((data.successCount || 0)) + ' 行，' +
                                    failures.length + ' 行未通过：\n' + Ext.Array.map(failures.slice(0, 8), function (item) {
                                        return '· 第 ' + item.row + ' 行：' + (item.reason || '未通过');
                                    }).join('\n'));
                                return;
                            }
                            Ext.toast('已导入 ' + ((data && data.successCount) || 0) + ' 个用户');
                            win.close();
                            ReloadGrid();
                        });
                    }
                }),
                win;

            // 表单提交带不上 Authorization：classic 的 form.submit 一遇到 filefield 就改走隐藏 iframe。
            // 所以文件读成 base64 后走统一请求出口，与导出的 base64 回程对称。
            function postFile(url, button, onResult) {
                var input = fileField.fileInputEl.dom,
                    file = input.files && input.files[0],
                    label = button.getText(),
                    reader;

                if (!file) {
                    Ext.toast('请先选择文件');
                    return;
                }
                btnImport.setDisabled(true);
                button.setDisabled(true).setText('上传中...');
                reader = new window.FileReader();

                reader.onload = function () {
                    Hui.util.Api.request({
                        url: url,
                        method: 'POST',
                        data: { fileName: file.name, content: reader.result.split(',')[1] }
                    }).then(function (data) {
                        onResult(data);
                    }).catch(function (error) {
                        Ext.toast(error.title || '上传失败，请确认文件后重试');
                    }).then(function () {
                        button.setDisabled(false).setText(label);
                    });
                };
                reader.onerror = function () {
                    button.setDisabled(false).setText(label);
                    Ext.toast('文件读取失败，请重新选择');
                };
                reader.readAsDataURL(file);
            }

            function onValidated(data) {
                var rows = (data && data.rows) || [],
                    failed = Ext.Array.filter(rows, function (item) {
                        return !item.ok;
                    });

                resultStore.loadData(rows);
                resultGrid.show();
                if (!rows.length) {
                    Ext.toast('文件里没有读到数据行');
                    return;
                }
                if (failed.length) {
                    Ext.toast(failed.length + ' 行没通过校验，改好后重新上传');
                    return;
                }
                btnImport.setDisabled(false);
                Ext.toast(rows.length + ' 行全部校验通过，可以导入');
            }

            var form = Ext.create('Ext.form.Panel', {
                bodyPadding: 14,
                scrollable: true,
                items: [{
                    xtype: 'component',
                    margin: '0 0 12',
                    html: '按模板列填写后上传。校验全部通过才能导入，导入结果以服务端逐行判定为准。'
                }, fileField, resultGrid]
            });

            win = Ext.create('Ext.window.Window', {
                title: '导入用户',
                width: 720,
                modal: true,
                constrain: true,
                layout: 'fit',
                items: [form],
                buttons: [{
                    text: '下载模板',
                    handler: function (button) {
                        button.setDisabled(true);
                        Hui.util.Api.request({ url: 'admin/system/users/import-template' }).then(function (data) {
                            if (!data || !data.content) {
                                Ext.toast('服务端没有返回模板');
                                return;
                            }
                            if (!data.fileName || !data.contentType) {
                                Ext.toast('服务端返回的下载信息缺少文件名或类型');
                                return;
                            }
                            saveBase64(data.fileName, data.content, data.contentType);
                        }).catch(function (error) {
                            Ext.toast(error.title || '模板下载失败 (' + error.status + ')');
                        }).then(function () {
                            button.setDisabled(false);
                        });
                    }
                }, '->', {
                    text: '校验',
                    iconCls: 'x-fa fa-check',
                    handler: function (button) {
                        postFile('admin/system/users/validate', button, onValidated);
                    }
                }, btnImport, {
                    text: '关闭',
                    handler: function () {
                        win.close();
                    }
                }]
            });
            win.show();
        }
        //#endregion

        // 操作列是文字链接，按 data-act 分派（actioncolumn 在本版本不渲染纯文字项）
        m_grid.on('cellclick', function (grid, cell, colIdx, record, tr, rowIndex, event) {
            var target = event.getTarget('[data-act]', 10);

            if (!target) {
                return;
            }
            if (target.getAttribute('data-act') === 'edit') {
                openEditor(record);
            } else {
                DeleteGrid(record);
            }
        });
        //#endregion

        //#region 工具条与主面板
        var searchBtn = Ext.create('Ext.button.Button', {
                text: '查询',
                iconCls: 'x-fa fa-search',
                ui: 'default-toolbar',
                handler: Search
            }),
            resetBtn = Ext.create('Ext.button.Button', {
                text: '重置',
                iconCls: 'x-fa fa-undo',
                ui: 'default-toolbar',
                handler: Reset
            }),
            addBtn = Ext.create('Ext.button.Button', {
                text: '新增用户',
                iconCls: 'x-fa fa-plus',
                ui: 'default-toolbar',
                handler: function () {
                    openEditor(null);
                }
            }),
            deleteBtn = Ext.create('Ext.button.Button', {
                text: '删除',
                iconCls: 'x-fa fa-trash',
                ui: 'default-toolbar',
                handler: batchDelete
            }),
            enableBtn = Ext.create('Ext.button.Button', {
                text: '批量启用',
                iconCls: 'x-fa fa-check',
                ui: 'default-toolbar',
                handler: batchEnable
            }),
            importBtn = Ext.create('Ext.button.Button', {
                text: '导入',
                iconCls: 'x-fa fa-upload',
                ui: 'default-toolbar',
                handler: openImportWin
            }),
            exportBtn = Ext.create('Ext.button.Button', {
                text: '导出',
                iconCls: 'x-fa fa-download',
                ui: 'default-toolbar',
                handler: function (button) {
                    ExportUsers(button);
                }
            });

        me.items = [{
            xtype: 'toolbar',
            cls: 'hui-query-bar',
            margin: 0,
            padding: '4 6',
            items: [S_Keyword, S_State, searchBtn, resetBtn]
        }, loadErrorCmp, {
            xtype: 'panel',
            cls: 'hui-grid-card',
            border: false,
            flex: 1,
            layout: 'fit',
            items: [m_grid],
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                ui: 'transparent',
                cls: 'hui-action-toolbar',
                padding: '4 6',
                items: ['->', addBtn, deleteBtn, '-', enableBtn, '-', importBtn, exportBtn]
            }]
        }];

        me.callParent(arguments);
    }
});
