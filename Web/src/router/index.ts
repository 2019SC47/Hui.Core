import { createRouter, createWebHistory } from 'vue-router';

import { useAuthStore } from '@/stores/auth';
import MainLayout from '@/layouts/MainLayout.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      component: MainLayout,
      children: [
        {
          path: '',
          name: 'home',
          component: () => import('@/views/HomeView.vue'),
          meta: { title: '首页' },
        },
        {
          path: 'search',
          name: 'search',
          component: () => import('@/views/SearchView.vue'),
          meta: { title: '全站搜索' },
        },
        {
          path: 'message',
          name: 'message',
          component: () => import('@/views/MessageView.vue'),
          meta: { title: '消息' },
        },
        {
          path: 'dynamic',
          name: 'dynamic',
          component: () => import('@/views/DynamicView.vue'),
          meta: { title: '动态' },
        },
        {
          path: 'history',
          name: 'history',
          component: () => import('@/views/HistoryView.vue'),
          meta: { title: '历史记录' },
        },
        {
          path: 'favorites',
          name: 'favorites',
          component: () => import('@/views/FavoritesView.vue'),
          meta: { title: '我的收藏', requiresAuth: true },
        },
        {
          path: 'feedback',
          name: 'feedback',
          component: () => import('@/views/FeedbackView.vue'),
          meta: { title: '意见反馈', requiresAuth: true },
        },
        {
          path: 'feedback/board',
          name: 'feedback-board',
          component: () => import('@/views/FeedbackBoardView.vue'),
          meta: { title: '产品建议榜' },
        },
        {
          path: 'feedback/board/:id',
          name: 'feedback-board-detail',
          component: () => import('@/views/FeedbackBoardDetailView.vue'),
          meta: { title: '建议详情' },
        },
        {
          path: 'feedback/:id',
          name: 'feedback-detail',
          component: () => import('@/views/FeedbackDetailView.vue'),
          meta: { title: '反馈详情', requiresAuth: true },
        },
        {
          path: 'vip',
          component: () => import('@/views/VipView.vue'),
          meta: { title: '大会员' },
        },
        {
          path: 'creator',
          name: 'creator',
          component: () => import('@/views/CreatorView.vue'),
          meta: { title: '创作中心' },
        },
        {
          path: 'creator/drafts',
          name: 'creator-drafts',
          component: () => import('@/views/creator/DraftsView.vue'),
          meta: { title: '草稿箱', requiresAuth: true },
        },
        {
          path: 'creator/replies',
          name: 'creator-replies',
          component: () => import('@/views/creator/MyRepliesView.vue'),
          meta: { title: '我的回复', requiresAuth: true },
        },
        {
          path: 'forum',
          name: 'forum',
          component: () => import('@/views/forum/ForumHomeView.vue'),
          meta: { title: '论坛' },
        },
        {
          path: 'forum/board/:boardId',
          name: 'forum-board',
          component: () => import('@/views/forum/ForumHomeView.vue'),
          meta: { title: '论坛' },
        },
        {
          path: 'forum/topic/:id',
          name: 'forum-topic',
          component: () => import('@/views/forum/ForumTopicView.vue'),
          meta: { title: '主题详情' },
        },
        {
          path: 'forum/new',
          name: 'forum-new',
          component: () => import('@/views/forum/ForumEditView.vue'),
          meta: { title: '发帖', requiresAuth: true },
        },
        {
          path: 'space/:userId',
          name: 'space',
          component: () => import('@/views/space/SpaceView.vue'),
          meta: { title: '个人空间' },
        },
        {
          path: 'space/:userId/edit',
          name: 'space-edit',
          component: () => import('@/views/space/SpaceEditView.vue'),
          meta: { title: '编辑资料', requiresAuth: true },
        },
        {
          path: 'blog',
          name: 'blog',
          component: () => import('@/views/blog/BlogListView.vue'),
          meta: { title: '博客' },
        },
        {
          path: 'literature',
          name: 'literature',
          component: () => import('@/views/literature/LiteratureListView.vue'),
          meta: { title: '小说书库' },
        },
        {
          path: 'literature/bookshelf',
          name: 'literature-bookshelf',
          component: () => import('@/views/literature/LiteratureBookshelfView.vue'),
          meta: { title: '我的书架', requiresAuth: true },
        },
        {
          path: 'literature/studio/:workId?',
          name: 'literature-studio',
          component: () => import('@/views/literature/LiteratureStudioView.vue'),
          meta: { title: '小说创作台', requiresAuth: true },
        },
        {
          path: 'literature/read/:id',
          name: 'literature-reader',
          component: () => import('@/views/literature/LiteratureReaderView.vue'),
          meta: { title: '小说阅读' },
        },
        {
          path: 'literature/works/:id',
          name: 'literature-detail',
          component: () => import('@/views/literature/LiteratureDetailView.vue'),
          meta: { title: '小说详情' },
        },
        {
          path: 'creative-assets',
          name: 'creative-assets',
          component: () => import('@/views/creative-assets/AssetListView.vue'),
          meta: { title: '创作素材' },
        },
        {
          path: 'creative-assets/projects',
          name: 'creative-assets-projects',
          component: () => import('@/views/creative-assets/AssetProjectsView.vue'),
          meta: { title: '创作项目', requiresAuth: true },
        },
        {
          path: 'creative-assets/studio/:id?',
          name: 'creative-assets-studio',
          component: () => import('@/views/creative-assets/AssetStudioView.vue'),
          meta: { title: '素材工作区', requiresAuth: true },
        },
        {
          path: 'creative-assets/:id',
          name: 'creative-assets-detail',
          component: () => import('@/views/creative-assets/AssetDetailView.vue'),
          meta: { title: '素材详情' },
        },
        {
          path: 'mods',
          name: 'mods',
          component: () => import('@/views/mods/ModsListView.vue'),
          meta: { title: '模组社区' },
        },
        {
          path: 'mods/studio/:id?',
          name: 'mods-studio',
          component: () => import('@/views/mods/ModStudioView.vue'),
          meta: { title: '模组创作台', requiresAuth: true },
        },
        {
          path: 'mods/:id',
          name: 'mods-detail',
          component: () => import('@/views/mods/ModDetailView.vue'),
          meta: { title: '模组详情' },
        },
        {
          path: 'blog/edit/:id?',
          name: 'blog-edit',
          component: () => import('@/views/blog/BlogEditView.vue'),
          meta: { title: '写博客', requiresAuth: true },
        },
        {
          path: 'blog/:id',
          name: 'blog-detail',
          component: () => import('@/views/blog/BlogDetailView.vue'),
          meta: { title: '博客详情' },
        },
        {
          path: 'blog/post/:id',
          redirect: (to) => `/blog/${to.params.id}`,
        },
        {
          path: 'chat',
          name: 'chat',
          component: () => import('@/views/chat/ChatView.vue'),
          meta: { title: '聊天', requiresAuth: true },
        },
        {
          path: 'ai',
          name: 'ai-workbench',
          component: () => import('@/views/AiWorkbenchView.vue'),
          meta: { title: 'AI 工作台', requiresAuth: true },
        },
        {
          path: 'friends',
          name: 'friends',
          component: () => import('@/views/social/FriendsView.vue'),
          meta: { title: '好友', requiresAuth: true },
        },
        {
          path: 'video',
          name: 'video',
          component: () => import('@/views/video/VideoListView.vue'),
          meta: { title: '视频频道' },
        },
        {
          path: 'video/edit/:id?',
          name: 'video-edit',
          component: () => import('@/views/video/VideoEditView.vue'),
          meta: { title: '投稿视频', requiresAuth: true },
        },
        {
          path: 'video/:id',
          name: 'video-detail',
          component: () => import('@/views/video/VideoDetailView.vue'),
          meta: { title: '视频' },
        },
        {
          path: 'podcast',
          name: 'podcast',
          component: () => import('@/views/podcast/PodcastListView.vue'),
          meta: { title: '播客' },
        },
        {
          path: 'podcast/edit/:id?',
          name: 'podcast-edit',
          component: () => import('@/views/podcast/PodcastEditView.vue'),
          meta: { title: '播客创作', requiresAuth: true },
        },
        {
          path: 'podcast/:id',
          name: 'podcast-detail',
          component: () => import('@/views/podcast/PodcastDetailView.vue'),
          meta: { title: '播客详情' },
        },
        {
          path: 'disk',
          name: 'disk',
          component: () => import('@/views/disk/DiskView.vue'),
          meta: { title: '网盘', requiresAuth: true },
        },
        {
          path: 'download',
          name: 'download',
          component: () => import('@/views/download/DownloadCenterView.vue'),
          meta: { title: '下载中心', requiresAuth: true },
        },
        {
          path: 'disk/share/:token?',
          redirect: (to) => `/share/${to.params.token || ''}`,
        },
        {
          path: 'share/:token?',
          name: 'disk-share',
          component: () => import('@/views/disk/PublicShareView.vue'),
          meta: { title: '文件分享' },
        },
        {
          path: 'game',
          name: 'game-list',
          component: () => import('@/views/game/GameListView.vue'),
          meta: { title: '游戏中心' },
        },
        {
          path: 'game/:id',
          name: 'game-detail',
          component: () => import('@/views/game/GameDetailView.vue'),
          meta: { title: '游戏详情' },
        },
        {
          path: 'mall',
          name: 'mall-list',
          component: () => import('@/views/mall/MallListView.vue'),
          meta: { title: '周边商城' },
        },
        {
          path: 'mall/product/:id',
          name: 'mall-detail',
          component: () => import('@/views/mall/MallDetailView.vue'),
          meta: { title: '商品详情' },
        },
        {
          path: 'mall/cart',
          name: 'mall-cart',
          component: () => import('@/views/mall/MallCartView.vue'),
          meta: { title: '我的购物车', requiresAuth: true },
        },
        {
          path: 'mall/orders',
          name: 'mall-orders',
          component: () => import('@/views/mall/MallOrderListView.vue'),
          meta: { title: '我的商城订单', requiresAuth: true },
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
  scrollBehavior: (to, from, savedPosition) => {
    return savedPosition || { top: 0 };
  },
});

router.beforeEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} - PEMS` : 'PEMS';
  if (to.meta.requiresAuth && !useAuthStore().isLogin) {
    return { name: 'login', query: { redirect: to.fullPath } };
  }
});

export default router;
