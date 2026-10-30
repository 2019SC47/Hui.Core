import { createRouter, createWebHashHistory } from 'vue-router';

import MainLayout from '@/layouts/MainLayout.vue';
import { navRoutes } from '@/config/nav';
import { useAuthStore } from '@/stores/auth';

/** 详情 / 编辑等派生页：不属于主导航，但路由声明顺序需保持 edit 先于 :id */
const detailRoutes = [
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
    path: 'podcast/:id',
    name: 'podcast-detail',
    component: () => import('@/views/PodcastDetailView.vue'),
    // 详情页仍归属侧边栏「播放器」入口，导航高亮与标题栏按 meta.nav 归位
    meta: { title: '播客详情', nav: 'player' },
  },
  {
    path: 'videos/edit/:id?',
    name: 'video-edit',
    component: () => import('@/views/VideoEditView.vue'),
    meta: { title: '视频投稿', nav: 'videos' },
  },
  {
    path: 'videos/:id',
    name: 'video-detail',
    component: () => import('@/views/VideoDetailView.vue'),
    // 详情页仍归属侧边栏「视频」入口，导航高亮按 meta.nav 归位
    meta: { title: '视频详情', nav: 'videos' },
  },
  {
    path: 'me',
    name: 'me',
    component: () => import('@/views/MeView.vue'),
    meta: { title: '个人中心' },
  },
  {
    path: 'me/edit',
    name: 'profile-edit',
    component: () => import('@/views/ProfileEditView.vue'),
    meta: { title: '编辑资料', nav: 'me' },
  },
  {
    path: 'mall/cart',
    name: 'mall-cart',
    component: () => import('@/views/MallCartView.vue'),
    meta: { title: '购物车', nav: 'mall' },
  },
  {
    path: 'mall/products/:id',
    name: 'mall-detail',
    component: () => import('@/views/MallDetailView.vue'),
    meta: { title: '商品详情', nav: 'mall' },
  },
  {
    path: 'mall/addresses',
    name: 'mall-address',
    component: () => import('@/views/MallAddressView.vue'),
    meta: { title: '收货地址', nav: 'mall' },
  },
  {
    path: 'mall/checkout',
    name: 'mall-checkout',
    component: () => import('@/views/MallCheckoutView.vue'),
    meta: { title: '确认订单', nav: 'mall' },
  },
  {
    path: 'mall/orders',
    name: 'mall-orders',
    component: () => import('@/views/MallOrderView.vue'),
    meta: { title: '我的订单', nav: 'mall' },
  },
  {
    path: 'mall/orders/:id',
    name: 'mall-order-detail',
    component: () => import('@/views/MallOrderDetailView.vue'),
    meta: { title: '订单详情', nav: 'mall' },
  },
  {
    path: 'mall/after-sales',
    name: 'mall-after-sale',
    component: () => import('@/views/MallAfterSaleView.vue'),
    meta: { title: '售后记录', nav: 'mall' },
  },
  {
    path: 'mall/after-sales/:id',
    name: 'mall-after-sale-detail',
    component: () => import('@/views/MallAfterSaleDetailView.vue'),
    meta: { title: '售后详情', nav: 'mall' },
  },
  {
    path: 'game/:id',
    name: 'game-detail',
    component: () => import('@/views/GameDetailView.vue'),
    meta: { title: '游戏详情', nav: 'game' },
  },
  {
    path: 'settings',
    name: 'settings',
    component: () => import('@/views/SettingsView.vue'),
    meta: { title: '设置' },
  },
];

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
      // edit/:id? 必须排在对应 :id 之前，否则 /videos/edit 会被捕获成 id
      children: [...navRoutes, ...detailRoutes],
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
