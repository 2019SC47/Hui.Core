import { createApp } from 'vue';
import { createPinia } from 'pinia';
import ElementPlus from 'element-plus';
import 'element-plus/dist/index.css';
import 'element-plus/theme-chalk/dark/css-vars.css';
import '@/assets/iconfont/iconfont.css';

import App from './App.vue';
import router from './router';
import '@/assets/styles/index.css';
import { useAppStore } from '@/stores/app';
import { useAuthStore } from '@/stores/auth';

async function bootstrap() {
  const app = createApp(App);
  app.use(createPinia());

  // 主题、接口地址与登录态必须在挂载前就位，避免闪白和请求发往错误地址
  await useAppStore().init();
  await useAuthStore().hydrate();

  app.use(router);
  app.use(ElementPlus);
  await router.isReady();
  app.mount('#app');
}

void bootstrap();
