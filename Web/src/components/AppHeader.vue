<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import {
  Aim,
  ArrowRight,
  BellFilled,
  ChatDotRound,
  Clock,
  Download,
  EditPen,
  Film,
  FolderOpened,
  Goods,
  Headset,
  House,
  Medal,
  Moon,
  Reading,
  Search,
  ShoppingCart,
  Star,
  Sunny,
  SwitchButton,
  Ticket,
  Trophy,
  Upload,
  User,
  UserFilled,
  VideoCameraFilled,
} from '@element-plus/icons-vue';

import FavPanel from '@/components/FavPanel.vue';
import MessagePanel from '@/components/MessagePanel.vue';
import DynamicPanel from '@/components/DynamicPanel.vue';
import HistoryPanel from '@/components/HistoryPanel.vue';
import LoginDialog from '@/components/LoginDialog.vue';
import {
  clearSearchHistory,
  getHotSearch,
  getSearchHistory,
  getSearchSuggestions,
} from '@/api/modules/search';
import { getReceivedRequests } from '@/api/modules/social';
import { getUnreadCount } from '@/api/modules/notification';
import { useAppStore } from '@/stores/app';
import { useAuthStore } from '@/stores/auth';
import { DEFAULT_AVATAR } from '@/constants/avatar';
import { SEARCH_HISTORY_KEY } from '@/utils/userCache';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const appStore = useAppStore();

const keyword = ref(typeof route.query.kw === 'string' ? route.query.kw : '');
const loginVisible = ref(false);
const pendingRequests = ref(0);
const unreadNotificationCount = ref(0);

async function loadPendingRequests() {
  if (!auth.isLogin) {
    pendingRequests.value = 0;
    return;
  }
  try {
    const list = await getReceivedRequests();
    pendingRequests.value = list.filter((item) => item.status === 0).length;
  } catch {
    pendingRequests.value = 0;
  }
}

async function loadUnreadCount() {
  if (!auth.isLogin) {
    unreadNotificationCount.value = 0;
    return;
  }
  try {
    unreadNotificationCount.value = await getUnreadCount();
  } catch {
    unreadNotificationCount.value = 0;
  }
}

async function loadBadges() {
  await Promise.all([loadPendingRequests(), loadUnreadCount()]);
}

watch([() => auth.isLogin, () => route.fullPath], () => void loadBadges(), { immediate: true });

// 页面在后台停留期间服务端已产生新消息，切回前台时路由不变、watch 不触发，
// 角标会停在离开时的数字，必须主动补拉一次。
function handleVisibilityChange() {
  if (document.visibilityState === 'visible') {
    void loadBadges();
  }
}


watch(
  () => route.query.kw,
  (kw) => {
    keyword.value = typeof kw === 'string' ? kw : '';
  },
);

const navItems = [
  { name: '首页', icon: House, to: '/' },
  { name: '动态', icon: Sunny, to: '/dynamic' },
  { name: '视频', icon: VideoCameraFilled, to: '/video' },
  { name: '游戏', icon: Trophy, to: '/game' },
  { name: '周边商城', icon: Goods, to: '/mall' },
  { name: '论坛', icon: Reading, to: '/forum' },
  { name: '博客', icon: EditPen, to: '/blog' },
  { name: '小说', icon: Reading, to: '/literature' },
  { name: '素材', icon: FolderOpened, to: '/creative-assets' },
  { name: '播客', icon: Headset, to: '/podcast' },
];

interface QuickEntry {
  name: string;
  icon: object;
  to?: string;
}

const quickEntries: QuickEntry[] = [
  { name: '通知', icon: BellFilled, to: '/message' },
  { name: '聊天', icon: ChatDotRound, to: '/chat' },
  { name: 'AI 助手', icon: Aim, to: '/ai' },
  { name: '动态', icon: Sunny, to: '/dynamic' },
  { name: '收藏', icon: Star, to: '/favorites' },
  { name: '历史', icon: Clock, to: '/history' },
  { name: '购物车', icon: ShoppingCart, to: '/mall/cart' },
  { name: '创作中心', icon: EditPen, to: '/creator' },
];

function requireLogin() {
  ElMessage.warning('请先登录');
  loginVisible.value = true;
}

function goEntry(entry: QuickEntry) {
  if (!entry.to) return;
  if (!auth.isLogin && entry.to !== '/dynamic') {
    requireLogin();
    return;
  }
  router.push(entry.to);
}

function handleNav(item: { name: string; to: string }) {
  router.push(item.to);
}

/** 点击投稿按钮直接跳转到博客编辑页（/blog/edit） */
function handleUpload() {
  if (!auth.isLogin) {
    requireLogin();
    return;
  }
  router.push('/blog/edit');
}

/** 悬浮投稿菜单跳转 */
function goUploadPath(path: string) {
  if (!auth.isLogin) {
    requireLogin();
    return;
  }
  router.push(path);
}

function goHot() {
  router.push({ name: 'home', query: { cat: 'hot' } });
}

