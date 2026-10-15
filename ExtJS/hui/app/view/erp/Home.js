/**
 * ERP 首页工作台。
 *
 * 公共四块（公告/待办/常用功能/最近打开）由 Hui.view.home.Workbench 承担，
 * 本页只负责业务概览：一份快照 + 由它直接映射出的指标与图表。
 *
 * 契约源 ErpDashboardService / ErpDashboardDtos：快照没有时间序列字段，所以这里不画趋势线；
 * 「询价—报价—下单」三段的基数彼此独立（一张询价可对应多份报价，订单也可能不走询价），
 * 因此只并排显示各段数量，不做转化率推断。
 */
Ext.define('Hui.view.erp.Home', {
    extend: 'Hui.view.home.Workbench',
    alias: 'widget.erp-home',

    requires: [
        'Ext.chart.CartesianChart',
        'Ext.chart.PolarChart',
        'Ext.chart.axis.Category',
        'Ext.chart.axis.Numeric',
        'Ext.chart.series.Bar',
        'Ext.chart.series.Pie',
        'Ext.chart.series.Gauge',
        // 生产构建不做动态加载：interactions 不在 requires 里就是 "c is not a constructor"
        'Ext.chart.interactions.ItemHighlight'
    ],

    domainName: 'ERP 工作台',

    /** 一屏一份快照：executive 管理驾驶舱 / supply-chain 供应链执行 */
    kind: 'executive',

    statusNames: {
        DRAFT: '草稿',
        SUBMITTED: '已提交',
        APPROVED: '已批准',
        RECEIVING: '收货中',
        DELIVERING: '发货中',
        COMPLETED: '已完成',
        CLOSED: '已关闭',
        CANCELLED: '已取消',
        PARTIAL: '部分完成',
        REJECTED: '已驳回',
        SIGNED: '已签署'
    },

    eventNames: {
        'purchase-order': '采购订单',
        'sales-order': '销售订单',
        receipt: '收货',
        payment: '付款',
        contract: '合同',
        project: '项目',
        rfq: '询价',
        quotation: '报价'
    },

    // ============================== 页头与取数 ==============================

    buildHeaderExtra: function () {
        var me = this;

        return [{
            xtype: 'combobox',
            reference: 'kindCombo',
            width: 128,
            margin: '0 0 0 12',
            editable: false,
            queryMode: 'local',
            displayField: 'text',
            valueField: 'value',
            store: Ext.create('Ext.data.Store', {
                fields: ['text', 'value'],
                data: [
                    { text: '管理驾驶舱', value: 'executive' },
                    { text: '供应链执行', value: 'supply-chain' }
                ]
            }),
            value: me.kind,
            listeners: {
                change: function (field, value) {
                    if (!value || value === me.kind) {
                        return;
                    }
                    me.kind = value;
                    me.loadOverviewSafe();
                }
            }
        }];
    },

    loadOverview: function () {
        var me = this;

        return Hui.util.Api.request({ url: Hui.util.Api.v2Url('erp/dashboard/' + me.kind) })
            .then(function (snapshot) {
                me.applyMeta(snapshot.meta);
                me.setRisks(snapshot.risks, me.riskCountText(snapshot));
                me.setOverview(me.kind === 'executive' ? me.executiveSections(snapshot) : me.supplyChainSections(snapshot));
            });
    },

    applyMeta: function (meta) {
        var me = this;

        if (!meta) {
            return;
        }
        me.setAsOf(me.dateTimeText(meta.dataAsOf) + '　' + meta.timezone +
            (meta.isDemo ? '　示例数据' : ''));
        if (meta.refreshAfterSec) {
            me.autoRefreshMs = meta.refreshAfterSec * 1000;
            me.startAutoRefresh();
        }
    },

    riskCountText: function (snapshot) {
        var risks = snapshot.risks || [];
        var danger = risks.filter(function (risk) {
            return risk.level === 'danger';
        }).length;

        return risks.length ? risks.length + ' 项' + (danger ? ' · ' + danger + ' 项紧急' : '') : '';
    },

    // ============================== 管理驾驶舱 ==============================

    executiveSections: function (snapshot) {
        var me = this,
            procurement = snapshot.procurement,
            sales = snapshot.sales,
            inventory = snapshot.inventory,
            finance = snapshot.finance,
            contracts = snapshot.contracts,
            projects = snapshot.projects;

        return [
            me.metricSection('经营指标', me.periodText(snapshot.meta), [
                {
                    label: '采购下单', value: me.intText(procurement.orderCount),
                    sub: '在途 ' + procurement.openOrderCount + ' 单',
                    tip: '下单金额 ' + me.moneyText(procurement.orderedAmounts) +
                        '　已收货金额 ' + me.moneyText(procurement.receivedAmounts),
                    ref: 'erp.purchase.order'
                },
                {
                    label: '销售订单', value: me.intText(sales.orderCount),
                    sub: '在途 ' + sales.openOrderCount + ' 单',
                    tip: '销售单状态分布见下方饼图',
                    ref: 'erp.sales.order'
                },
                {
                    label: '低库存物料', value: me.intText(inventory.lowStockMaterialCount),
                    sub: '物料共 ' + inventory.materialCount + ' 项',
                    tip: '低于安全库存的物料数量',
                    ref: 'erp.stock.inventory'
                },
                {
                    label: '逾期项目', value: me.intText(projects.overdueCount),
                    sub: '进行中 ' + projects.activeCount + ' / 共 ' + projects.projectCount,
                    tip: '计划完成日期已过仍未结项的项目',
                    ref: 'erp.master.project'
                },
                {
                    label: '已签合同', value: me.intText(contracts.signedCount),
                    sub: '合同共 ' + contracts.contractCount + ' 份',
                    tip: '签署金额 ' + me.moneyText(contracts.signedAmounts)
                }
            ]),
            me.metricSection('资金与往来', finance.canView ? '' : '部分口径未开放', [
                {
                    label: '未付应付', value: finance.canView ? me.moneyMain(finance.outstandingPayables) : '—',
                    sub: finance.canView ? me.moneyRest(finance.outstandingPayables) : finance.unavailableReason,
                    tip: '未付应付合计 ' + me.moneyText(finance.outstandingPayables)
                },
                {
                    label: '已付款', value: finance.canView ? me.moneyMain(finance.paidAmounts) : '—',
                    sub: finance.canView ? me.moneyRest(finance.paidAmounts) : finance.unavailableReason,
                    tip: '已付款合计 ' + me.moneyText(finance.paidAmounts)
                },
                me.availabilityTile('应收款', snapshot.receivable),
                me.availabilityTile('预算', snapshot.budget)
            ]),
            {
                xtype: 'hui-home-section',
                title: '订单状态分布',
                countText: '按状态单量',
                height: 250,
                // 板块体默认 auto 布局：子件没有确定高度时图表画布直接是 0px，看着像"这块没图"。
                // fit 把板块剩余高度全部交给图表。
                layout: 'fit',
                items: [{
                    xtype: 'container',
                    layout: { type: 'hbox', align: 'stretch' },
                    items: [
                        me.statusPie('采购单', procurement.statuses),
                        me.statusPie('销售单', sales.statuses)
                    ]
                }]
            },
            me.entrySection('最近业务动作', (snapshot.recentEvents || []).length + ' 条',
                (snapshot.recentEvents || []).map(function (event) {
                    return {
                        color: '#157fcc',
                        primary: event.title,
                        secondary: event.description,
                        meta: me.eventNames[event.type] ? me.eventNames[event.type] + ' · ' + me.agoText(event.occurredAt) : me.agoText(event.occurredAt)
                    };
                }), '没有业务动作记录')
        ];
    },

    // ============================== 供应链执行 ==============================

    supplyChainSections: function (snapshot) {
        var me = this,
            rfq = snapshot.rfq,
            quotations = snapshot.quotations,
            orders = snapshot.purchaseOrders,
            receipts = snapshot.receipts,
            finance = snapshot.finance;

        return [
            me.metricSection('执行进度', me.periodText(snapshot.meta), [
                {
                    label: '询价', value: me.intText(rfq.totalCount),
                    sub: '已发布 ' + rfq.publishedCount + ' · 已过截止 ' + rfq.deadlinePassedCount,
                    tip: '询价单总数与其中已发布、已过报价截止的数量',
                    ref: 'erp.purchase.inquiry'
                },
                {
                    label: '供应商报价', value: me.intText(quotations.totalCount),
                    sub: '已提交 ' + quotations.submittedCount,
                    tip: '报价单总数与其中已提交的数量',
                    ref: 'erp.purchase.quotation'
                },
                {
                    label: '采购订单', value: me.intText(orders.totalCount),
                    sub: '待处理 ' + orders.pendingCount + ' · 超期 ' + orders.overdueCount,
                    tip: '下单金额 ' + me.moneyText(orders.orderedAmounts),
                    ref: 'erp.purchase.order'
                },
                {
                    label: '订单行完成', value: me.rateText(orders.fulfillmentRate),
                    sub: orders.completedLineCount + ' / ' + orders.totalLineCount + ' 行',
                    tip: '已完成的订单行占全部订单行的比例'
                },
                {
                    label: '采购收货', value: me.intText(receipts.receiptCount),
                    sub: receipts.lineCount + ' 行 · 拒收 ' + receipts.rejectedLineCount + ' 行',
                    tip: '收货单数量、行数与被拒收的行数',
                    ref: 'erp.stock.goods-receipt'
                },
                {
                    label: '良品收货率', value: me.rateText(receipts.cleanReceiptRate),
                    sub: '未被拒收的收货行占比',
                    tip: '（收货行 − 拒收行）／收货行'
                }
            ]),
            {
                xtype: 'hui-home-section',
                title: '询价—报价—下单',
                countText: '各段数量，基数不同不做转化',
                height: 230,
                layout: 'fit',
                items: [me.stageBar([
                    { stage: '询价', value: rfq.totalCount },
                    { stage: '已发布询价', value: rfq.publishedCount },
                    { stage: '已过截止', value: rfq.deadlinePassedCount },
                    { stage: '报价单', value: quotations.totalCount },
                    { stage: '已提交报价', value: quotations.submittedCount },
                    { stage: '采购订单', value: orders.totalCount },
                    { stage: '超期订单', value: orders.overdueCount }
                ])]
            },
            {
                xtype: 'hui-home-section',
                title: '履约与收货质量',
                countText: 'Core 以 0~1 小数返回',
                height: 200,
                layout: 'fit',
                items: [{
                    xtype: 'container',
                    layout: { type: 'hbox', align: 'stretch' },
                    items: [
                        me.rateGauge('订单行履约率', orders.fulfillmentRate,
                            orders.completedLineCount + ' / ' + orders.totalLineCount + ' 行'),
                        me.rateGauge('良品收货率', receipts.cleanReceiptRate,
                            (receipts.lineCount - receipts.rejectedLineCount) + ' / ' + receipts.lineCount + ' 行')
                    ]
                }]
            },
            {
                xtype: 'hui-home-section',
                title: '供应商下单排行',
                countText: '按下单单数取前 ' + (snapshot.supplierRanking || []).length + ' 名',
                height: 230,
                layout: 'fit',
                secActions: [{
                    text: '供应商',
                    handler: function () {
                        me.openMenuByCode('erp.master.supplier');
                    }
                }],
                items: [me.supplierBar(snapshot.supplierRanking || [])]
            },
            me.metricSection('供应商协同', 'Core 尚未开放', [
                me.availabilityTile('供应商响应', snapshot.supplierResponses),
                me.availabilityTile('到货通知 ASN', snapshot.asn),
                {
                    label: '应付与付款', value: finance.canView ? me.moneyMain(finance.outstandingPayables) : '—',
                    sub: finance.canView ? '未付应付 · ' + me.moneyText(finance.paidAmounts) + ' 已付' : finance.unavailableReason,
                    tip: '未付应付 ' + me.moneyText(finance.outstandingPayables)
                }
            ])
        ];
    },

    // ============================== 板块与图表构造 ==============================

    metricSection: function (title, countText, tiles) {
        var me = this;

        return {
            xtype: 'hui-home-section',
            title: title,
            countText: countText,
            maxHeight: 150,
            items: [{
                xtype: 'hui-home-metrics',
                tiles: tiles,
                listeners: {
                    tileclick: function (cmp, tile) {
                        if (tile && tile.ref) {
                            me.openMenuByCode(tile.ref);
                        }
                    }
                }
            }]
        };
    },

    entrySection: function (title, countText, entries, emptyText) {
        return {
            xtype: 'hui-home-section',
            title: title,
            countText: countText,
            maxHeight: 200,
            items: [{
                xtype: 'hui-home-entries',
                entries: entries,
                emptyText: '<div class="hui-home-entries-empty">' + emptyText + '</div>'
            }]
        };
    },

    /**
     * 饼图只用图例不给引出标签：label 的 display 子类（rotate/callout 等）在生产构建里
     * 不会被自动打包，缺一个就是整页 "c is not a constructor"。
     */
    statusPie: function (caption, statuses) {
        var rows = (statuses || []).map(function (item) {
            return { name: this.statusText(item.status), value: item.count };
        }, this);

        if (!rows.length) {
            return {
                xtype: 'component',
                flex: 1,
                cls: 'hui-home-state',
                margin: 10,
                html: Ext.String.htmlEncode(caption + '：暂无单据')
            };
        }

        return {
            xtype: 'polar',
            flex: 1,
            margin: 6,
            store: { fields: ['name', 'value'], data: rows },
            interactions: ['itemhighlight'],
            legend: { position: 'right', itemMargin: 6 },
            series: [{
                type: 'pie',
                angleField: 'value',
                donut: 40,
                showInLegend: true
            }]
        };
    },

    stageBar: function (rows) {
        return {
            xtype: 'cartesian',
            inset: 14,
            store: { fields: ['stage', 'value'], data: rows },
            axes: [
                { type: 'numeric', position: 'left', grid: true, label: { fontSize: 10 } },
                { type: 'category', position: 'bottom', label: { fontSize: 10 } }
            ],
            interactions: ['itemhighlight'],
            series: [{
                type: 'bar',
                xField: 'stage',
                yField: 'value',
                label: { field: 'value', display: 'insideEnd', fontSize: 10 }
            }]
        };
    },

    supplierBar: function (ranking) {
        if (!ranking.length) {
            return {
                xtype: 'component',
                cls: 'hui-home-state',
                margin: 10,
                html: '当前没有采购订单，暂无供应商排行'
            };
        }

        return {
            xtype: 'cartesian',
            inset: { top: 10, left: 130, right: 20, bottom: 26 },
            flipXY: true,
            store: {
                fields: ['name', 'orderCount', 'overdueCount'],
                data: ranking.map(function (item) {
                    return {
                        name: item.supplierName,
                        orderCount: item.orderCount,
                        overdueCount: item.overdueOrderCount
                    };
                })
            },
            axes: [
                { type: 'category', position: 'left', label: { fontSize: 10 } },
                { type: 'numeric', position: 'bottom', grid: true, label: { fontSize: 10 } }
            ],
            interactions: ['itemhighlight'],
            series: [
                {
                    type: 'bar',
                    xField: 'name',
                    yField: ['orderCount', 'overdueCount'],
                    title: ['下单单数', '超期单数'],
                    stacked: false,
                    showInLegend: true
                }
            ]
        };
    },

    rateGauge: function (caption, rate, sub) {
        var me = this;

        return {
            xtype: 'container',
            flex: 1,
            margin: 4,
            layout: { type: 'vbox', align: 'center' },
            items: [
                {
                    xtype: 'polar',
                    height: 130,
                    width: 220,
                    store: { fields: ['rate'], data: [{ rate: Number(rate) || 0 }] },
                    series: [{
                        type: 'gauge',
                        angleField: 'rate',
                        center: [0.5, 0.78],
                        radius: 90,
                        donut: 62,
                        layers: [
                            { stress: [0, 1], width: 22, style: { stroke: '#eef1f4' }, smooth: 6 },
                            { stress: [0, Number(rate) || 0], width: 22, style: { stroke: '#157fcc' }, smooth: 6 }
                        ]
                    }]
                },
                {
                    xtype: 'component',
                    cls: 'hui-home-gauge-caption',
                    html: '<b>' + Ext.String.htmlEncode(caption) + '</b>　' +
                        Ext.String.htmlEncode(me.rateText(rate)) + '<br>' +
                        Ext.String.htmlEncode(sub)
                }
            ]
        };
    },

    // ============================== 文本与数值口径 ==============================

    periodText: function (meta) {
        return meta && meta.period === 'current' ? '当前期间' : (meta ? meta.period : '');
    },

    statusText: function (status) {
        return this.statusNames[status] || status;
    },

    intText: function (value) {
        return value === null || value === undefined ? '—' : Ext.util.Format.number(value, '0,000');
    },

    rateText: function (value) {
        var num = Number(value);

        return isNaN(num) ? '—' : (num * 100).toFixed(2) + '%';
    },

    moneyText: function (amounts) {
        var me = this;

        return (amounts || []).map(function (item) {
            return me.moneyOne(item);
        }).join('　') || '—';
    },

    moneyMain: function (amounts) {
        var first = (amounts || [])[0];

        return first ? this.moneyOne(first) : '—';
    },

    moneyRest: function (amounts) {
        var rest = (amounts || []).slice(1);

        return rest.length ? '另有 ' + rest.map(this.moneyOne, this).join('　') : '单一币种';
    },

    moneyOne: function (item) {
        return item.currencyCode + ' ' + Ext.util.Format.number(item.amount, '0,000.00');
    },

    availabilityTile: function (label, availability) {
        var ok = availability && availability.available;

        return {
            label: label,
            value: ok ? '已接入' : '未接入',
            sub: ok ? '' : ((availability && availability.reason) || 'Core 未返回原因'),
            tip: (availability && availability.reason) || ''
        };
    }
});
