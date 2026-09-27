import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Router, RouteRecordRaw, RouteComponent } from 'vue-router'
import type { MenuItem } from '@/types/api'
import { SYSTEM_CODE, getUserMenusApi, getUserPermissionsApi } from '@/api/auth'
import { useUserStore } from '@/stores/user'
import { catchAllRoute } from '@/router/routes'

const modules = import.meta.glob('../views/**/*.vue')

/** 菜单 code 转路由 name，保证全局唯一 */
function toRouteName(code: string): string {
  return `menu:${code}`
}

export const usePermissionStore = defineStore('permission', () => {
  /** 当前业务系统下的菜单树，Sidebar / Breadcrumb 共用这一份数据 */
  const menus = ref<MenuItem[]>([])
  const businessSystemCode = ref<string>('')
  const isRoutesLoaded = ref<boolean>(false)
  /** 已注册进 router 的动态路由 name，切换业务系统时据此清理 */
  let registeredNames: string[] = []
  let activeRouter: Router | null = null

  function removeRegisteredRoutes() {
    if (!activeRouter) return
    registeredNames.forEach(name => {
      if (activeRouter?.hasRoute(name)) activeRouter.removeRoute(name)
    })
    registeredNames = []
    if (activeRouter.hasRoute('AnyCatchAll')) activeRouter.removeRoute('AnyCatchAll')
  }

  /**
   * 拉取当前用户在指定业务系统下的菜单与权限。
   * @param businessCode 业务系统标识 (platform / community / mall ...)
   * @param systemCode 客户端技术栈标识，AdminWeb 固定 admin
   */
  async function generateRoutes(
    businessCode: string,
    systemCode: string = SYSTEM_CODE
  ): Promise<RouteRecordRaw[]> {
    const userStore = useUserStore()
    const [menuList, permissionCodes] = await Promise.all([
      getUserMenusApi(systemCode, businessCode),
      getUserPermissionsApi()
    ])
    const dynamicRoutes: RouteRecordRaw[] = []
    const routeNames = new Set<string>()
    const routePaths = new Set<string>()

    function supportedMenus(items: MenuItem[]): MenuItem[] {
      return items.flatMap(item => {
        if (!item.enabled) return []
        const children = supportedMenus(item.children || [])
        const componentPath = item.component &&
          (modules[`../views/${item.component}.vue`] || modules[`../views/${item.component}/index.vue`])
        if (item.component && !componentPath) {
          console.error(`[Router] 菜单 ${item.code} 的组件不存在：${item.component}`)
        }
        if (!componentPath && children.length === 0) return []
        return [{ ...item, component: componentPath ? item.component : null, children }]
      })
    }
    const availableMenus = supportedMenus(menuList)

    // 递归转换后端菜单为前端路由
    function transformMenu(items: MenuItem[]): RouteRecordRaw[] {
      const routes: RouteRecordRaw[] = []

      for (const item of items) {
        if (!item.enabled) continue

        const children = item.children ? transformMenu(item.children) : []

        // 叶子菜单必须有组件；目录型菜单（有可见子项）留空组件，
        // 由 Layout 的 router-view 直接渲染其子路由，避免套一层空壳组件。
        let component: RouteComponent | undefined
        if (item.component) {
          const compPath = `../views/${item.component}.vue`
          component = modules[compPath] || modules[`../views/${item.component}/index.vue`]
        }

        const routePath = `/${(item.route || item.code).replace(/^\/+/, '')}`
        const routeName = toRouteName(item.code)
        if (routeNames.has(routeName) || routePaths.has(routePath)) {
          throw new Error(`菜单路由重复：${item.code} (${routePath})`)
        }
        routeNames.add(routeName)
        routePaths.add(routePath)

        const route: RouteRecordRaw = {
          path: routePath,
          name: routeName,
          component,
          meta: {
            title: item.name,
            icon: item.icon,
            menuCode: item.code,
            permissionCode: item.permissionCode || item.code,
            businessSystemCode: item.businessSystemCode || businessCode,
            hidden: !item.visible,
            requiresAuth: true
          },
          children
        }

        routes.push(route)
      }

      return routes
    }

    dynamicRoutes.push(...transformMenu(availableMenus))
    menus.value = availableMenus
    businessSystemCode.value = businessCode
    userStore.setPermissions(permissionCodes)
    return dynamicRoutes
  }

  /**
   * 生成并挂载动态路由：先反注册上一次已注册的记录，再挂到 Layout 壳下，
   * 最后补齐 404 catchAll。这样切换业务系统与刷新页面都不会残留旧路由。
   */
  async function setupRoutes(router: Router, businessCode: string): Promise<void> {
    const dynamicRoutes = await generateRoutes(businessCode)

    removeRegisteredRoutes()
    activeRouter = router

    dynamicRoutes.forEach(route => {
      router.addRoute('Layout', route)
      registeredNames.push(String(route.name))
    })

    if (!router.hasRoute(catchAllRoute.name!)) {
      router.addRoute(catchAllRoute)
    }
    isRoutesLoaded.value = true
  }

  function resetRoutes() {
    removeRegisteredRoutes()
    menus.value = []
    businessSystemCode.value = ''
    isRoutesLoaded.value = false
    useUserStore().setPermissions([])
  }

  function getHomeRoute(homeMenuCode: string): { path: string; title: string } | null {
    let firstPage: { path: string; title: string } | null = null
    let homePage: { path: string; title: string } | null = null
    function visit(items: MenuItem[], underHome = false) {
      for (const item of items) {
        if (!item.enabled) continue
        const belongsToHome = underHome || item.code === homeMenuCode
        if (item.component && item.route) {
          const page = { path: `/${item.route.replace(/^\/+/, '')}`, title: item.name }
          if (!firstPage) firstPage = page
          if (belongsToHome && !homePage) homePage = page
        }
        if (item.children) visit(item.children, belongsToHome)
      }
    }
    visit(menus.value)
    return homePage || firstPage
  }

  function getPagePaths(): string[] {
    const paths: string[] = ['/profile']
    function visit(items: MenuItem[]) {
      for (const item of items) {
        if (!item.enabled) continue
        if (item.component && item.route) paths.push(`/${item.route.replace(/^\/+/, '')}`)
        if (item.children) visit(item.children)
      }
    }
    visit(menus.value)
    return paths
  }

  return {
    menus,
    businessSystemCode,
    isRoutesLoaded,
    setupRoutes,
    resetRoutes,
    getHomeRoute,
    getPagePaths
  }
})
