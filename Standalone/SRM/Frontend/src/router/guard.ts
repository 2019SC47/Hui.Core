import type { Router } from 'vue-router'
import { isLoggedIn } from '../auth/token'

export function setupRouterGuard(router: Router): void {
  router.beforeEach((to) => {
    if (to.meta.requiresAuth && !isLoggedIn()) {
      return { name: 'login', query: { redirect: to.fullPath } }
    }
    if (to.name === 'login' && isLoggedIn()) {
      return { path: '/qualifications' }
    }
    return true
  })

  router.afterEach((to) => {
    const title = to.meta.title as string | undefined
    document.title = title ? `${title} · SRM 供应商协作` : 'SRM 供应商协作'
  })
}
