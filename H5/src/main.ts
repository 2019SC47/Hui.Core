import { createPinia } from 'pinia';
import { createApp } from 'vue';

import App from './App.vue';
import router from './router';
import { useThemeStore } from './stores/theme';
// 业务图标唯一来源是 PEMS/common/iconfont，这里只是按 Vite 构建方式同步的副本，图标定义不在副本上改
import './assets/iconfont/iconfont.css';
import './styles/global.css';

const app = createApp(App);
const pinia = createPinia();

app.use(pinia);
app.use(router);

// 首屏主题由 index.html 内联脚本先定调，这里补上系统偏好订阅与状态同步
useThemeStore(pinia).init();

app.mount('#app');
