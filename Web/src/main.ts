import { createApp } from 'vue';
import { createPinia } from 'pinia';
import ElementPlus from 'element-plus';
import 'element-plus/dist/index.css';
import 'element-plus/theme-chalk/dark/css-vars.css';

import App from './App.vue';
import router from './router';
import '@/assets/styles/index.css';
import { useAppStore } from '@/stores/app';

const app = createApp(App);

app.use(createPinia());
useAppStore().apply();
app.use(router);
app.use(ElementPlus);

app.mount('#app');
