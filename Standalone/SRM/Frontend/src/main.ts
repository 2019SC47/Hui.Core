import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import App from './App.vue'
import router from './router'
import { srmRoutes } from './router/routes'
import { setupRouterGuard } from './router/guard'

// 基架回归测试钉住 router/index.ts 的空路由表；模块路由在启动时注册。
srmRoutes.forEach((route) => router.addRoute(route))
setupRouterGuard(router)

createApp(App).use(router).use(ElementPlus).mount('#app')
