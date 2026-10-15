import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import AppLayout from '@/layouts/AppLayout.vue'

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
        meta: { title: '成员管理' }
      },
      {
        path: 'supplier/rfqs',
        name: 'SupplierRfqs',
        component: () => import('@/views/supplier/RfqListView.vue'),
        meta: { title: '询价单列表' }
      },
      {
        path: 'supplier/rfqs/:inquiryId',
        name: 'SupplierRfqDetail',
        component: () => import('@/views/supplier/RfqDetailView.vue'),
        meta: { title: '询价与报价' }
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

router.beforeEach((to, from, next) => {
  const token = localStorage.getItem('partner_token')
  if (!to.meta.public && !token) {
    next({ name: 'Login', query: { redirect: to.fullPath } })
  } else if (to.name === 'Login' && token) {
    next({ path: '/workbench' })
  } else {
    next()
  }
})

export default router
