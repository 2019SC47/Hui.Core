import type { Router } from 'vue-router'
import NProgress from 'nprogress'
import 'nprogress/nprogress.css'
import { useAuthStore } from '@/stores/auth'
import { useUserStore } from '@/stores/user'
import { usePermissionStore } from '@/stores/permission'
import { catchAllRoute } from './routes'

NProgress.configure({ showSpinner: false })

const whiteList = ['/login', '/403', '/404']

export function setupRouterGuards(router: Router) {
  router.beforeEach(async (to, from, next) => {
    NProgress.start()

    const title = (to.meta.title as string) || ''
    const appTitle = import.meta.env.VITE_APP_TITLE || 'PEMS 管理系统'
    document.title = title ? `${title} - ${appTitle}` : appTitle

    const authStore = useAuthStore()
    const userStore = useUserStore()
    const permissionStore = usePermissionStore()

    if (authStore.token) {
      if (to.path === '/login') {
        next({ path: '/' })
        NProgress.done()
      } else {
        // 判断用户信息是否已获取
        if (!userStore.userInfo) {
          try {
            await userStore.getUserInfo()

            // 生成并挂载动态路由
            if (!permissionStore.isRoutesLoaded) {
              const dynamicRoutes = await permissionStore.generateRoutes()

              // 将动态业务路由添加到 Layout 路由下
              for (const route of dynamicRoutes) {
                // 如果是带斜杠的完整路径，挂到 Layout 统一壳子中
                router.addRoute('Layout', route)
              }

              // 注册 404 兜底路由
              router.addRoute(catchAllRoute)

              // 确保 addRoute 完整生效
              return next({ ...to, replace: true })
            }
            next()
          } catch (error) {
            console.error('[Router Guard Error]', error)
            await authStore.logout()
            userStore.clearUserInfo()
            permissionStore.resetRoutes()
            next(`/login?redirect=${encodeURIComponent(to.fullPath)}`)
            NProgress.done()
          }
        } else {
          next()
        }
      }
    } else {
      if (whiteList.includes(to.path)) {
        next()
      } else {
        next(`/login?redirect=${encodeURIComponent(to.fullPath)}`)
        NProgress.done()
      }
    }
  })

  router.afterEach(() => {
    NProgress.done()
  })
}