// ---------------- 搜索框浮层、历史、热搜与联想 ----------------
const searchContainerRef = ref<HTMLElement | null>(null);
const searchInputRef = ref<HTMLInputElement | null>(null);
const searchOpen = ref(false);
const searchHistories = ref<string[]>([]);

function loadSearchHistories() {
  try {
    const raw = localStorage.getItem(SEARCH_HISTORY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        searchHistories.value = parsed.filter(Boolean).slice(0, 15);
      }
    }
  } catch {
    searchHistories.value = [];
  }
}

function saveSearchHistory(kw: string) {
  const trimmed = kw.trim();
  if (!trimmed) return;
  const list = [trimmed, ...searchHistories.value.filter((item) => item !== trimmed)].slice(0, 15);
  searchHistories.value = list;
  try {
    localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(list));
  } catch {}
}

async function handleClearHistory() {
  searchHistories.value = [];
  try {
    localStorage.removeItem(SEARCH_HISTORY_KEY);
  } catch {}
  if (auth.isLogin) {
    try {
      await clearSearchHistory();
    } catch {}
  }
}

interface HotItem {
  keyword: string;
  tag?: 'new' | 'hot' | 'chart';
}

// 通用热搜推荐词
const defaultHotSearch: HotItem[] = [
  { keyword: 'Vue 3 + .NET 10 全栈开发', tag: 'new' },
  { keyword: 'PEMS 社区新动态', tag: 'hot' },
  { keyword: '数字内容与微前端架构' },
  { keyword: '二次元看板娘动画实践', tag: 'hot' },
  { keyword: '高质量播客与音视频分享' },
  { keyword: '云盘高并发分块上传设计' },
  { keyword: '论坛实时弹幕与互动' },
  { keyword: '开源博客系统演进' },
  { keyword: '暗黑模式与主题配色' },
  { keyword: '轻量化即时通讯方案' },
];

const hotSearchList = ref<HotItem[]>([]);

const displayHotSearch = computed<HotItem[]>(() => {
  if (hotSearchList.value.length > 0) {
    return hotSearchList.value.slice(0, 10);
  }
  return defaultHotSearch;
});

// 联想词建议
const searchSuggestions = ref<string[]>([]);
let suggestTimer: number | undefined;

function handleSearchFocus() {
  searchOpen.value = true;
  loadSearchHistories();
  if (keyword.value.trim()) {
    handleSearchInput();
  }
}

function handleSearchInput() {
  const kw = keyword.value.trim();
  if (!kw) {
    searchSuggestions.value = [];
    return;
  }
  window.clearTimeout(suggestTimer);
  suggestTimer = window.setTimeout(async () => {
    try {
      const list = await getSearchSuggestions(kw, 8);
      searchSuggestions.value = list;
    } catch {
      searchSuggestions.value = [];
    }
  }, 200);
}

function highlightKeyword(text: string, kw: string) {
  if (!kw) return text;
  const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(escaped, 'gi'), '<span class="suggest-highlight">$&</span>');
}

function doSearch(targetKw?: string) {
  const kw = (typeof targetKw === 'string' ? targetKw : keyword.value).trim();
  searchOpen.value = false;
  if (kw) {
    keyword.value = kw;
    saveSearchHistory(kw);
  }
  router.push({ path: '/search', query: kw ? { kw } : {} });
}

function handleClickOutside(e: MouseEvent | PointerEvent) {
  if (searchContainerRef.value && !searchContainerRef.value.contains(e.target as Node)) {
    searchOpen.value = false;
  }
}

async function handleLogout() {
  await auth.logout();
  ElMessage.success('已退出登录');
  router.push({ name: 'home' });
}

function openLogin() {
  loginVisible.value = true;
}

const userAvatar = computed(() => {
  return auth.displayAvatar;
});

function handleAvatarError(e: Event) {
  (e.target as HTMLImageElement).src = DEFAULT_AVATAR;
}

function goSpace() {
  if (auth.userId) {
    router.push(`/space/${auth.userId}`);
  } else {
    ElMessage.warning('用户信息缺失，请重新登录');
  }
}

watch(
  () => auth.isLogin,
  (isLogin) => {
    if (isLogin) {
      void auth.fetchUserInfo();
    }
  },
  { immediate: true },
);

watch(
  () => route.query.login,
  (val) => {
    if (val !== undefined && val !== null) {
      loginVisible.value = true;
    }
  },
  { immediate: true },
);

// 搜索框提示词轮换
const placeholder = ref('');
let timer: number | undefined;

onMounted(() => {
  loadSearchHistories();
  document.addEventListener('pointerdown', handleClickOutside);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('online', handleVisibilityChange);

  void getHotSearch(10)
    .then((words) => {
      if (words && words.length) {
        hotSearchList.value = words.map((item, index) => {
          let tag: 'new' | 'hot' | 'chart' | undefined = undefined;
          if (index === 0) tag = 'new';
          else if (index === 1 || index === 6) tag = 'hot';
          else if (index === 3 || index === 4) tag = 'chart';
          return { keyword: item.keyword, tag };
        });
      }
      const keywords = (words || []).map((item) => item.keyword).filter(Boolean);
      if (!keywords.length) {
        placeholder.value = defaultHotSearch[0]?.keyword ?? '三角洲';
        return;
      }
      let index = 0;
      placeholder.value = keywords[0] ?? '三角洲';
      timer = window.setInterval(() => {
        index = (index + 1) % keywords.length;
        placeholder.value = keywords[index] ?? '三角洲';
      }, 4000);
    })
    .catch(() => {
      placeholder.value = defaultHotSearch[0]?.keyword ?? '三角洲';
    });
});

