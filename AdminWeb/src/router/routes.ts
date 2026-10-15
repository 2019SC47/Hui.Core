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
