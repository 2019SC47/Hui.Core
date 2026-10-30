import { createRouter, createWebHistory } from 'vue-router'
import { hasAccessToken } from '@/api/http'
import { canUseScreen } from '@/app/screenRegistry'
import { useSessionStore } from '@/stores/session'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue') },
    { path: '/executive', name: 'executive', component: () => import('@/screens/executive/ExecutiveScreen.vue'), meta: { permission: 'erp.dashboard.view' } },
    { path: '/supply-chain', name: 'supply-chain', component: () => import('@/screens/supply-chain/SupplyChainScreen.vue'), meta: { permission: 'erp.dashboard.supply-chain.view' } },
    { path: '/production', name: 'production', component: () => import('@/screens/production/ProductionScreen.vue'), meta: { permission: 'mes.dashboard.view' } },
    { path: '/:pathMatch(.*)*', redirect: '/executive' }
  ]
})

router.beforeEach(async to => {
  if (to.name === 'login') return true
  if (!hasAccessToken()) return { name: 'login', query: { redirect: to.fullPath } }

  const session = useSessionStore()
  try {
    if (!session.initialized) await session.initialize()
  } catch {
    session.logout()
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  const permission = to.meta.permission as string | undefined
  if (permission && !canUseScreen(session.permissions, permission)) {
    return session.availableScreens[0]?.path || '/login'
  }
  return true
})

export default router