onBeforeUnmount(() => {
  window.clearInterval(timer);
  window.clearTimeout(suggestTimer);
  document.removeEventListener('pointerdown', handleClickOutside);
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  window.removeEventListener('online', handleVisibilityChange);
});
</script>

<template>
  <header class="app-header">
    <div class="header-inner">
      <div class="left">
        <router-link to="/" class="logo" title="PEMS 综合内容社区">
          <span class="logo-badge">PEMS</span>
        </router-link>
        <nav class="nav-items">
          <router-link
            v-for="item in navItems"
            :key="item.name"
            :to="item.to"
            class="nav-item"
            :class="{ 'is-active': route.path === item.to }"
          >
            <el-icon :size="15"><component :is="item.icon" /></el-icon>
            <span>{{ item.name }}</span>
          </router-link>
        </nav>
      </div>

      <!-- 搜索框容器及下拉卡片（对照参考图像素级对齐） -->
      <div ref="searchContainerRef" class="search-container">
        <div class="search-box" :class="{ 'is-focused': searchOpen }">
          <input
            ref="searchInputRef"
            v-model="keyword"
            type="text"
            :placeholder="placeholder"
            @focus="handleSearchFocus"
            @input="handleSearchInput"
            @keyup.enter="doSearch(keyword)"
          />
          <button type="button" class="search-btn" title="搜索" @click="doSearch(keyword)">
            <el-icon :size="17"><Search /></el-icon>
          </button>
        </div>

        <!-- 搜索下拉面板 -->
        <div v-show="searchOpen" class="search-panel">
          <!-- 1. 无输入：展示搜索历史 + 热门搜索 -->
          <template v-if="!keyword.trim()">
            <!-- 搜索历史 -->
            <div v-if="searchHistories.length" class="history-section">
              <div class="section-header">
                <span class="section-title">搜索历史</span>
                <button type="button" class="clear-btn" @click="handleClearHistory">清空</button>
              </div>
              <div class="history-tags">
                <div
                  v-for="(hist, idx) in searchHistories"
                  :key="idx"
                  class="history-tag"
                  :title="hist"
                  @click="doSearch(hist)"
                >
                  <span class="tag-text">{{ hist }}</span>
                </div>
              </div>
            </div>

            <!-- 热门搜索 -->
            <div class="hot-section">
              <div class="section-header">
                <span class="section-title">热门搜索</span>
              </div>
              <div class="hot-grid">
                <div
                  v-for="(item, index) in displayHotSearch"
                  :key="index"
                  class="hot-item"
                  @click="doSearch(item.keyword)"
                >
                  <span class="hot-rank" :class="{ 'top-three': index < 3 }">{{ index + 1 }}</span>
                  <span class="hot-title" :title="item.keyword">{{ item.keyword }}</span>
                  <span v-if="item.tag === 'new'" class="hot-badge badge-new">新</span>
                  <span v-else-if="item.tag === 'hot'" class="hot-badge badge-hot">热</span>
                  <span v-else-if="item.tag === 'chart'" class="hot-badge badge-chart">
                    <svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor">
                      <rect x="2" y="9" width="3" height="6" rx="0.5" />
                      <rect x="6.5" y="4" width="3" height="11" rx="0.5" />
                      <rect x="11" y="7" width="3" height="8" rx="0.5" />
                    </svg>
                  </span>
                </div>
              </div>
            </div>
          </template>

          <!-- 2. 有输入：展示实时联想词建议 -->
          <template v-else>
            <div class="suggestions-list">
              <div
                v-for="(sug, index) in searchSuggestions"
                :key="index"
                class="suggestion-item"
                @click="doSearch(sug)"
              >
                <el-icon class="sug-icon"><Search /></el-icon>
                <span class="sug-text" v-html="highlightKeyword(sug, keyword)"></span>
              </div>
              <div v-if="!searchSuggestions.length" class="empty-suggestions" @click="doSearch(keyword)">
                <el-icon class="sug-icon"><Search /></el-icon>
                <span>搜索 "<strong>{{ keyword }}</strong>"</span>
              </div>
            </div>
          </template>
        </div>
      </div>

      <div class="right">
        <!-- 登录状态头像浮层（对齐B站设计） / 未登录状态登录按钮 -->
        <el-popover
          v-if="auth.isLogin"
          trigger="hover"
          placement="bottom"
          :width="290"
          :offset="16"
          :show-arrow="false"
          :hide-after="180"
          popper-class="bili-user-card-popover"
        >
          <template #reference>
            <div class="header-avatar-trigger" :title="auth.displayName" @click="goSpace">
              <img
                :src="userAvatar"
                class="header-avatar-img"
                :alt="auth.displayName"
                @error="handleAvatarError"
              />
              <span v-if="auth.isVip" class="mini-vip-badge" title="大会员">大</span>
            </div>
          </template>

          <div class="user-popover-card">
            <!-- 顶部凸出半截的大头像与大会员标 -->
            <div class="card-avatar-wrap" @click="goSpace">
              <img
                :src="userAvatar"
                class="card-avatar-img"
                :alt="auth.displayName"
                @error="handleAvatarError"
              />
              <span v-if="auth.isVip" class="vip-circle-badge" title="大会员">大</span>
            </div>

            <!-- 用户昵称 -->
            <div class="card-nickname" :class="{ 'is-vip': auth.isVip }" :title="auth.displayName" @click="goSpace">
              {{ auth.displayName }}
            </div>

            <!-- 专属标签徽章（年度超大会员、LV6） -->
            <div class="card-badges">
              <span v-if="auth.isVip" class="vip-name-tag">{{ auth.vipType || '年度超大会员' }}</span>
              <span class="level-tag">LV{{ auth.growthLevel || 1 }}</span>
            </div>

            <!-- 硬币与 B 币 -->
            <div class="card-coins">
              <span class="coin-item">
                硬币: <strong class="coin-num">{{ auth.coins }}</strong>
              </span>
              <span class="coin-item">
                B币: <strong class="coin-num">{{ auth.bCoins }}</strong>
              </span>
            </div>

            <!-- 统计数字（关注 / 粉丝 / 动态） -->
            <div class="card-stats">
              <div class="stat-col" @click="router.push('/friends')">
                <span class="stat-val">{{ auth.followingCount }}</span>
                <span class="stat-title">关注</span>
              </div>
              <div class="stat-col" @click="router.push('/friends')">
                <span class="stat-val">{{ auth.followerCount }}</span>
                <span class="stat-title">粉丝</span>
              </div>
              <div class="stat-col" @click="router.push('/dynamic')">
                <span class="stat-val">{{ auth.dynamicCount }}</span>
                <span class="stat-title">动态</span>
              </div>
            </div>

            <!-- 菜单列表项 -->
            <div class="card-menu-list">
              <div class="menu-action-item" @click="goSpace">
                <el-icon class="action-icon"><User /></el-icon>
                <span class="action-label">个人空间</span>
                <el-icon class="action-arrow"><ArrowRight /></el-icon>
              </div>
              <div class="menu-action-item" @click="router.push('/friends')">
                <el-icon class="action-icon"><UserFilled /></el-icon>
                <span class="action-label">我的好友</span>
                <el-icon class="action-arrow"><ArrowRight /></el-icon>
              </div>
              <div class="menu-action-item" @click="router.push('/vip')">
                <el-icon class="action-icon"><Medal /></el-icon>
                <span class="action-label">会员中心</span>
                <el-icon class="action-arrow"><ArrowRight /></el-icon>
              </div>
              <div class="menu-action-item" @click="router.push('/mall/orders')">
                <el-icon class="action-icon"><Goods /></el-icon>
                <span class="action-label">商城订单</span>
                <el-icon class="action-arrow"><ArrowRight /></el-icon>
              </div>
              <div class="menu-action-item" @click="router.push('/disk')">
                <el-icon class="action-icon"><FolderOpened /></el-icon>
                <span class="action-label">我的网盘</span>
                <el-icon class="action-arrow"><ArrowRight /></el-icon>
              </div>
              <div class="menu-action-item" @click="router.push('/download')">
                <el-icon class="action-icon"><Download /></el-icon>
                <span class="action-label">下载中心</span>
                <el-icon class="action-arrow"><ArrowRight /></el-icon>
              </div>
              <div class="menu-action-item" @click="router.push('/creator')">
                <el-icon class="action-icon"><VideoCameraFilled /></el-icon>
                <span class="action-label">创作中心</span>
                <el-icon class="action-arrow"><ArrowRight /></el-icon>
              </div>

              <div class="card-menu-divider"></div>

              <div class="menu-action-item" @click="appStore.toggleDark()">
                <el-icon class="action-icon"><Moon v-if="appStore.isDark" /><Sunny v-else /></el-icon>
                <span class="action-label">主题：{{ appStore.isDark ? '深色' : '浅色' }}</span>
                <el-icon class="action-arrow"><ArrowRight /></el-icon>
              </div>
              <div class="menu-action-item logout" @click="handleLogout">
                <el-icon class="action-icon"><SwitchButton /></el-icon>
                <span class="action-label">退出登录</span>
              </div>
            </div>
          </div>
        </el-popover>
        <button v-else type="button" class="login-btn" @click="openLogin">登录</button>

        <!-- 6大核心快捷入口（消息、动态、收藏、历史配备高保真悬浮浮层） -->
        <nav class="quick-entries">
          <template v-for="entry in quickEntries" :key="entry.name">
            <!-- 1. 消息悬浮浮层 -->
            <el-popover
              v-if="entry.name === '消息'"
              trigger="hover"
              placement="bottom"
              :width="140"
              :offset="12"
              :show-arrow="false"
              :hide-after="150"
              popper-class="bili-entry-popover"
            >
              <template #reference>
                <button type="button" class="entry-item" :title="entry.name" @click="goEntry(entry)">
                  <span
                    v-if="entry.name === '消息' && (unreadNotificationCount > 0 || pendingRequests > 0)"
                    class="entry-badge"
                  >
                    {{ (unreadNotificationCount + pendingRequests) > 99 ? '99+' : (unreadNotificationCount + pendingRequests) }}
                  </span>
                  <el-icon :size="19"><component :is="entry.icon" /></el-icon>
                  <span>{{ entry.name }}</span>
                </button>
              </template>
              <MessagePanel />
            </el-popover>

            <!-- 2. 动态悬浮浮层 -->
            <el-popover
              v-else-if="entry.name === '动态'"
              trigger="hover"
              placement="bottom"
              :width="370"
              :offset="12"
              :show-arrow="false"
              :hide-after="150"
              popper-class="bili-entry-popover"
            >
              <template #reference>
                <button type="button" class="entry-item" :title="entry.name" @click="goEntry(entry)">
                  <el-icon :size="19"><component :is="entry.icon" /></el-icon>
                  <span>{{ entry.name }}</span>
                </button>
              </template>
              <DynamicPanel />
            </el-popover>

            <!-- 3. 收藏悬浮浮层 -->
            <el-popover
              v-else-if="entry.name === '收藏'"
              trigger="hover"
              placement="bottom"
              :width="530"
              :offset="12"
              :show-arrow="false"
              :hide-after="150"
              popper-class="bili-entry-popover"
            >
              <template #reference>
                <button type="button" class="entry-item" :title="entry.name" @click="goEntry(entry)">
                  <el-icon :size="19"><component :is="entry.icon" /></el-icon>
                  <span>{{ entry.name }}</span>
                </button>
              </template>
              <FavPanel />
            </el-popover>

            <!-- 4. 历史悬浮浮层 -->
            <el-popover
              v-else-if="entry.name === '历史'"
              trigger="hover"
              placement="bottom"
              :width="360"
              :offset="12"
              :show-arrow="false"
              :hide-after="150"
              popper-class="bili-entry-popover"
            >
              <template #reference>
                <button type="button" class="entry-item" :title="entry.name" @click="goEntry(entry)">
                  <el-icon :size="19"><component :is="entry.icon" /></el-icon>
                  <span>{{ entry.name }}</span>
                </button>
              </template>
              <HistoryPanel />
            </el-popover>

            <!-- 5. 其他快捷项（大会员、创作中心） -->
            <button v-else type="button" class="entry-item" :title="entry.name" @click="goEntry(entry)">
              <el-icon :size="19"><component :is="entry.icon" /></el-icon>
              <span>{{ entry.name }}</span>
            </button>
          </template>
        </nav>

        <!-- 最右侧亮粉色投稿大按钮（悬浮弹出快捷通道，点击跳转博客编辑页） -->
        <el-popover
          trigger="hover"
          placement="bottom-end"
          :width="210"
          :offset="12"
          :show-arrow="false"
          :hide-after="150"
          popper-class="bili-upload-popover"
        >
          <template #reference>
            <button type="button" class="upload-btn" @click="handleUpload">
              <el-icon :size="16"><Upload /></el-icon>
              <span>投稿</span>
            </button>
          </template>

          <div class="upload-popover-card">
            <!-- 1. 专栏投稿 -->
            <div class="upload-shortcut-item" @click="goUploadPath('/blog/edit')">
              <div class="shortcut-icon-box">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="12" y1="21" x2="12" y2="16" />
                  <polyline points="9 18 12 15 15 18" />
                </svg>
              </div>
              <span class="shortcut-label">专栏投稿</span>
            </div>

            <!-- 2. 视频投稿 -->
            <div class="upload-shortcut-item" @click="goUploadPath('/video/edit')">
              <div class="shortcut-icon-box">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="2" y="4" width="20" height="15" rx="3" />
                  <polygon points="10 8 16 11.5 10 15" fill="currentColor" stroke="none" />
                  <line x1="12" y1="21" x2="12" y2="16" />
                  <polyline points="9 18 12 15 15 18" />
                </svg>
              </div>
              <span class="shortcut-label">视频投稿</span>
            </div>

            <!-- 3. 播客创建 -->
            <div class="upload-shortcut-item" @click="goUploadPath('/podcast/edit')">
              <div class="shortcut-icon-box">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
                  <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
                </svg>
              </div>
              <span class="shortcut-label">播客专栏</span>
            </div>

            <!-- 4. 投稿管理 -->
            <div class="upload-shortcut-item" @click="goUploadPath('/creator')">
              <div class="shortcut-icon-box">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="2" y="4" width="20" height="15" rx="3" />
                  <circle cx="12" cy="11.5" r="2.5" />
                  <line x1="12" y1="7" x2="12" y2="8.5" />
                  <line x1="12" y1="14.5" x2="12" y2="16" />
                  <line x1="7.5" y1="11.5" x2="9" y2="11.5" />
                  <line x1="15" y1="11.5" x2="16.5" y2="11.5" />
                </svg>
              </div>
              <span class="shortcut-label">作品管理</span>
            </div>
          </div>
        </el-popover>
      </div>
    </div>
    <LoginDialog v-model="loginVisible" />
  </header>
