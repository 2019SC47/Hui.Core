import { createRouter, createWebHashHistory } from 'vue-router';

import MainLayout from '@/layouts/MainLayout.vue';
import { useAuthStore } from '@/stores/auth';

const router = createRouter({
  // 打包态渲染进程由 aster:// 协议加载，hash 路由对自定义协议最稳定
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      component: MainLayout,
      redirect: { name: 'messages' },
      // 桌面客户端以账号为中心，主界面全部需要登录
      meta: { requiresAuth: true },
      children: [
        {
          path: 'messages',
          name: 'messages',
          component: () => import('@/views/MessagesView.vue'),
          meta: { title: '消息' },
        },
        {
          path: 'contacts',
          name: 'contacts',
          component: () => import('@/views/ContactsView.vue'),
          meta: { title: '联系人' },
        },
        {
          path: 'dynamic',
          name: 'dynamic',
          component: () => import('@/views/DynamicView.vue'),
          meta: { title: '动态' },
        },
        {
          path: 'blog',
          name: 'blog',
          component: () => import('@/views/BlogListView.vue'),
          meta: { title: '博客' },
        },
        {
          path: 'blog/edit/:id?',
          name: 'blog-edit',
          component: () => import('@/views/BlogEditView.vue'),
          meta: { title: '写博客', nav: 'blog' },
        },
        {
          path: 'blog/:id',
          name: 'blog-detail',
          component: () => import('@/views/BlogDetailView.vue'),
          meta: { title: '博客详情', nav: 'blog' },
        },
        {
          path: 'forum',
          name: 'forum',
          component: () => import('@/views/ForumHomeView.vue'),
          meta: { title: '论坛' },
        },
        {
          path: 'forum/edit',
          name: 'forum-edit',
          component: () => import('@/views/ForumEditView.vue'),
          meta: { title: '发帖', nav: 'forum' },
        },
        {
          path: 'forum/topic/:id',
          name: 'forum-topic',
          component: () => import('@/views/ForumTopicView.vue'),
          meta: { title: '主题详情', nav: 'forum' },
        },
        {
          path: 'player',
          name: 'player',
          component: () => import('@/views/PodcastListView.vue'),
          meta: { title: '播放器' },
        },
        {
          path: 'podcast/:id',
          name: 'podcast-detail',
          component: () => import('@/views/PodcastDetailView.vue'),
          // 详情页仍归属侧边栏「播放器」入口，导航高亮与标题栏按 meta.nav 归位
          meta: { title: '播客详情', nav: 'player' },
        },
        {
          path: 'videos',
          name: 'videos',
          component: () => import('@/views/VideoListView.vue'),
          meta: { title: '视频' },
        },
        {
          path: 'videos/:id',
          name: 'video-detail',
          component: () => import('@/views/VideoDetailView.vue'),
          // 详情页仍归属侧边栏「视频」入口，导航高亮按 meta.nav 归位
          meta: { title: '视频详情', nav: 'videos' },
        },
        {
          path: 'settings',
          name: 'settings',
          component: () => import('@/views/SettingsView.vue'),
          meta: { title: '设置' },
        },
      ],
    },
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { title: '登录' },
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('@/views/NotFoundView.vue'),
      meta: { title: '404' },
    },
  ],
});

router.beforeEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} - PEMS` : 'PEMS';
  const requiresAuth = to.matched.some((record) => record.meta.requiresAuth);
  if (requiresAuth && !useAuthStore().isLogin) {
    return { name: 'login', query: { redirect: to.fullPath } };
  }
  if (to.name === 'login' && useAuthStore().isLogin) {
    return { name: 'messages' };
  }
});

export default router;
