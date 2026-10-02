import type { Component } from 'vue';
import type { RouteRecordRaw } from 'vue-router';

import {
  Bell,
  ChatDotRound,
  ChatLineSquare,
  Coin,
  Compass,
  Film,
  FolderOpened,
  Headset,
  Reading,
  Search,
  ShoppingBag,
  Trophy,
  User,
} from '@element-plus/icons-vue';

export interface NavEntry {
  /** 路由 name：导航高亮与 router.push 都用它 */
  name: string;
  label: string;
  icon: Component;
  path: string;
  component: NonNullable<RouteRecordRaw['component']>;
}

/**
 * 侧边栏主导航的唯一来源：NavRail 与 router 都从这里生成，
 * 新增主页只改这一处，避免两份清单漂移。
 */
export const NAV_ENTRIES: NavEntry[] = [
  { name: 'messages', label: '消息', icon: ChatDotRound, path: 'messages', component: () => import('@/views/MessagesView.vue') },
  { name: 'contacts', label: '联系人', icon: User, path: 'contacts', component: () => import('@/views/ContactsView.vue') },
  { name: 'dynamic', label: '动态', icon: Compass, path: 'dynamic', component: () => import('@/views/DynamicView.vue') },
  { name: 'player', label: '播放器', icon: Headset, path: 'player', component: () => import('@/views/PodcastListView.vue') },
  { name: 'videos', label: '视频', icon: Film, path: 'videos', component: () => import('@/views/VideoListView.vue') },
  { name: 'blog', label: '博客', icon: Reading, path: 'blog', component: () => import('@/views/BlogListView.vue') },
  { name: 'forum', label: '论坛', icon: ChatLineSquare, path: 'forum', component: () => import('@/views/ForumHomeView.vue') },
  { name: 'disk', label: '网盘', icon: FolderOpened, path: 'disk', component: () => import('@/views/DiskView.vue') },
  { name: 'member', label: '会员', icon: Coin, path: 'member', component: () => import('@/views/MemberView.vue') },
  { name: 'mall', label: '商城', icon: ShoppingBag, path: 'mall', component: () => import('@/views/MallListView.vue') },
  { name: 'game', label: '游戏', icon: Trophy, path: 'game', component: () => import('@/views/GameListView.vue') },
  { name: 'notifications', label: '通知', icon: Bell, path: 'notifications', component: () => import('@/views/NotificationView.vue') },
  { name: 'search', label: '搜索', icon: Search, path: 'search', component: () => import('@/views/SearchView.vue') },
];

export const navRoutes: RouteRecordRaw[] = NAV_ENTRIES.map(
  (entry): RouteRecordRaw => ({
    path: entry.path,
    name: entry.name,
    component: entry.component,
    meta: { title: entry.label },
  }),
);