</template>

<style scoped>
.app-header {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 100;
  height: 64px;
  background: var(--bg-card);
  color: var(--text-primary);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  transition: background 0.3s cubic-bezier(0.4, 0, 0.2, 1),
              box-shadow 0.3s cubic-bezier(0.4, 0, 0.2, 1),
              color 0.3s ease;
}

.header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  height: 100%;
  padding: 0 24px;
  box-sizing: border-box;
  gap: 16px;
}

.left {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  min-width: 0;
}

.logo {
  display: flex;
  align-items: center;
  text-decoration: none;
  color: inherit;
  flex-shrink: 0;
  margin-right: 8px;
}

.logo-badge {
  font-size: 20px;
  font-weight: 800;
  letter-spacing: 1.5px;
  background: linear-gradient(135deg, #00aeec 0%, #0077fa 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  user-select: none;
}


.nav-items {
  display: flex;
  align-items: center;
  gap: 2px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 9px;
  border: none;
  background: transparent;
  border-radius: 6px;
  font-size: 13px;
  color: inherit;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s ease;
}

.nav-item:hover {
  background: var(--hover-mask);
}


.search-container {
  position: relative;
  flex: 1 1 360px;
  max-width: 640px;
  min-width: 200px;
  margin: 0 24px;
}

.search-box {
  display: flex;
  align-items: center;
  width: 100%;
  height: 40px;
  padding: 0 6px 0 16px;
  background: #f1f2f3;
  border: 1px solid transparent;
  border-radius: 8px;
  text-shadow: none;
  box-sizing: border-box;
  transition: all 0.2s ease;
}

.search-box.is-focused {
  background: #ffffff;
  border-color: #00aeec;
  box-shadow: 0 0 0 1px #00aeec;
}


/* 搜索下拉面板（对照参考图像素级对齐） */
.search-panel {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  background: #ffffff;
  border-radius: 10px;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.15);
  padding: 16px 18px 14px;
  z-index: 200;
  color: #18191c;
  text-shadow: none;
  animation: panelSlideDown 0.15s ease-out;
}

