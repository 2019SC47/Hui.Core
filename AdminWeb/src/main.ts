import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'

import App from './App.vue'
import router from './router'
import { setupRouterGuards } from './router/guards'
import { setupDirectives } from './directives'
import { useAppStore } from './stores/app'

import 'normalize.css'
import '@/assets/styles/index.scss'

const app = createApp(App)

// 注册所有 Element Plus 图标组件，便于菜单根据字符串动态渲染
for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
  app.component(key, component)
}

const pinia = createPinia()
app.use(pinia)

const appStore = useAppStore()
appStore.initTheme()

setupRouterGuards(router)
app.use(router)

setupDirectives(app)

app.use(ElementPlus)

app.mount('#app')
