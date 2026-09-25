import 'vue-router'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
    icon?: string
    hidden?: boolean
    keepAlive?: boolean
    affix?: boolean
    requiresAuth?: boolean
    permissions?: string[]
    roles?: string[]
  }
}
export {}