@keyframes panelSlideDown {
  from {
    opacity: 0;
    transform: translateY(-6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: #18191c;
  line-height: 1.2;
}

.clear-btn {
  border: none;
  background: transparent;
  font-size: 12px;
  color: #9499a0;
  cursor: pointer;
  padding: 0;
  transition: color 0.15s;
}

.clear-btn:hover {
  color: #00aeec;
}

/* 历史药丸标签流式换行 */
.history-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 10px;
  margin-bottom: 16px;
  max-height: 110px;
  overflow-y: auto;
}

.history-tag {
  display: inline-flex;
  align-items: center;
  height: 28px;
  padding: 0 12px;
  background: #f6f7f8;
  border-radius: 4px;
  font-size: 12px;
  color: #18191c;
  cursor: pointer;
  max-width: 140px;
  box-sizing: border-box;
  transition: background 0.15s, color 0.15s;
}

.history-tag:hover {
  background: #e3e5e7;
  color: #00aeec;
}

.tag-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 热搜双列 */
.hot-section {
  margin-top: 4px;
}

.hot-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  column-gap: 16px;
  row-gap: 4px;
}

.hot-item {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 32px;
  padding: 0 8px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.15s;
}

.hot-item:hover {
  background: #f6f7f8;
}

.hot-item:hover .hot-title {
  color: #00aeec;
}

