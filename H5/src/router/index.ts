import { createRouter, createWebHistory } from 'vue-router';

import { useAuthStore } from '@/stores/auth';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/home' },
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { anonymous: true },
    },
    {
      path: '/register',
      name: 'register',
      component: () => import('@/views/RegisterView.vue'),
      meta: { anonymous: true },
    },
    {
      path: '/home',
      name: 'home',
      component: () => import('@/views/HomeView.vue'),
      // Core 的动态、论坛读接口匿名可访问，分享链接落地页不应强制登录
      meta: { tab: 'home', anonymous: true },
    },
    {
      path: '/search',
      name: 'search',
      component: () => import('@/views/SearchView.vue'),
      meta: { anonymous: true },
    },
    {
      path: '/feed/new',
      name: 'feed-new',
      component: () => import('@/views/FeedEditView.vue'),
    },
    {
      path: '/feed/:id',
      name: 'feed-detail',
      component: () => import('@/views/FeedDetailView.vue'),
      meta: { anonymous: true },
    },
    {
      path: '/forum',
      name: 'forum',
      component: () => import('@/views/ForumView.vue'),
      meta: { tab: 'forum', anonymous: true },
    },
    {
      path: '/forum/topic/new',
      name: 'topic-new',
      component: () => import('@/views/TopicEditView.vue'),
    },
    {
      path: '/forum/topic/:id',
      name: 'topic-detail',
      component: () => import('@/views/TopicDetailView.vue'),
      meta: { anonymous: true },
    },
    {
      path: '/forum/subscribed',
      name: 'forum-subscribed',
      component: () => import('@/views/SubscribedBoardsView.vue'),
    },
    {
      path: '/forum/favorites',
      name: 'forum-favorites',
      component: () => import('@/views/ForumFavoritesView.vue'),
    },
    // Core 的 Topic 是跨四类内容的话题聚合，与论坛「主题帖」无关，路由用 hashtag 前缀区分
    {
      // 圈子：列表匿名可读；「我的圈子」与加入/退出挂在登录闸后
      path: '/circles',
      name: 'circles',
      component: () => import('@/views/CircleListView.vue'),
      meta: { anonymous: true },
    },
    {
      path: '/circles/new',
      name: 'circle-new',
      component: () => import('@/views/CircleEditView.vue'),
    },
    {
      path: '/circles/:id/edit',
      name: 'circle-edit',
      component: () => import('@/views/CircleEditView.vue'),
    },
    {
      path: '/circles/:id',
      name: 'circle-detail',
      component: () => import('@/views/CircleDetailView.vue'),
      meta: { anonymous: true },
    },
    {
      path: '/hashtags',
      name: 'hashtags',
      component: () => import('@/views/HashtagListView.vue'),
      meta: { anonymous: true },
    },
    {
      path: '/hashtags/new',
      name: 'hashtag-new',
      component: () => import('@/views/HashtagEditView.vue'),
    },
    {
      path: '/hashtags/:id/edit',
      name: 'hashtag-edit',
      component: () => import('@/views/HashtagEditView.vue'),
    },
    {
      path: '/hashtags/:id',
      name: 'hashtag-detail',
      component: () => import('@/views/HashtagDetailView.vue'),
      meta: { anonymous: true },
    },
    {
      path: '/blog',
      name: 'blog',
      component: () => import('@/views/BlogListView.vue'),
      meta: { anonymous: true },
    },
    {
      path: '/blog/new',
      name: 'blog-new',
      component: () => import('@/views/BlogEditView.vue'),
    },
    {
      path: '/blog/:id/edit',
      name: 'blog-edit',
      component: () => import('@/views/BlogEditView.vue'),
    },
    {
      path: '/blog/:id',
      name: 'blog-detail',
      component: () => import('@/views/BlogDetailView.vue'),
      // Core 的草稿只有作者本人可读，详情页按登录态由后端判断可见性
      meta: { anonymous: true },
    },
    {
      path: '/video',
      name: 'video',
      component: () => import('@/views/VideoListView.vue'),
      meta: { anonymous: true },
    },
    {
      path: '/video/new',
      name: 'video-new',
      component: () => import('@/views/VideoEditView.vue'),
    },
    {
      path: '/video/:id/edit',
      name: 'video-edit',
      component: () => import('@/views/VideoEditView.vue'),
    },
    {
      path: '/video/:id',
      name: 'video-detail',
      component: () => import('@/views/VideoDetailView.vue'),
      // 草稿只有作者本人能读到，可见性由 Core 按登录态判定
      meta: { anonymous: true },
    },
    {
      path: '/podcast',
      name: 'podcast',
      component: () => import('@/views/PodcastListView.vue'),
      meta: { anonymous: true },
    },
    {
      path: '/podcast/mine',
      name: 'podcast-mine',
      component: () => import('@/views/PodcastMineView.vue'),
    },
    {
      path: '/podcast/new',
      name: 'podcast-new',
      component: () => import('@/views/PodcastEditView.vue'),
    },
    {
      path: '/podcast/:id/edit',
      name: 'podcast-edit',
      component: () => import('@/views/PodcastEditView.vue'),
    },
    {
      path: '/podcast/:id/episodes',
      name: 'podcast-episodes',
      component: () => import('@/views/PodcastEpisodesView.vue'),
    },
    {
      path: '/podcast/:id/episodes/new',
      name: 'podcast-episode-new',
      component: () => import('@/views/PodcastEpisodeEditView.vue'),
    },
    {
      path: '/podcast/:id/episodes/:episodeId/edit',
      name: 'podcast-episode-edit',
      component: () => import('@/views/PodcastEpisodeEditView.vue'),
    },
    {
      path: '/podcast/:id',
      name: 'podcast-detail',
      component: () => import('@/views/PodcastDetailView.vue'),
      // 未发布的专辑只有作者本人能读到，可见性由 Core 按登录态判定
      meta: { anonymous: true },
    },
    {
      path: '/member',
      name: 'member',
      component: () => import('@/views/MemberCenterView.vue'),
    },
    {
      path: '/member/flows',
      name: 'member-flows',
      component: () => import('@/views/MemberFlowListView.vue'),
    },
    {
      path: '/mall',
      name: 'mall',
      component: () => import('@/views/MallHomeView.vue'),
      meta: { anonymous: true },
    },
    {
      path: '/mall/products',
      name: 'mall-products',
      component: () => import('@/views/MallProductListView.vue'),
      meta: { anonymous: true },
    },
    {
      path: '/mall/product/:id',
      name: 'mall-product',
      component: () => import('@/views/MallProductDetailView.vue'),
      // 商品详情匿名可看，收藏/加购/下单再走登录闸
      meta: { anonymous: true },
    },
    {
      path: '/mall/favorites',
      name: 'mall-favorites',
      component: () => import('@/views/MallFavoriteView.vue'),
    },
    {
      path: '/mall/cart',
      name: 'mall-cart',
      component: () => import('@/views/MallCartView.vue'),
    },
    {
      path: '/mall/confirm',
      name: 'mall-confirm',
      component: () => import('@/views/MallOrderConfirmView.vue'),
    },
    {
      path: '/mall/addresses',
      name: 'mall-addresses',
      component: () => import('@/views/MallAddressListView.vue'),
    },
    {
      path: '/mall/orders',
      name: 'mall-orders',
      component: () => import('@/views/MallOrderListView.vue'),
    },
    {
      path: '/mall/order/:id',
      name: 'mall-order-detail',
      component: () => import('@/views/MallOrderDetailView.vue'),
    },
    {
      path: '/mall/after-sales',
      name: 'mall-after-sales',
      component: () => import('@/views/MallAfterSaleListView.vue'),
    },
    {
      path: '/mall/after-sale/:id',
      name: 'mall-after-sale-detail',
      component: () => import('@/views/MallAfterSaleDetailView.vue'),
    },
    {
      path: '/user/:userId',
      name: 'user-home',
      component: () => import('@/views/UserHomeView.vue'),
      meta: { anonymous: true },
    },
    {
      path: '/user/:userId/:type(following|followers)',
      name: 'user-follow-list',
      component: () => import('@/views/FollowListView.vue'),
      meta: { anonymous: true },
    },
    {
      path: '/profile',
      name: 'profile',
      component: () => import('@/views/ProfileView.vue'),
      meta: { tab: 'profile' },
    },
    {
      path: '/profile/edit',
      name: 'profile-edit',
      component: () => import('@/views/ProfileEditView.vue'),
    },
    {
      path: '/profile/security',
      name: 'profile-security',
      component: () => import('@/views/SecurityView.vue'),
    },
    {
      path: '/chat',
      name: 'chat',
      component: () => import('@/views/ChatView.vue'),
      meta: { tab: 'chat' },
    },
    {
      path: '/chat/:sessionId',
      name: 'chat-detail',
      component: () => import('@/views/ChatDetailView.vue'),
    },
    {
      path: '/chat/:sessionId/settings',
      name: 'chat-settings',
      component: () => import('@/views/ChatSettingsView.vue'),
    },
    {
      path: '/notifications',
      name: 'notifications',
      component: () => import('@/views/NotificationListView.vue'),
    },
    {
      path: '/social/find',
      name: 'social-find',
      component: () => import('@/views/FindFriendsView.vue'),
    },
    {
      path: '/social/friends',
      name: 'social-friends',
      component: () => import('@/views/FriendsView.vue'),
    },
    {
      path: '/social/requests',
      name: 'social-requests',
      component: () => import('@/views/FriendRequestsView.vue'),
    },
    {
      path: '/social/groups',
      name: 'social-groups',
      component: () => import('@/views/ContactGroupsView.vue'),
    },
    {
      path: '/social/blocks',
      name: 'social-blocks',
      component: () => import('@/views/BlockedUsersView.vue'),
    },
    {
      path: '/me/:kind(likes|favorites|history)',
      name: 'me-activity',
      component: () => import('@/views/ActivityListView.vue'),
    },
    {
      path: '/me/favorite-folders',
      name: 'favorite-folders',
      component: () => import('@/views/FavoriteFoldersView.vue'),
    },
    {
      path: '/me/favorite-folders/:id',
      name: 'favorite-folder-detail',
      component: () => import('@/views/FavoriteFolderDetailView.vue'),
    },
    {
      path: '/me/replies',
      name: 'me-replies',
      component: () => import('@/views/MyReplyListView.vue'),
    },
    {
      path: '/me/drafts',
      name: 'me-drafts',
      component: () => import('@/views/MyDraftListView.vue'),
    },
    {
      path: '/disk',
      name: 'disk',
      component: () => import('@/views/DiskView.vue'),
    },
    {
      // 分享提取对收件人开放，匿名可看；能否下载由 Core 按 token 判定
      path: '/disk/share/:token?',
      name: 'disk-share',
      component: () => import('@/views/DiskShareView.vue'),
      meta: { anonymous: true },
    },
    {
      path: '/disk/recycle',
      name: 'disk-recycle',
      component: () => import('@/views/DiskRecycleView.vue'),
    },
    {
      path: '/disk/shares',
      name: 'disk-shares',
      component: () => import('@/views/DiskSharesView.vue'),
    },
    { path: '/:pathMatch(.*)*', redirect: '/home' },
  ],
});

router.beforeEach((to) => {
  const auth = useAuthStore();
  if (!to.meta.anonymous && !auth.isLogin) {
    return { name: 'login', query: { redirect: to.fullPath } };
  }
  // 注册成功即已登录，已登录再停在登录/注册页没有意义
  if ((to.name === 'login' || to.name === 'register') && auth.isLogin) {
    return { name: 'home' };
  }
  return true;
});

export default router;
