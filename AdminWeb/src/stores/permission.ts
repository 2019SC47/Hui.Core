import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { RouteRecordRaw } from 'vue-router'
import type { MenuItem } from '@/types/api'
import { getUserMenusApi, getUserPermissionsApi } from '@/api/auth'
import { useUserStore } from '@/stores/user'

const modules = import.meta.glob('../views/**/*.vue')

export const usePermissionStore = defineStore('permission', () => {
  const menus = ref<MenuItem[]>([])
  const isRoutesLoaded = ref<boolean>(false)

  async function generateRoutes(): Promise<RouteRecordRaw[]> {
    const userStore = useUserStore()
    const [menuList, permissionCodes] = await Promise.all([
      getUserMenusApi(),
      getUserPermissionsApi()
    ])
    menus.value = menuList
    userStore.setPermissions(permissionCodes)

    const dynamicRoutes: RouteRecordRaw[] = []

    // 递归转换后端菜单为前端路由
    function transformMenu(items: MenuItem[]): RouteRecordRaw[] {
      const routes: RouteRecordRaw[] = []

      for (const item of items) {
        if (!item.enabled) continue

        let component: any
        if (item.component) {
          const compPath = `../views/${item.component}.vue`
          component = modules[compPath] || modules[`../views/${item.component}/index.vue`]
        }

        const route: RouteRecordRaw = {
          path: item.route,
          name: item.code.replace(/[:/-](\w)/g, (_, c) => c.toUpperCase()),
          component: component || (() => import('@/views/error/404.vue')),
          meta: {
            title: item.name,
            icon: item.icon,
            hidden: !item.visible,
            requiresAuth: true
          },
          children: item.children ? transformMenu(item.children) : []
        }

        routes.push(route)
      }

      return routes
    }

    const converted = transformMenu(menuList)
    dynamicRoutes.push(...converted)
    isRoutesLoaded.value = true

    return dynamicRoutes
  }

  function resetRoutes() {
    menus.value = []
    isRoutesLoaded.value = false
  }

  return {
    menus,
    isRoutesLoaded,
    generateRoutes,
    resetRoutes
  }
})