.hot-rank {
  font-size: 13px;
  font-weight: 500;
  color: #9499a0;
  min-width: 16px;
  text-align: center;
}

.hot-rank.top-three {
  font-weight: 700;
  color: #18191c;
}

.hot-title {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  color: #18191c;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: color 0.15s;
}

.hot-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 16px;
  padding: 0 3px;
  font-size: 10px;
  font-weight: 500;
  border-radius: 2px;
  color: #ffffff;
  line-height: 1;
  flex-shrink: 0;
}

.badge-new {
  background: #ff7f24;
}

.badge-hot {
  background: #ff4d4f;
}

.badge-chart {
  background: #e54d80;
  padding: 0 2px;
}

/* 联想词列表 */
.suggestions-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.suggestion-item,
.empty-suggestions {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 36px;
  padding: 0 10px;
  border-radius: 6px;
  font-size: 13px;
  color: #18191c;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.suggestion-item:hover,
.empty-suggestions:hover {
  background: #f6f7f8;
  color: #00aeec;
}

.sug-icon {
  font-size: 14px;
  color: #9499a0;
}

:deep(.suggest-highlight) {
  color: #f25d8e;
  font-weight: 600;
}

/* 投稿快捷菜单卡片（对照参考图，精致紧凑） */
.upload-popover-card {
  display: flex;
  align-items: center;
  justify-content: space-around;
  padding: 6px 4px 4px;
  background: #ffffff;
}

.upload-shortcut-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 4px 6px;
  border-radius: 6px;
  cursor: pointer;
  color: #18191c;
  transition: all 0.15s ease;
}

