Ext.define('Hui.view.school.student.Dormitory', {
    extend: 'Ext.panel.Panel',
    alias: 'widget.school-student-dormitory',

    border: false,
    bodyBorder: false,
    padding: 0,
    bodyPadding: 0,

    requires: [
        'Hui.util.GridCrud',
        'Hui.component.PagingBar',
        'Hui.util.Api',
        'Ext.window.Window'
    ],

    cls: 'hui-page',
    layout: {
        type: 'vbox',
        align: 'stretch'
    },

    // 宿舍：契约源 SchoolDormitoryAdminController 的四类资源 12 端点 + SchoolDormitoryAdminService。
    // 一个菜单叶（063 的 school.student.dormitory，component school/student/Dormitory）要装下
    // 楼栋 / 房间 / 床位 / 入住记录四张表，所以做成四标签页，每签自己的查询条与分页。
    // 四段列表的筛选能力各不相同，都按服务实际判的条件出控件：
    //   楼栋 = schoolId/campusId/enabled/keyword(code|name)，排序 Code asc；
    //   房间 = schoolId/buildingId/enabled/keyword(roomNo|name)，排序 Floor asc → RoomNo asc；
    //   床位 = schoolId/roomId/enabled/availableOnly/keyword(bedNo)，排序 BedNo asc，
    //          Occupied 是服务端第二趟查询算的，只算 ACTIVE 的入住记录；
    //   入住 = schoolId/studentId/buildingId/roomId/status/keyword(学号|姓名)，排序 CheckInDate desc，
    //        五表 InnerJoin 所以直接给学生与位置的名字；**基类的 enabled 这一段服务根本不判**（表没这列），
    //        所以这签不给启用筛选。
    // 🔴 入住三端点没有删除：assign 新增 ACTIVE；transfer 把老行改 TRANSFERRED 再**新插一行 ACTIVE**（返回新行 id）；
    //   checkout 改 CHECKED_OUT。历史行只读，所以行内入口按 status 分。
    // 🔴 assign 要求学生在住且**学生启用**；床位要求床位/房间/楼栋**三层都启用且同校**；
    //   性别限制：学生性别空白直接跳过，否则房间与楼栋都得是 MIXED 或与学生性别相等（楼栋 MALE + 房间 MIXED 仍然拦）。
    //   transfer 只查学生存在（「学生不存在。」），不判学校也不判启用，与 assign 不是同一条口径。
    // 🔴 三条 delete 都只拦下级引用且都没有 not-found；**床位查的是所有入住记录（含历史）**，
    //   所以"没占着但住过"的床位删不掉，只能停用。
    initComponent: function () {
        var me = this,
            schoolMap = {},
            campusMap = {},
            buildingMap = {},
            roomMap = {},
            schoolCandidates = [],
            campusRows = [],
            buildingRows = [],
            roomRows = [],
            studentRows = [],
            genderOptions = [{value: 'MALE', text: '男 MALE'}, {value: 'FEMALE', text: '女 FEMALE'},
                {value: 'MIXED', text: '不限 MIXED'}],
            genderNames = {MALE: '男生', FEMALE: '女生', MIXED: '不限'},
            assignmentStatusNames = {ACTIVE: '在住', TRANSFERRED: '已调宿', CHECKED_OUT: '已退宿'};

        function unknownText(label) {
            return '<span class="hui-cell-sub">（' + label + '）</span>';
        }

        function mapText(map, value, label) {
            return map[value] ? Ext.String.htmlEncode(map[value]) : (value ? unknownText(label) : '—');
        }

        function textOrDash(value) {
            return value ? Ext.String.htmlEncode(String(value)) : '—';
        }

        function genderText(value) {
            return genderNames[value] ? Ext.String.htmlEncode(genderNames[value]) +
                '<span class="hui-cell-sub"> ' + Ext.String.htmlEncode(String(value)) + '</span>'
                : textOrDash(value);
        }

        function enabledText(value) {
            return value ? '启用' : '<span class="hui-cell-sub">停用</span>';
        }

        // DateOnly 原样显字符串：转成 Date 再打印会因时区挪一天
        function dateText(value) {
            return value ? Ext.String.htmlEncode(String(value).slice(0, 10)) : '—';
        }

        function timeText(value) {
            var date = value ? new Date(value) : null;

            return date && !isNaN(date.getTime()) ? Ext.Date.format(date, 'Y-m-d H:i') : '—';
        }

        function comboOf(config) {
            return Ext.create('Ext.form.field.ComboBox', Ext.apply({
                editable: false,
                queryMode: 'local',
                displayField: 'text',
                valueField: 'value',
                store: {fields: ['value', 'text'], data: [{value: '', text: '全部'}]},
                value: ''
            }, config));
        }

        // 换学校后原选中值可能已不属于新候选：还在列表里就留着，不在才清（与 Classroom 同口径）
        function reseed(combo, list) {
            var store = combo.getStore(),
                current = combo.getValue();

            store.loadData(list);
            if (current && !store.findRecord('value', current)) {
                combo.setValue('');
            }
        }

        //#region 数据加载失败提示（四签共用一条）
        var loadErrorCmp = Ext.create('Ext.Component', {
            cls: 'hui-load-error',
            hidden: true,
            margin: '0 0 12',
            listeners: {
                element: 'el',
                click: function (event, target) {
                    if (target && target.getAttribute('data-action') === 'retry') {
                        event.preventDefault();
                        activeStore().loadPage(activeStore().currentPage || 1);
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

        //#region 候选
        function schoolOptions(allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(schoolCandidates, function (item) {
                list.push({value: item.value, text: item.text});
            });
            return list;
        }

        function campusOptions(schoolId, allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(campusRows, function (item) {
                if (!schoolId || item.schoolId === schoolId) {
                    list.push({value: item.id, text: item.name + '（' + item.code + '）'});
                }
            });
            return list;
        }

        function buildingOptions(schoolId, allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(buildingRows, function (item) {
                if (!schoolId || item.schoolId === schoolId) {
                    list.push({value: item.id, text: item.name + '（' + item.code + '）'});
                }
            });
            return list;
        }

        function roomOptions(schoolId, buildingId, allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(roomRows, function (item) {
                if ((!schoolId || item.schoolId === schoolId) && (!buildingId || item.buildingId === buildingId)) {
                    list.push({value: item.id,
                        text: (buildingMap[item.buildingId] || '未知楼') + ' · ' + item.roomNo + '（' + item.name + '）'});
                }
            });
            return list;
        }

        // 床位候选走服务端：availableOnly=true 让服务端按 ACTIVE 排除已占床位，客户端不自己判占用
        function bedOptionsOf(beds, allText) {
            var list = allText ? [{value: '', text: allText}] : [];

            Ext.each(beds, function (item) {
                var room = roomMap[item.roomId];

                list.push({value: item.id,
                    text: (room ? room + ' · ' : '未知房间 · ') + item.bedNo + (item.enabled ? '' : '（已停用）')});
            });
            return list;
        }

        function studentOptions(schoolId) {
            var list = [{value: '', text: '全部学生'}];

            Ext.each(studentRows, function (item) {
                if (!schoolId || item.schoolId === schoolId) {
                    list.push({value: item.id, text: item.name + '（' + item.studentNo + '）'});
                }
            });
            return list;
        }

        function loadBedCandidates(schoolId, onSuccess) {
            var url = 'admin/school/student/dormitory/beds?pageSize=1000&pageIndex=1&availableOnly=true';

            if (schoolId) {
                url += '&schoolId=' + schoolId;
            }
            Hui.util.Api.request({url: url}).then(function (page) {
                onSuccess((page && page.items) || []);
            }, function () {
                onSuccess([]);
            });
        }
        //#endregion

        //#region 楼栋
        var B_School = comboOf({width: 170, emptyText: '全部学校'}),
            B_Campus = comboOf({width: 170, emptyText: '全部校区'}),
            B_Enabled = comboOf({width: 110, store: {fields: ['value', 'text'], data: [{value: '', text: '全部状态'},
                {value: 'true', text: '启用'}, {value: 'false', text: '停用'}]}}),
            B_Keyword = Ext.create('Ext.form.field.Text', {width: 160, emptyText: '编码或名称'});

        B_School.on('select', function (combo, selected) {
            reseed(B_Campus, campusOptions(selected[0].get('value'), '全部校区'));
        });

        function buildingSearch() {
            return {schoolId: B_School.getValue() || '', campusId: B_Campus.getValue() || '',
                enabled: B_Enabled.getValue() || '', keyword: (B_Keyword.getValue() || '').trim()};
        }

        var b_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'schoolId', 'campusId', 'code', 'name', 'genderLimit', 'enabled', 'createdAt', 'updatedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/student/dormitory/buildings'),
                pageParam: 'pageIndex',
                startParam: null,
                limitParam: 'pageSize',
                sortParam: null,
                directionParam: null,
                groupParam: null,
                noCache: true,
                reader: {type: 'json', rootProperty: 'data.items', totalProperty: 'data.totalCount'}
            },
            listeners: {
                beforeload: function (store) {
                    Ext.apply(store.proxy.extraParams, buildingSearch());
                },
                load: function (store, records, successful, operation) {
                    if (successful) {
                        hideLoadError();
                        return;
                    }
                    showLoadError(Hui.util.Api.buildError(operation));
                }
            }
        });

        function editDeleteActions() {
            return '<a class="hui-link" data-act="edit">编辑</a><span class="hui-col-sep">|</span>' +
                '<a class="hui-link" data-act="delete">删除</a>';
        }

        var b_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 'dormitory_building_grid'}],
            store: b_store,
            viewConfig: {deferEmptyText: false, emptyText: '填写条件后点"查询"加载数据', stripeRows: true, enableTextSelection: true},
            columns: [{
                text: '学校', dataIndex: 'schoolId', width: 140,
                renderer: function (v) { return mapText(schoolMap, v, '未知学校'); }
            }, {
                text: '校区', dataIndex: 'campusId', width: 130,
                renderer: function (v) { return mapText(campusMap, v, '未知校区'); }
            }, {text: '编码', dataIndex: 'code', width: 90, renderer: textOrDash}, {
                text: '名称', dataIndex: 'name', width: 150, renderer: Hui.util.GridCrud.qtipOf(textOrDash)
            }, {text: '性别限制', dataIndex: 'genderLimit', width: 130, renderer: genderText}, {
                text: '启用', dataIndex: 'enabled', width: 80, renderer: enabledText
            }, {text: '创建时间', dataIndex: 'createdAt', width: 125, renderer: timeText}, {
                text: '更新时间', dataIndex: 'updatedAt', width: 125, renderer: timeText
            }, {text: '操作', width: 100, menuDisabled: true, renderer: editDeleteActions}],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 房间
        var R_School = comboOf({width: 170, emptyText: '全部学校'}),
            R_Building = comboOf({width: 180, emptyText: '全部宿舍楼'}),
            R_Enabled = comboOf({width: 110, store: {fields: ['value', 'text'], data: [{value: '', text: '全部状态'},
                {value: 'true', text: '启用'}, {value: 'false', text: '停用'}]}}),
            R_Keyword = Ext.create('Ext.form.field.Text', {width: 160, emptyText: '房间号或名称'});

        R_School.on('select', function (combo, selected) {
            reseed(R_Building, buildingOptions(selected[0].get('value'), '全部宿舍楼'));
        });

        function roomSearch() {
            return {schoolId: R_School.getValue() || '', buildingId: R_Building.getValue() || '',
                enabled: R_Enabled.getValue() || '', keyword: (R_Keyword.getValue() || '').trim()};
        }

        var r_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'schoolId', 'buildingId', 'roomNo', 'name', 'floor', 'genderLimit', 'enabled',
                'createdAt', 'updatedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/student/dormitory/rooms'),
                pageParam: 'pageIndex',
                startParam: null,
                limitParam: 'pageSize',
                sortParam: null,
                directionParam: null,
                groupParam: null,
                noCache: true,
                reader: {type: 'json', rootProperty: 'data.items', totalProperty: 'data.totalCount'}
            },
            listeners: {
                beforeload: function (store) {
                    Ext.apply(store.proxy.extraParams, roomSearch());
                },
                load: function (store, records, successful, operation) {
                    if (successful) {
                        hideLoadError();
                        return;
                    }
                    showLoadError(Hui.util.Api.buildError(operation));
                }
            }
        });

        var r_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 'dormitory_room_grid'}],
            store: r_store,
            viewConfig: {deferEmptyText: false, emptyText: '填写条件后点"查询"加载数据', stripeRows: true, enableTextSelection: true},
            columns: [{
                text: '学校', dataIndex: 'schoolId', width: 130,
                renderer: function (v) { return mapText(schoolMap, v, '未知学校'); }
            }, {
                text: '宿舍楼', dataIndex: 'buildingId', width: 140,
                renderer: function (v) { return mapText(buildingMap, v, '未知宿舍楼'); }
            }, {text: '房间号', dataIndex: 'roomNo', width: 90, renderer: textOrDash}, {
                text: '名称', dataIndex: 'name', width: 140, renderer: Hui.util.GridCrud.qtipOf(textOrDash)
            }, {text: '楼层', dataIndex: 'floor', width: 70}, {
                text: '性别限制', dataIndex: 'genderLimit', width: 130, renderer: genderText
            }, {text: '启用', dataIndex: 'enabled', width: 80, renderer: enabledText}, {
                text: '创建时间', dataIndex: 'createdAt', width: 125, renderer: timeText
            }, {text: '更新时间', dataIndex: 'updatedAt', width: 125, renderer: timeText}, {
                text: '操作', width: 100, menuDisabled: true, renderer: editDeleteActions}],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 床位
        var D_School = comboOf({width: 170, emptyText: '全部学校'}),
            D_Room = comboOf({width: 210, emptyText: '全部房间'}),
            D_Enabled = comboOf({width: 110, store: {fields: ['value', 'text'], data: [{value: '', text: '全部状态'},
                {value: 'true', text: '启用'}, {value: 'false', text: '停用'}]}}),
            D_Available = comboOf({width: 130, store: {fields: ['value', 'text'], data: [
                {value: '', text: '全部床位'}, {value: 'true', text: '只看空闲'}]}}),
            D_Keyword = Ext.create('Ext.form.field.Text', {width: 130, emptyText: '床位号'});

        D_School.on('select', function (combo, selected) {
            reseed(D_Room, roomOptions(selected[0].get('value'), '', '全部房间'));
        });

        function bedSearch() {
            return {schoolId: D_School.getValue() || '', roomId: D_Room.getValue() || '',
                enabled: D_Enabled.getValue() || '', availableOnly: D_Available.getValue() || '',
                keyword: (D_Keyword.getValue() || '').trim()};
        }

        var d_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'schoolId', 'roomId', 'bedNo', 'enabled', 'occupied', 'createdAt', 'updatedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/student/dormitory/beds'),
                pageParam: 'pageIndex',
                startParam: null,
                limitParam: 'pageSize',
                sortParam: null,
                directionParam: null,
                groupParam: null,
                noCache: true,
                reader: {type: 'json', rootProperty: 'data.items', totalProperty: 'data.totalCount'}
            },
            listeners: {
                beforeload: function (store) {
                    Ext.apply(store.proxy.extraParams, bedSearch());
                },
                load: function (store, records, successful, operation) {
                    if (successful) {
                        hideLoadError();
                        return;
                    }
                    showLoadError(Hui.util.Api.buildError(operation));
                }
            }
        });

        var d_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 'dormitory_bed_grid'}],
            store: d_store,
            viewConfig: {deferEmptyText: false, emptyText: '填写条件后点"查询"加载数据', stripeRows: true, enableTextSelection: true},
            columns: [{
                text: '学校', dataIndex: 'schoolId', width: 130,
                renderer: function (v) { return mapText(schoolMap, v, '未知学校'); }
            }, {
                text: '房间', dataIndex: 'roomId', width: 200,
                renderer: function (v) { return mapText(roomMap, v, '未知房间'); }
            }, {text: '床位号', dataIndex: 'bedNo', width: 90, renderer: textOrDash}, {
                text: '占用', dataIndex: 'occupied', width: 150,
                renderer: function (v) {
                    return v ? '<span class="hui-cell-sub">在住（只算 ACTIVE）</span>'
                        : '<span class="hui-cell-sub">空闲</span>';
                }
            }, {text: '启用', dataIndex: 'enabled', width: 80, renderer: enabledText}, {
                text: '创建时间', dataIndex: 'createdAt', width: 125, renderer: timeText
            }, {text: '更新时间', dataIndex: 'updatedAt', width: 125, renderer: timeText}, {
                text: '操作', width: 100, menuDisabled: true, renderer: editDeleteActions}],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 入住记录
        var A_School = comboOf({width: 170, emptyText: '全部学校'}),
            A_Student = comboOf({width: 190, emptyText: '全部学生'}),
            A_Building = comboOf({width: 180, emptyText: '全部宿舍楼'}),
            A_Room = comboOf({width: 210, emptyText: '全部房间'}),
            A_Status = comboOf({width: 140, emptyText: '全部状态', store: {fields: ['value', 'text'], data: [
                {value: '', text: '全部状态'}, {value: 'ACTIVE', text: '在住 ACTIVE'},
                {value: 'TRANSFERRED', text: '已调宿 TRANSFERRED'}, {value: 'CHECKED_OUT', text: '已退宿 CHECKED_OUT'}]}}),
            A_Keyword = Ext.create('Ext.form.field.Text', {width: 160, emptyText: '学号或姓名'});

        A_School.on('select', function (combo, selected) {
            var schoolId = selected[0].get('value');

            reseed(A_Student, studentOptions(schoolId));
            reseed(A_Building, buildingOptions(schoolId, '全部宿舍楼'));
            reseed(A_Room, roomOptions(schoolId, '', '全部房间'));
        });

        function assignmentSearch() {
            return {schoolId: A_School.getValue() || '', studentId: A_Student.getValue() || '',
                buildingId: A_Building.getValue() || '', roomId: A_Room.getValue() || '',
                status: A_Status.getValue() || '', keyword: (A_Keyword.getValue() || '').trim()};
        }

        var a_store = Ext.create('Ext.data.JsonStore', {
            pageSize: 100,
            fields: ['id', 'schoolId', 'studentId', 'studentNo', 'studentName', 'bedId', 'buildingName', 'roomNo',
                'bedNo', 'checkInDate', 'checkOutDate', 'status', 'remark', 'checkOutRemark', 'createdAt', 'updatedAt'],
            proxy: {
                type: 'ajax',
                url: Hui.util.Api.absUrl('admin/school/student/dormitory/assignments'),
                pageParam: 'pageIndex',
                startParam: null,
                limitParam: 'pageSize',
                sortParam: null,
                directionParam: null,
                groupParam: null,
                noCache: true,
                reader: {type: 'json', rootProperty: 'data.items', totalProperty: 'data.totalCount'}
            },
            listeners: {
                beforeload: function (store) {
                    Ext.apply(store.proxy.extraParams, assignmentSearch());
                },
                load: function (store, records, successful, operation) {
                    if (successful) {
                        hideLoadError();
                        return;
                    }
                    showLoadError(Hui.util.Api.buildError(operation));
                }
            }
        });

        // 只有在住行能操作；没有删除入住记录的端点，所以历史行什么都不给
        function aActions(value, meta, record) {
            return record.get('status') === 'ACTIVE'
                ? '<a class="hui-link" data-act="transfer">调宿</a><span class="hui-col-sep">|</span>' +
                    '<a class="hui-link" data-act="checkout">退宿</a>'
                : '<span class="hui-cell-sub">已结束</span>';
        }

        function assignmentStatusText(value) {
            return assignmentStatusNames[value] ? Ext.String.htmlEncode(assignmentStatusNames[value]) +
                '<span class="hui-cell-sub"> ' + Ext.String.htmlEncode(String(value)) + '</span>' : textOrDash(value);
        }

        var a_grid = Ext.create('Ext.grid.Panel', {
            cls: 'hui-erp-grid',
            border: false,
            sortableColumns: false,
            plugins: [{ptype: 'pLayout', layoutKey: 'dormitory_assignment_grid'}],
            store: a_store,
            viewConfig: {deferEmptyText: false, emptyText: '填写条件后点"查询"加载数据', stripeRows: true, enableTextSelection: true},
            columns: [{
                text: '学校', dataIndex: 'schoolId', width: 130,
                renderer: function (v) { return mapText(schoolMap, v, '未知学校'); }
            }, {text: '学号', dataIndex: 'studentNo', width: 110, renderer: textOrDash}, {
                text: '学生', dataIndex: 'studentName', width: 90, renderer: Hui.util.GridCrud.qtipOf(textOrDash)
            }, {text: '宿舍楼', dataIndex: 'buildingName', width: 120, renderer: Hui.util.GridCrud.qtipOf(textOrDash)}, {
                text: '房间', dataIndex: 'roomNo', width: 80, renderer: textOrDash
            }, {text: '床位', dataIndex: 'bedNo', width: 80, renderer: textOrDash}, {
                text: '状态', dataIndex: 'status', width: 140, renderer: assignmentStatusText
            }, {text: '入住日期', dataIndex: 'checkInDate', width: 100, renderer: dateText}, {
                text: '退宿/调宿日期', dataIndex: 'checkOutDate', width: 110, renderer: dateText
            }, {text: '入住备注', dataIndex: 'remark', width: 150, renderer: Hui.util.GridCrud.qtipOf(textOrDash)}, {
                text: '结束备注', dataIndex: 'checkOutRemark', width: 150, renderer: Hui.util.GridCrud.qtipOf(textOrDash)
            }, {text: '操作', width: 110, menuDisabled: true, renderer: aActions}],
            bbar: {xtype: 'hui-paging'}
        });
        //#endregion

        //#region 弹窗
        function dateFieldOf(config) {
            return Ext.apply({
                xtype: 'datefield',
                format: 'Y-m-d',
                allowBlank: false,
                blankText: '必填（yyyy-MM-dd）'
            }, config);
        }

        // 三个日期都是非空 DateOnly 且没有 [Required]：不填会绑成 0001-01-01 落库，所以前端一律设成必填
        function toDateText(value) {
            return value ? Ext.Date.format(value, 'Y-m-d') : '';
        }

        function dialogOf(config) {
            var form = Ext.create({xtype: 'form', bodyPadding: 16,
                    defaults: {anchor: '100%', labelWidth: 100, msgTarget: 'under'},
                    items: config.items}),
                win = Ext.create('Ext.window.Window', {
                    title: config.title,
                    width: config.width || 480,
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
                        text: config.submitText || '保存',
                        handler: function (button) {
                            var basic = form.getForm();

                            if (!basic.isValid()) {
                                return;
                            }
                            button.setDisabled(true).setText('提交中...');
                            Hui.util.Api.request({
                                url: config.url,
                                method: 'POST',
                                data: config.buildData(basic.getValues())
                            }).then(function () {
                                Ext.toast(config.okText || '已保存');
                                win.close();
                                config.onDone();
                            }).catch(function (error) {
                                button.setDisabled(false).setText(config.submitText || '保存');
                                Ext.toast(error.title || '提交失败 (' + error.status + ')');
                            });
                        }
                    }]
                });

            if (config.onReady) {
                config.onReady(form);
            }
            win.show();
            return win;
        }

        function openBuildingDialog(record) {
            var isEdit = !!record;

            dialogOf({
                title: isEdit ? '编辑宿舍楼' : '新增宿舍楼',
                url: 'admin/school/student/dormitory/buildings/save',
                onDone: function () {
                    loadSources();
                    b_store.loadPage(b_store.currentPage || 1);
                },
                items: [{
                    name: 'schoolId', fieldLabel: '所属学校', xtype: 'combo', editable: false, queryMode: 'local',
                    displayField: 'text', valueField: 'value', allowBlank: false, blankText: '请选择学校',
                    store: {fields: ['value', 'text'], data: schoolCandidates}
                }, {
                    name: 'campusId', fieldLabel: '校区', xtype: 'combo', editable: false, queryMode: 'local',
                    displayField: 'text', valueField: 'value', allowBlank: false, blankText: '请选择校区（限本校）',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'code', fieldLabel: '编码', xtype: 'textfield', maxLength: 40, allowBlank: false,
                    emptyText: '保存时转大写，同校唯一'
                }, {name: 'name', fieldLabel: '名称', xtype: 'textfield', maxLength: 150, allowBlank: false}, {
                    name: 'genderLimit', fieldLabel: '性别限制', xtype: 'combo', editable: false, queryMode: 'local',
                    displayField: 'text', valueField: 'value', allowBlank: false, forceSelection: true,
                    store: {fields: ['value', 'text'], data: genderOptions}, value: 'MIXED'
                }, {
                    name: 'enabled', fieldLabel: '启用', xtype: 'checkbox', inputValue: true, uncheckedValue: false,
                    checked: true
                }],
                onReady: function (form) {
                    var school = form.down('[name=schoolId]'),
                        campus = form.down('[name=campusId]');

                    school.on('select', function (combo, selected) {
                        reseed(campus, campusOptions(selected[0].get('value'), ''));
                    });
                    if (isEdit) {
                        school.setValue(record.get('schoolId'));
                        reseed(campus, campusOptions(record.get('schoolId'), ''));
                        campus.setValue(record.get('campusId'));
                        form.getForm().setValues({code: record.get('code'), name: record.get('name'),
                            genderLimit: record.get('genderLimit')});
                        form.down('[name=enabled]').setValue(!!record.get('enabled'));
                    } else if (B_School.getValue()) {
                        // setValue 不触发 select，预填本签学校后校区候选得手动铺
                        school.setValue(B_School.getValue());
                        reseed(campus, campusOptions(B_School.getValue(), ''));
                    }
                },
                buildData: function (values) {
                    return {id: isEdit ? record.get('id') : null, schoolId: values.schoolId,
                        campusId: values.campusId, code: values.code, name: values.name,
                        genderLimit: values.genderLimit, enabled: values.enabled === true};
                }
            });
        }

        function openRoomDialog(record) {
            var isEdit = !!record;

            dialogOf({
                title: isEdit ? '编辑房间' : '新增房间',
                url: 'admin/school/student/dormitory/rooms/save',
                onDone: function () {
                    loadSources();
                    r_store.loadPage(r_store.currentPage || 1);
                },
                items: [{
                    name: 'schoolId', fieldLabel: '所属学校', xtype: 'combo', editable: false, queryMode: 'local',
                    displayField: 'text', valueField: 'value', allowBlank: false, blankText: '请选择学校',
                    store: {fields: ['value', 'text'], data: schoolCandidates}
                }, {
                    name: 'buildingId', fieldLabel: '宿舍楼', xtype: 'combo', editable: false, queryMode: 'local',
                    displayField: 'text', valueField: 'value', allowBlank: false, blankText: '请选择宿舍楼（限本校）',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'roomNo', fieldLabel: '房间号', xtype: 'textfield', maxLength: 40, allowBlank: false,
                    emptyText: '同宿舍楼下唯一，只去空格不转大写'
                }, {name: 'name', fieldLabel: '房间名称', xtype: 'textfield', maxLength: 150, allowBlank: false}, {
                    name: 'floor', fieldLabel: '楼层', xtype: 'numberfield', minValue: -5, maxValue: 200,
                    allowDecimals: false, allowBlank: false, blankText: '必填（-5 ~ 200 整数）', value: 1
                }, {
                    name: 'genderLimit', fieldLabel: '性别限制', xtype: 'combo', editable: false, queryMode: 'local',
                    displayField: 'text', valueField: 'value', allowBlank: false, forceSelection: true,
                    store: {fields: ['value', 'text'], data: genderOptions}, value: 'MIXED'
                }, {
                    name: 'enabled', fieldLabel: '启用', xtype: 'checkbox', inputValue: true, uncheckedValue: false,
                    checked: true
                }, {
                    xtype: 'displayfield', hideLabel: true,
                    value: '房间限制与楼栋限制要同时满足：楼栋是男生楼时，房间设成"不限"仍然只收男生。'
                }],
                onReady: function (form) {
                    var school = form.down('[name=schoolId]'),
                        building = form.down('[name=buildingId]');

                    school.on('select', function (combo, selected) {
                        reseed(building, buildingOptions(selected[0].get('value'), ''));
                    });
                    if (isEdit) {
                        school.setValue(record.get('schoolId'));
                        reseed(building, buildingOptions(record.get('schoolId'), ''));
                        building.setValue(record.get('buildingId'));
                        form.getForm().setValues({roomNo: record.get('roomNo'), name: record.get('name'),
                            floor: record.get('floor'), genderLimit: record.get('genderLimit')});
                        form.down('[name=enabled]').setValue(!!record.get('enabled'));
                    } else if (R_School.getValue()) {
                        school.setValue(R_School.getValue());
                        reseed(building, buildingOptions(R_School.getValue(), ''));
                    }
                },
                buildData: function (values) {
                    return {id: isEdit ? record.get('id') : null, schoolId: values.schoolId,
                        buildingId: values.buildingId, roomNo: values.roomNo, name: values.name,
                        floor: values.floor, genderLimit: values.genderLimit, enabled: values.enabled === true};
                }
            });
        }

        function openBedDialog(record) {
            var isEdit = !!record;

            dialogOf({
                title: isEdit ? '编辑床位' : '新增床位',
                width: 460,
                url: 'admin/school/student/dormitory/beds/save',
                onDone: function () {
                    d_store.loadPage(d_store.currentPage || 1);
                },
                items: [{
                    name: 'schoolId', fieldLabel: '所属学校', xtype: 'combo', editable: false, queryMode: 'local',
                    displayField: 'text', valueField: 'value', allowBlank: false, blankText: '请选择学校',
                    store: {fields: ['value', 'text'], data: schoolCandidates}
                }, {
                    name: 'roomId', fieldLabel: '房间', xtype: 'combo', editable: false, queryMode: 'local',
                    displayField: 'text', valueField: 'value', allowBlank: false, blankText: '请选择房间（限本校）',
                    store: {fields: ['value', 'text'], data: []}
                }, {
                    name: 'bedNo', fieldLabel: '床位号', xtype: 'textfield', maxLength: 30, allowBlank: false,
                    emptyText: '同房间下唯一'
                }, {
                    name: 'enabled', fieldLabel: '启用', xtype: 'checkbox', inputValue: true, uncheckedValue: false,
                    checked: true
                }, {
                    xtype: 'displayfield', hideLabel: true,
                    value: '床位没有名称与性别限制，限制都取自所在房间与楼栋。' +
                        '只要有入住记录（含已调宿、已退宿的历史行）这行就删不掉，只能停用。'
                }],
                onReady: function (form) {
                    var school = form.down('[name=schoolId]'),
                        room = form.down('[name=roomId]');

                    school.on('select', function (combo, selected) {
                        reseed(room, roomOptions(selected[0].get('value'), '', ''));
                    });
                    if (isEdit) {
                        var schoolId = record.get('schoolId');

                        school.setValue(schoolId);
                        reseed(room, roomOptions(schoolId, '', ''));
                        room.setValue(record.get('roomId'));
                        form.getForm().setValues({bedNo: record.get('bedNo')});
                        form.down('[name=enabled]').setValue(!!record.get('enabled'));
                    } else if (D_School.getValue()) {
                        school.setValue(D_School.getValue());
                        reseed(room, roomOptions(D_School.getValue(), '', ''));
                    }
                },
                buildData: function (values) {
                    return {id: isEdit ? record.get('id') : null, schoolId: values.schoolId,
                        roomId: values.roomId, bedNo: values.bedNo, enabled: values.enabled === true};
                }
            });
        }

        // 入住候选只列服务端判定的空闲床位（availableOnly），并按行/窗的学校收窄
        function fillBedCandidates(combo, schoolId) {
            loadBedCandidates(schoolId, function (beds) {
                reseed(combo, bedOptionsOf(beds, ''));
            });
        }

        function openAssignDialog() {
            dialogOf({
                title: '新增入住',
                url: 'admin/school/student/dormitory/assignments/assign',
                okText: '已分配床位',
                submitText: '分配',
                onDone: function () {
                    d_store.loadPage(d_store.currentPage || 1);
                    a_store.loadPage(1);
                },
                items: [{
                    name: 'schoolId', fieldLabel: '所属学校', xtype: 'combo', editable: false, queryMode: 'local',
                    displayField: 'text', valueField: 'value', allowBlank: false, blankText: '请选择学校',
                    store: {fields: ['value', 'text'], data: schoolCandidates}
                }, {
                    name: 'studentId', fieldLabel: '学生', xtype: 'combo', editable: false, queryMode: 'local',
                    displayField: 'text', valueField: 'value', allowBlank: false,
                    blankText: '请选择学生（限本校且未停用）',
                    store: {fields: ['value', 'text'], data: studentOptions('')}
                }, {
                    name: 'bedId', fieldLabel: '床位', xtype: 'combo', editable: false, queryMode: 'local',
                    displayField: 'text', valueField: 'value', allowBlank: false,
                    blankText: '请选择空闲床位（楼栋/房间/床位都须启用）',
                    store: {fields: ['value', 'text'], data: []}
                }, dateFieldOf({name: 'checkInDate', fieldLabel: '入住日期'}), {
                    name: 'remark', fieldLabel: '备注', xtype: 'textarea', maxLength: 500, height: 60,
                    emptyText: '可空，保存时去空格；空串会存成 null'
                }, {
                    xtype: 'displayfield', hideLabel: true,
                    value: '服务端会判：学生必须启用且属于该学校、该学生当前没有在住记录、' +
                        '床位与所在房间、楼栋都在启用状态，且学生性别符合房间与楼栋限制。'
                }],
                onReady: function (form) {
                    var school = form.down('[name=schoolId]'),
                        student = form.down('[name=studentId]'),
                        bed = form.down('[name=bedId]');

                    school.on('select', function (combo, selected) {
                        var schoolId = selected[0].get('value');

                        reseed(student, studentOptions(schoolId));
                        fillBedCandidates(bed, schoolId);
                    });
                    if (A_School.getValue()) {
                        school.setValue(A_School.getValue());
                        reseed(student, studentOptions(A_School.getValue()));
                        fillBedCandidates(bed, A_School.getValue());
                    }
                },
                buildData: function (values) {
                    return {schoolId: values.schoolId, studentId: values.studentId, bedId: values.bedId,
                        checkInDate: toDateText(values.checkInDate), remark: values.remark || null};
                }
            });
        }

        function openTransferDialog(record) {
            var brief = record.get('buildingName') + ' ' + record.get('roomNo') + ' 房 ' + record.get('bedNo') + ' 床';

            dialogOf({
                title: '调宿',
                url: 'admin/school/student/dormitory/assignments/transfer',
                okText: '已调宿，原记录转历史',
                submitText: '提交调宿',
                onDone: function () {
                    d_store.loadPage(d_store.currentPage || 1);
                    a_store.loadPage(a_store.currentPage || 1);
                },
                items: [{
                    xtype: 'displayfield', fieldLabel: '当前入住',
                    value: Ext.String.htmlEncode(record.get('studentName') + '（' + record.get('studentNo') + '） · ' +
                        brief + ' · 入住 ' + String(record.get('checkInDate')).slice(0, 10))
                }, {
                    name: 'newBedId', fieldLabel: '新床位', xtype: 'combo', editable: false, queryMode: 'local',
                    displayField: 'text', valueField: 'value', allowBlank: false,
                    blankText: '请选择新的空闲床位',
                    store: {fields: ['value', 'text'], data: []}
                }, dateFieldOf({name: 'transferDate', fieldLabel: '调宿日期'}), {
                    name: 'remark', fieldLabel: '备注', xtype: 'textarea', maxLength: 500, height: 60,
                    emptyText: '同一句备注会同时写进老记录的结束备注与新记录的入住备注'
                }, {
                    xtype: 'displayfield', hideLabel: true,
                    value: '调宿不是改行：原记录改成"已调宿"并写结束日期，另起一条"在住"记录，' +
                        '所以入住列表会同时留下两行。学生这一段只要求"存在"，不再判是否停用。'
                }],
                onReady: function (form) {
                    fillBedCandidates(form.down('[name=newBedId]'), record.get('schoolId'));
                },
                buildData: function (values) {
                    return {assignmentId: record.get('id'), newBedId: values.newBedId,
                        transferDate: toDateText(values.transferDate), remark: values.remark || null};
                }
            });
        }

        function openCheckoutDialog(record) {
            dialogOf({
                title: '退宿',
                width: 460,
                url: 'admin/school/student/dormitory/assignments/checkout',
                okText: '已退宿',
                submitText: '确认退宿',
                onDone: function () {
                    d_store.loadPage(d_store.currentPage || 1);
                    a_store.loadPage(a_store.currentPage || 1);
                },
                items: [{
                    xtype: 'displayfield', fieldLabel: '当前入住',
                    value: Ext.String.htmlEncode(record.get('studentName') + '（' + record.get('studentNo') + '） · ' +
                        record.get('buildingName') + ' ' + record.get('roomNo') + ' 房 ' + record.get('bedNo') + ' 床')
                }, dateFieldOf({name: 'checkOutDate', fieldLabel: '退宿日期'}), {
                    name: 'remark', fieldLabel: '退宿备注', xtype: 'textarea', maxLength: 500, height: 60,
                    emptyText: '写入结束备注'
                }, {
                    xtype: 'displayfield', hideLabel: true,
                    value: '退宿后这条记录转"已退宿"并成为历史，床位空出来，但记录不能删除也不能撤销。'
                }],
                buildData: function (values) {
                    return {assignmentId: record.get('id'), checkOutDate: toDateText(values.checkOutDate),
                        remark: values.remark || null};
                }
            });
        }

        function confirmDelete(title, message, url, reloads) {
            Ext.Msg.confirm(title, message, function (choice) {
                if (choice !== 'yes') {
                    return;
                }
                Hui.util.Api.request({url: url, method: 'DELETE'}).then(function () {
                    Ext.toast('已删除');
                    loadSources();
                    Ext.each(reloads, function (target) {
                        target.loadPage(target.currentPage || 1);
                    });
                }).catch(function (error) {
                    Ext.toast(error.title || '删除失败 (' + error.status + ')');
                });
            });
        }
        //#endregion

        //#region 行内操作分发
        function bindRowActions(grid, handlers) {
            grid.on('cellclick', function (view, cell, colIdx, record, row, rowIndex, event) {
                var target = event.getTarget('[data-act]', 10),
                    act = target && target.getAttribute('data-act'),
                    handler = act && handlers[act];

                if (handler) {
                    handler(record);
                }
            });
        }

        // 三条 delete 都先拦下级引用，能删成功就说明下级本来没有行，所以只刷本签
        bindRowActions(b_grid, {
            edit: openBuildingDialog,
            'delete': function (record) {
                confirmDelete('删除宿舍楼',
                    '服务端只在楼下还有房间时拦，不判断记录是否存在。确认删除？',
                    'admin/school/student/dormitory/buildings/' + record.get('id'), [b_store]);
            }
        });
        bindRowActions(r_grid, {
            edit: openRoomDialog,
            'delete': function (record) {
                confirmDelete('删除房间',
                    '服务端只在房间里还有床位时拦，不判断记录是否存在。确认删除？',
                    'admin/school/student/dormitory/rooms/' + record.get('id'), [r_store]);
            }
        });
        bindRowActions(d_grid, {
            edit: openBedDialog,
            'delete': function (record) {
                confirmDelete('删除床位',
                    '只要这张床位有过入住记录（含已调宿、已退宿）服务端就会拦，只能改为停用。确认删除？',
                    'admin/school/student/dormitory/beds/' + record.get('id'), [d_store]);
            }
        });
        bindRowActions(a_grid, {
            transfer: openTransferDialog,
            checkout: openCheckoutDialog
        });
        //#endregion

        //#region 候选装载
        function loadSources() {
            return Promise.all([
                Hui.util.Api.request({url: 'admin/school/org/schools?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/org/campuses?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/student/dormitory/buildings?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/student/dormitory/rooms?pageSize=500&pageIndex=1'}),
                Hui.util.Api.request({url: 'admin/school/people/students?pageSize=500&pageIndex=1'})
            ]).then(function (results) {
                schoolMap = {};
                schoolCandidates = [];
                Ext.each((results[0] && results[0].items) || [], function (item) {
                    var text = item.name + '（' + item.code + '）';

                    schoolMap[item.id] = text;
                    schoolCandidates.push({value: item.id, text: text});
                });

                campusRows = (results[1] && results[1].items) || [];
                campusMap = {};
                Ext.each(campusRows, function (item) {
                    campusMap[item.id] = item.name + '（' + item.code + '）';
                });

                buildingRows = (results[2] && results[2].items) || [];
                buildingMap = {};
                Ext.each(buildingRows, function (item) {
                    buildingMap[item.id] = item.name + '（' + item.code + '）';
                });

                roomRows = (results[3] && results[3].items) || [];
                roomMap = {};
                Ext.each(roomRows, function (item) {
                    roomMap[item.id] = (buildingMap[item.buildingId] || '未知楼') + ' · ' + item.roomNo +
                        '（' + item.name + '）';
                });

                studentRows = (results[4] && results[4].items) || [];

                Ext.each([b_grid, r_grid, d_grid, a_grid], function (grid) {
                    grid.getView().refresh();
                });
                reseed(B_School, schoolOptions('全部学校'));
                reseed(R_School, schoolOptions('全部学校'));
                reseed(D_School, schoolOptions('全部学校'));
                reseed(A_School, schoolOptions('全部学校'));
                // 二级候选先按"全部"铺满，用户不选学校也能直接按校区/楼/房/学生筛
                reseed(B_Campus, campusOptions('', '全部校区'));
                reseed(R_Building, buildingOptions('', '全部宿舍楼'));
                reseed(D_Room, roomOptions('', '', '全部房间'));
                reseed(A_Student, studentOptions(''));
                reseed(A_Building, buildingOptions('', '全部宿舍楼'));
                reseed(A_Room, roomOptions('', '', '全部房间'));
            }, function () {
                // 候选拉不到只影响回显与下拉，列表照常浏览
            });
        }
        //#endregion

        // 每签一条查询条（条件 + 查询 + 重置）加一张卡片（顶部挂新增按钮），与兄弟页面同构
        function tabOf(config) {
            var store = config.store;

            function Search() {
                store.loadPage(1);
            }

            function Reset() {
                Ext.each(config.controls, function (field) {
                    field.setValue('');
                });
                Search();
            }

            return {
                xtype: 'panel',
                title: config.title,
                layout: {type: 'vbox', align: 'stretch'},
                border: false,
                padding: 0,
                items: [{
                    xtype: 'toolbar',
                    cls: 'hui-query-bar',
                    margin: 0,
                    padding: '4 6',
                    items: config.controls.concat([{
                        text: '查询',
                        iconCls: 'x-fa fa-search',
                        ui: 'default-toolbar',
                        handler: Search
                    }, {
                        text: '重置',
                        iconCls: 'x-fa fa-undo',
                        ui: 'default-toolbar',
                        handler: Reset
                    }])
                }, {
                    xtype: 'panel',
                    cls: 'hui-grid-card',
                    border: false,
                    flex: 1,
                    layout: 'fit',
                    items: [config.grid],
                    dockedItems: [{
                        xtype: 'toolbar',
                        dock: 'top',
                        ui: 'transparent',
                        cls: 'hui-action-toolbar',
                        items: [{
                            text: config.addText,
                            iconCls: 'x-fa fa-plus',
                            ui: 'default-toolbar',
                            handler: config.onAdd
                        }]
                    }]
                }]
            };
        }

        var tabStores = [b_store, r_store, d_store, a_store],
            tabs = Ext.create('Ext.tab.Panel', {
                border: false,
                flex: 1,
                activeTab: 0,
                items: [
                    tabOf({title: '宿舍楼', store: b_store, grid: b_grid,
                        controls: [B_School, B_Campus, B_Enabled, B_Keyword],
                        addText: '新增宿舍楼', onAdd: function () {
                            openBuildingDialog(null);
                        }}),
                    tabOf({title: '房间', store: r_store, grid: r_grid,
                        controls: [R_School, R_Building, R_Enabled, R_Keyword],
                        addText: '新增房间', onAdd: function () {
                            openRoomDialog(null);
                        }}),
                    tabOf({title: '床位', store: d_store, grid: d_grid,
                        controls: [D_School, D_Room, D_Enabled, D_Available, D_Keyword],
                        addText: '新增床位', onAdd: function () {
                            openBedDialog(null);
                        }}),
                    tabOf({title: '入住记录', store: a_store, grid: a_grid,
                        controls: [A_School, A_Student, A_Building, A_Room, A_Status, A_Keyword],
                        addText: '新增入住', onAdd: function () {
                            openAssignDialog();
                        }})
                ]
            });

        // 重试只重刷当前激活那张表，不然在入住签点重试却去查了宿舍楼
        function activeStore() {
            var index = tabs.items.indexOf(tabs.getActiveTab());

            return tabStores[index] || b_store;
        }

        me.items = [loadErrorCmp, tabs];

        me.callParent(arguments);
        me.on('afterrender', loadSources, me, {single: true});
    }
});
