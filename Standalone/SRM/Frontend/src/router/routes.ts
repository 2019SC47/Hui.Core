import type { RouteRecordRaw } from 'vue-router'
import LoginView from '../views/LoginView.vue'
import QualificationListView from '../views/QualificationListView.vue'
import QualificationDetailView from '../views/QualificationDetailView.vue'
import ReviewDraftListView from '../views/ReviewDraftListView.vue'

/** SRM 方向模块路由；由 main.ts 经 router.addRoute 注册，router/index.ts 保持基架空表。 */
export const srmRoutes: RouteRecordRaw[] = [
  { path: '/login', name: 'login', component: LoginView, meta: { title: '登录' } },
  { path: '/', redirect: '/qualifications' },
  {
    path: '/qualifications',
    name: 'qualification-list',
    component: QualificationListView,
    meta: { requiresAuth: true, title: '供应商资质' }
  },
  {
    path: '/qualifications/:id',
    name: 'qualification-detail',
    component: QualificationDetailView,
    meta: { requiresAuth: true, title: '资质详情' }
  },
  {
    path: '/review-drafts',
    name: 'review-draft-list',
    component: ReviewDraftListView,
    meta: { requiresAuth: true, title: '内部评审草稿' }
  },
  { path: '/:pathMatch(.*)*', redirect: '/qualifications' }
]
