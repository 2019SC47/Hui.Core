import { createPinia } from 'pinia';
import { createApp } from 'vue';

import App from './App.vue';
import router from './router';
// 业务图标唯一来源是 PEMS/common/iconfont，这里只是按 Vite 构建方式同步的副本，图标定义不在副本上改
import './assets/iconfont/iconfont.css';
import './styles/global.css';

const app = createApp(App);

app.use(createPinia());
app.use(router);
app.mount('#app');