.upload-shortcut-item:hover {
  background: #f6f7f8;
  color: #fb7299;
}

.shortcut-icon-box {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #61666d;
  transition: color 0.15s, transform 0.15s;
}

.upload-shortcut-item:hover .shortcut-icon-box {
  color: #fb7299;
  transform: translateY(-1px);
}

.shortcut-label {
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
}

.search-box input {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: none;
  outline: none;
  background: transparent;
  font-size: 14px;
  color: var(--el-text-color-primary);
}

.search-box input::placeholder {
  color: var(--el-text-color-placeholder);
}

.search-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--el-text-color-regular);
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.15s ease;
}

.search-btn:hover {
  background: rgba(0, 0, 0, 0.06);
  color: var(--el-color-primary);
}

.right {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

.quick-entries {
  display: flex;
  align-items: center;
  gap: 4px;
}

.entry-item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 4px 8px;
  border: none;
  background: transparent;
  border-radius: 6px;
  font-size: 12px;
  color: inherit;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s ease;
}

.entry-item:hover {
  background: var(--hover-mask);
}

.entry-badge {
  position: absolute;
  top: 1px;
  right: 6px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 8px;
  background: #fb7299;
  color: #ffffff;
  font-size: 10px;
  font-weight: 700;
  line-height: 16px;
  text-align: center;
  z-index: 2;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
  user-select: none;
  box-sizing: border-box;
}


.fav-wrap {
  position: relative;
}

.fav-dropdown {
  position: absolute;
  top: 100%;
  right: 0;
  z-index: 110;
  padding-top: 6px;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.15s ease;
}

.fav-wrap:hover .fav-dropdown {
  opacity: 1;
  visibility: visible;
}

.menu-text {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.menu-count {
  min-width: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: var(--el-color-danger);
  font-size: 11px;
  font-style: normal;
  line-height: 18px;
  color: #fff;
  text-align: center;
}

.upload-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 36px;
  padding: 0 16px;
  border: none;
  border-radius: 8px;
  background: #fb7299;
  color: #fff;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.2s ease;
}

.upload-btn:hover {
  background: #e26189;
}

.login-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 36px;
  padding: 0 18px;
  border: 1px solid #00aeec;
  border-radius: 8px;
  background: #00aeec;
  color: #fff;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.2s ease;
}

.login-btn:hover {
  background: #009cd6;
  border-color: #009cd6;
}

.header-avatar-trigger {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  cursor: pointer;
  position: relative;
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
  flex-shrink: 0;
}

.header-avatar-trigger:hover {
  transform: scale(1.12);
}

.header-avatar-img {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  object-fit: cover;
  border: 1.5px solid rgba(255, 255, 255, 0.85);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.12);
  background-color: #f1f2f3;
}


.mini-vip-badge {
  position: absolute;
  right: -2px;
  bottom: -2px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #fb7299;
  border: 1.5px solid #fff;
  color: #fff;
  font-size: 8px;
  font-weight: bold;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
}

/* B站个人中心卡片详情（对齐参考截图） */
.user-popover-card {
  position: relative;
  padding: 46px 18px 16px;
  box-sizing: border-box;
  background: #ffffff;
  border-radius: 18px;
  width: 290px;
  text-align: center;
}

.card-avatar-wrap {
  position: absolute;
  top: -38px;
  left: 50%;
  transform: translateX(-50%);
  width: 76px;
  height: 76px;
  border-radius: 50%;
  cursor: pointer;
  z-index: 10;
  transition: transform 0.2s ease;
}

.card-avatar-wrap:hover {
  transform: translateX(-50%) scale(1.05);
}

.card-avatar-img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
  border: 3px solid #ffffff;
  box-sizing: border-box;
  background: #ffffff;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.12);
}

.vip-circle-badge {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #fb7299;
  border: 2px solid #ffffff;
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  user-select: none;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.15);
}

.card-nickname {
  font-size: 18px;
  font-weight: 600;
  color: #18191c;
  margin: 0 0 6px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
  transition: color 0.15s;
}

.card-nickname:hover {
  color: #00aeec;
}

.card-nickname.is-vip {
  color: #fb7299;
}

.card-badges {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-bottom: 8px;
}

.vip-name-tag {
  padding: 1px 6px;
  font-size: 11px;
  font-weight: 600;
  color: #fb7299;
  background: #fdf1f4;
  border: 1px solid #ffcad7;
  border-radius: 3px;
}

