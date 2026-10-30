import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import AppLayout from '@/layouts/AppLayout.vue'
import { useCompanyStore } from '@/stores/company'

declare module 'vue-router' {
  interface RouteMeta {
    public?: boolean
    title?: string
    requiresAdmin?: boolean
    requiresSupplier?: boolean
    requiresPurchaseOrder?: boolean
  }
}

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/auth/LoginView.vue'),
    meta: { public: true }
  },
  {
    path: '/invitations/accept',
    name: 'AcceptInvitation',
    component: () => import('@/views/auth/AcceptInvitationView.vue'),
    meta: { public: true }
  },
  {
    path: '/',
    component: AppLayout,
    redirect: '/workbench',
    children: [
      {
        path: 'workbench',
        name: 'Workbench',
        component: () => import('@/views/workbench/WorkbenchView.vue'),
        meta: { title: '工作台' }
      },
      {
        path: 'company/profile',
        name: 'CompanyProfile',
        component: () => import('@/views/company/ProfileView.vue'),
        meta: { title: '企业资料' }
      },
      {
        path: 'company/members',
        name: 'CompanyMembers',
        component: () => import('@/views/company/MembersView.vue'),
        meta: { title: '成员管理', requiresAdmin: true }
      },
      {
        path: 'supplier/rfqs',
        name: 'SupplierRfqs',
        component: () => import('@/views/supplier/RfqListView.vue'),
        meta: { title: '询价单列表', requiresSupplier: true }
      },
      {
        path: 'supplier/rfqs/:inquiryId',
        name: 'SupplierRfqDetail',
        component: () => import('@/views/supplier/RfqDetailView.vue'),
        meta: { title: '询价与报价', requiresSupplier: true }
      },
      {
        path: 'supplier/purchase-orders',
        name: 'SupplierPurchaseOrders',
        component: () => import('@/views/supplier/PurchaseOrderListView.vue'),
        meta: { title: '采购订单', requiresPurchaseOrder: true }
      },
      {
        path: 'supplier/purchase-orders/:id',
        name: 'SupplierPurchaseOrderDetail',
        component: () => import('@/views/supplier/PurchaseOrderDetailView.vue'),
        meta: { title: '采购订单详情', requiresPurchaseOrder: true }
      }
    ]
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/workbench'
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach(async (to) => {
  const token = localStorage.getItem('partner_token')

  if (to.meta.public) {
    if (to.name === 'Login' && token) {
      return { path: '/workbench' }
    }
    return true
  }

  if (!token) {
    return { name: 'Login', query: { redirect: to.fullPath } }
  }

  const companyStore = useCompanyStore()
  if (!companyStore.loaded) {
    try {
      await companyStore.loadMyCompanies()
    } catch {
      // 加载失败时进入页面，由页面自身的错误态接管
    }
  }

  if (companyStore.loaded && !companyStore.currentCompanyId && to.name !== 'Workbench') {
    return { path: '/workbench' }
  }

  if (to.meta.requiresAdmin && !companyStore.isAdmin) {
    return { path: '/workbench' }
  }
  if (to.meta.requiresSupplier && !companyStore.hasSupplierAccess) {
    return { path: '/workbench' }
  }
  if (to.meta.requiresPurchaseOrder && !companyStore.hasPurchaseOrderAccess) {
    return { path: '/workbench' }
  }
  return true
})

export default router
