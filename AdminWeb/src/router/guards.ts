import type { Router } from 'vue-router'
import NProgress from 'nprogress'
import 'nprogress/nprogress.css'
import { useAuthStore } from '@/stores/auth'
import { useUserStore } from '@/stores/user'
import { usePermissionStore } from '@/stores/permission'
import { useWorkspaceStore } from '@/stores/workspace'
import { useTabsStore } from '@/stores/tabs'
import { recordRecentVisit } from '@/composables/homePanels'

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
    const workspaceStore = useWorkspaceStore()
    const tabsStore = useTabsStore()

    // 未登录：只放行白名单，其余带回跳地址
    if (!authStore.token) {
      permissionStore.resetRoutes()
      tabsStore.reset()
      if (whiteList.includes(to.path)) {
        next()
      } else {
        next(`/login?redirect=${encodeURIComponent(to.fullPath)}`)
      }
      return
    }

    // 已登录：登录页重定向到首页，异常页直接放行
    if (to.path === '/login') {
      next({ path: '/' })
      return
    }
    if (whiteList.includes(to.path)) {
      next()
      return
    }

    try {
      // 1. 当前登录身份
      if (!userStore.userInfo) {
        await userStore.getUserInfo()
      }

      // 2. 当前业务系统（决定菜单、权限与动态路由的隔离域）
      const businessCode = await workspaceStore.ensureCurrent()
      if (!businessCode) {
        next({ path: '/403', replace: true })
        return
      }

      // 3. 菜单 / 权限 → 动态路由；业务系统变化或首次进入都需要重建
      if (!permissionStore.isRoutesLoaded || permissionStore.businessSystemCode !== businessCode) {
        await permissionStore.setupRoutes(router, businessCode)
        const home = permissionStore.getHomeRoute(workspaceStore.current?.homeMenuCode || '')
        if (!home) {
          next({ path: '/403', replace: true })
          return
        }
        tabsStore.setWorkspace(businessCode, home, permissionStore.getPagePaths())
        // 重新匹配当前地址，避免刷新后动态路由丢失导致 404
        next(to.path === '/' ? { path: home.path, replace: true } : { ...to, replace: true })
        return
      }

      if (to.path === '/') {
        next({ path: tabsStore.homePath || '/', replace: true })
        return
      }

      next()
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response?.status
      if (status === 403) {
        next({ path: '/403', replace: true })
        return
      }
      if (status === 401) {
        // 401 已由 request 拦截器统一处理刷新或跳转登录
        next(false)
        return
      }
      console.error('[Router Guard] 初始化用户上下文失败', error)
      await authStore.logout()
      userStore.clearUserInfo()
      permissionStore.resetRoutes()
      workspaceStore.reset()
      tabsStore.reset()
      next(`/login?redirect=${encodeURIComponent(to.fullPath)}`)
    }
  })

  router.afterEach((to) => {
    // 最近打开：记录可见菜单页访问，供各业务系统首页"最近打开"面板使用
    if (to.meta?.menuCode && to.meta?.title && to.meta?.hidden !== true) {
      recordRecentVisit({ code: String(to.meta.menuCode), name: String(to.meta.title), path: to.path })
    }
    NProgress.done()
  })
}