.level-tag {
  padding: 1px 5px;
  font-size: 10px;
  font-weight: 800;
  color: #ffffff;
  background: #ff6699;
  border-radius: 2px;
  font-style: italic;
  letter-spacing: 0.5px;
}

.card-coins {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  font-size: 12px;
  color: #9499a0;
  margin-bottom: 14px;
}

.coin-num {
  color: #18191c;
  font-weight: 600;
  margin-left: 3px;
}

.card-stats {
  display: flex;
  align-items: center;
  justify-content: space-around;
  margin-bottom: 14px;
  padding: 0 8px;
}

.stat-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  cursor: pointer;
  transition: color 0.15s;
}

.stat-col:hover .stat-val,
.stat-col:hover .stat-title {
  color: #00aeec;
}

.stat-val {
  font-size: 16px;
  font-weight: 600;
  color: #18191c;
}

.stat-title {
  font-size: 12px;
  color: #9499a0;
}

.vip-promo-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 12px;
  background: linear-gradient(135deg, #fdf1f4 0%, #f6effc 100%);
  border-radius: 8px;
  margin-bottom: 12px;
  cursor: pointer;
  text-align: left;
  transition: opacity 0.2s;
}

.vip-promo-box:hover {
  opacity: 0.92;
}

.promo-title {
  font-size: 13px;
  font-weight: 600;
  color: #fb7299;
  line-height: 1.2;
}

.promo-sub {
  font-size: 11px;
  color: #61666d;
  margin-top: 3px;
}

.promo-btn {
  border: none;
  background: #ffffff;
  color: #fb7299;
  font-size: 12px;
  font-weight: 500;
  border-radius: 12px;
  padding: 4px 10px;
  cursor: pointer;
  box-shadow: 0 1px 4px rgba(251, 114, 153, 0.2);
  white-space: nowrap;
}

.card-menu-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  text-align: left;
}

.menu-action-item {
  display: flex;
  align-items: center;
  padding: 9px 12px;
  border-radius: 8px;
  color: #18191c;
  font-size: 13px;
  cursor: pointer;
  transition: background-color 0.15s, color 0.15s;
}

.menu-action-item:hover {
  background-color: #f6f7f8;
  color: #00aeec;
}

.menu-action-item:hover .action-icon,
.menu-action-item:hover .action-arrow {
  color: #00aeec;
}

.menu-action-item.logout:hover {
  color: #f56c6c;
  background-color: #fff1f0;
}

.menu-action-item.logout:hover .action-icon {
  color: #f56c6c;
}

.action-icon {
  font-size: 16px;
  margin-right: 12px;
  color: #61666d;
  transition: color 0.15s;
}

.action-label {
  flex: 1;
}

.action-arrow {
  font-size: 13px;
  color: #c9ccd0;
  transition: color 0.15s;
}

.card-menu-divider {
  height: 1px;
  background-color: #f1f2f3;
  margin: 6px 4px;
}

@media (max-width: 1400px) {
  .nav-items .nav-item:nth-child(n+5) {
    display: none;
  }
}

@media (max-width: 1200px) {
  .quick-entries .entry-item span {
    display: none;
  }
  .quick-entries .entry-item {
    padding: 6px;
  }
  .nav-items .nav-item span {
    display: none;
  }
}

@media (max-width: 900px) {
  .nav-items {
    display: none;
  }
  .search-box {
    margin: 0 8px;
  }
}

@media (max-width: 600px) {
  .header-inner { padding: 0 16px; gap: 12px; }
  .quick-entries, .upload-btn { display: none; }
  .search-container { min-width: 0; flex: 1; margin: 0; }
  .search-box { margin: 0; }
  .right { gap: 0; }
  .login-btn { padding: 0 12px; min-height: 44px; }
  .search-panel { position: fixed; top: 64px; left: 16px; width: calc(100vw - 32px); }
}
</style>

<style>
/* B站个人中心卡片浮层整体定制（无多余边框、大圆角、溢出头像可见） */
.el-popover.bili-user-card-popover {
  padding: 0 !important;
  border-radius: 18px !important;
  border: none !important;
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.16) !important;
  overflow: visible !important;
  background: #ffffff !important;
}

.el-popover.bili-user-card-popover .el-popover__title {
  display: none !important;
}

/* 消息、动态、收藏、历史等快捷项弹出浮层定制 */
.el-popover.bili-entry-popover {
  padding: 0 !important;
  border-radius: 12px !important;
  border: none !important;
  box-shadow: 0 10px 32px rgba(0, 0, 0, 0.14) !important;
  overflow: visible !important;
  background: #ffffff !important;
}

.el-popover.bili-entry-popover .el-popover__title {
  display: none !important;
}

/* 投稿悬浮卡片定制 */
.el-popover.bili-upload-popover {
  padding: 0 !important;
  border-radius: 12px !important;
  border: none !important;
  box-shadow: 0 10px 32px rgba(0, 0, 0, 0.14) !important;
  overflow: hidden !important;
  background: #ffffff !important;
}

.el-popover.bili-upload-popover .el-popover__title {
  display: none !important;
}
</style>

