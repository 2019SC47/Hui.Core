import type { RouteRecordRaw } from 'vue-router'

export const constantRoutes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/login/index.vue'),
    meta: {
      title: '登录',
      hidden: true,
      requiresAuth: false
    }
  },
  {
    path: '/',
    name: 'Layout',
    component: () => import('@/layout/index.vue'),
    children: [
      {
        path: 'profile',
        name: 'Profile',
        component: () => import('@/views/profile/index.vue'),
        meta: {
          title: '个人中心',
          icon: 'User',
          hidden: true,
          keepAlive: false,
          requiresAuth: true
        }
      },
      {
        path: 'workflow/start/:applicationId?',
        name: 'WorkflowStart',
        component: () => import('@/views/workflow/start/index.vue'),
        meta: {
          title: '发起流程',
          hidden: true,
          keepAlive: false,
          requiresAuth: true
        }
      },
      {
        path: 'workflow/instance/:id',
        name: 'WorkflowInstanceDetail',
        component: () => import('@/views/workflow/detail/index.vue'),
        meta: {
          title: '流程详情',
          hidden: true,
          keepAlive: false,
          requiresAuth: true
        }
      },
      {
        // 询价详情独立路由：由列表「详情」进入，不进侧边栏（侧边栏读后端菜单）
        path: 'erp/purchase/inquiry/:id',
        name: 'ErpInquiryDetail',
        component: () => import('@/views/erp/purchase/InquiryDetail.vue'),
        meta: {
          title: '询价详情',
          keepAlive: false,
          requiresAuth: true
        }
      },
      {
        // 采购订单详情独立路由：与列表同源，不进侧边栏
        path: 'erp/purchase/order/:id',
        name: 'ErpPurchaseOrderDetail',
        component: () => import('@/views/erp/purchase/OrderDetail.vue'),
        meta: {
          title: '采购订单详情',
          keepAlive: false,
          requiresAuth: true
        }
      },
      {
        // 收货单详情独立路由：与列表同源，不进侧边栏；关系图 GOODS_RECEIPT 节点也跳这里
        path: 'erp/goods-receipts/:id',
        name: 'ErpGoodsReceiptDetail',
        component: () => import('@/views/erp/goods-receipts/GoodsReceiptDetail.vue'),
        meta: {
          title: '收货单详情',
          keepAlive: false,
          requiresAuth: true
        }
      },
      {
        // 入库单详情独立路由：与列表同源，不进侧边栏；关系图 STOCK_RECEIPT 节点也跳这里
        path: 'erp/stock-receipts/:id',
        name: 'ErpStockReceiptDetail',
        component: () => import('@/views/erp/stock-receipts/StockReceiptDetail.vue'),
        meta: {
          title: '入库单详情',
          keepAlive: false,
          requiresAuth: true
        }
      },
      {
        // 销售订单详情独立路由：与列表同源，不进侧边栏；关系图 SALES_ORDER 节点也跳这里
        path: 'erp/sales-orders/:id',
        name: 'ErpSalesOrderDetail',
        component: () => import('@/views/erp/sales-orders/SalesOrderDetail.vue'),
        meta: {
          title: '销售订单详情',
          keepAlive: false,
          requiresAuth: true
        }
      },
      {
        // 发货单详情独立路由：与列表同源，不进侧边栏；关系图 DELIVERY 节点也跳这里
        path: 'erp/deliveries/:id',
        name: 'ErpDeliveryDetail',
        component: () => import('@/views/erp/deliveries/DeliveryDetail.vue'),
        meta: {
          title: '发货单详情',
          keepAlive: false,
          requiresAuth: true
        }
      },
      {
        // 入库单详情独立路由：与列表同源，不进侧边栏；关系图 STOCK_RECEIPT 节点也跳这里
        path: 'erp/stock-receipts/:id',
        name: 'ErpStockReceiptDetail',
        component: () => import('@/views/erp/stock-receipts/StockReceiptDetail.vue'),
        meta: {
          title: '入库单详情',
          keepAlive: false,
          requiresAuth: true
        }
      },
      {
        // 付款申请详情独立路由：与列表同源，不进侧边栏；关系图 PAYMENT_REQUEST 节点也跳这里
        path: 'erp/payment-requests/:id',
        name: 'ErpPaymentRequestDetail',
        component: () => import('@/views/erp/payment-requests/PaymentRequestDetail.vue'),
        meta: {
          title: '付款申请详情',
          keepAlive: false,
          requiresAuth: true
        }
      },
      {
        // 付款记录详情独立路由：与列表同源，不进侧边栏；关系图 PAYMENT 节点也跳这里
        path: 'erp/payments/:id',
        name: 'ErpPaymentDetail',
        component: () => import('@/views/erp/payments/PaymentDetail.vue'),
        meta: {
          title: '付款记录详情',
          keepAlive: false,
          requiresAuth: true
        }
      },
      {
        // CRM线索列表：System 菜单 seed（组件 crm/lead）落地前先以本地路由联调，seed 接管后可移除
        path: 'crm/leads',
        name: 'CrmLeadList',
        component: () => import('@/views/crm/lead/index.vue'),
        meta: {
          title: '线索管理',
          hidden: true,
          keepAlive: false,
          requiresAuth: true
        }
      },
      {
        // 人事档案：System 菜单 seed（组件 hrm/employee）落地前先以本地路由联调，seed 接管后可移除
        path: 'hrm/employees',
        name: 'HrmEmployeeList',
        component: () => import('@/views/hrm/employee/index.vue'),
        meta: {
          title: '人事档案',
          hidden: true,
          keepAlive: false,
          requiresAuth: true
        }
      },
      {
        // QMS检验项目：System 菜单 seed（组件 qms/inspection-item）落地前先以本地路由联调，seed 接管后可移除
        path: 'qms/inspection-items',
        name: 'QmsInspectionItemList',
        component: () => import('@/views/qms/inspection-item/index.vue'),
        meta: {
          title: '检验项目',
          hidden: true,
          keepAlive: false,
          requiresAuth: true
        }
      },
      {
        // QMS检验方案：System 菜单 seed（组件 qms/inspection-plan）落地前先以本地路由联调，seed 接管后可移除
        path: 'qms/inspection-plans',
        name: 'QmsInspectionPlanList',
        component: () => import('@/views/qms/inspection-plan/index.vue'),
        meta: {
          title: '检验方案',
          hidden: true,
          keepAlive: false,
          requiresAuth: true
        }
      },
      {
        // 服务工单处理台：System 菜单 seed（组件 serviceDesk/request）落地前先以本地路由联调，seed 接管后可移除
        path: 'service-desk/requests',
        name: 'ServiceDeskRequestList',
        component: () => import('@/views/serviceDesk/request/index.vue'),
        meta: {
          title: '服务工单',
          hidden: true,
          keepAlive: false,
          requiresAuth: true
        }
      },
      {
        // 知识文档：Core 只授权不校验专属权限码，菜单落地前先以本地隐藏路由作为唯一入口
        path: 'oa/knowledge-documents',
        name: 'OaKnowledgeDocumentList',
        component: () => import('@/views/oa/knowledge/index.vue'),
        meta: {
          title: '知识文档',
          hidden: true,
          keepAlive: false,
          requiresAuth: true
        }
      },
      {
        // 图纸管理：System 菜单 seed（组件 drawing/sheet）落地前先以本地路由联调，seed 接管后可移除
        path: 'drawing/sheets',
        name: 'DrawingSheetList',
        component: () => import('@/views/drawing/sheet/index.vue'),
        meta: {
          title: '图纸管理',
          hidden: true,
          keepAlive: false,
          requiresAuth: true
        }
      },
      {
        // WMS库位：System 菜单 seed（组件 wms/location）落地前先以本地路由联调，seed 接管后可移除
        path: 'wms/locations',
        name: 'WmsLocationList',
        component: () => import('@/views/wms/location/index.vue'),
        meta: {
          title: '库位管理',
          hidden: true,
          keepAlive: false,
          requiresAuth: true
        }
      },
      {
        // WMS待上架任务：System 菜单 seed（组件 wms/putaway-task）落地前先以本地路由联调，seed 接管后可移除
        path: 'wms/putaway-tasks',
        name: 'WmsPutawayTaskList',
        component: () => import('@/views/wms/putaway-task/index.vue'),
        meta: {
          title: '待上架任务',
          hidden: true,
          keepAlive: false,
          requiresAuth: true
        }
      },
      {
        // SRM供应商资质：System 菜单 seed（组件 srm/qualification）落地前先以本地路由联调，seed 接管后可移除
        path: 'srm/qualifications',
        name: 'SrmQualificationList',
        component: () => import('@/views/srm/qualification/index.vue'),
        meta: {
          title: '供应商资质',
          hidden: true,
          keepAlive: false,
          requiresAuth: true
        }
      },
      {
        // SRM评审草稿：System 菜单 seed（组件 srm/review-draft）落地前先以本地路由联调，seed 接管后可移除
        path: 'srm/review-drafts',
        name: 'SrmReviewDraftList',
        component: () => import('@/views/srm/review-draft/index.vue'),
        meta: {
          title: '供应商评审草稿',
          hidden: true,
          keepAlive: false,
          requiresAuth: true
        }
      }
    ]
  },
  {
    path: '/403',
    name: 'Forbidden',
    component: () => import('@/views/error/403.vue'),
    meta: {
      title: '无权限访问',
      hidden: true,
      requiresAuth: false
    }
  },
  {
    path: '/404',
    name: 'NotFound',
    component: () => import('@/views/error/404.vue'),
    meta: {
      title: '页面不存在',
      hidden: true,
      requiresAuth: false
    }
  }
]

export const catchAllRoute: RouteRecordRaw = {
  path: '/:pathMatch(.*)*',
  name: 'AnyCatchAll',
  redirect: '/404',
  meta: { hidden: true }
}
