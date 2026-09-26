<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import {
  Aim,
  BellFilled,
  Brush,
  ChatDotRound,
  Clock,
  Download,
  EditPen,
  Film,
  FolderOpened,
  House,
  Medal,
  Reading,
  Search,
  Star,
  Sunny,
  Ticket,
  Trophy,
  Upload,
  User,
  VideoCameraFilled,
} from '@element-plus/icons-vue';

import FavPanel from '@/components/FavPanel.vue';
import LoginDialog from '@/components/LoginDialog.vue';
import { getHotSearch } from '@/api/modules/search';
import { getReceivedRequests } from '@/api/modules/social';
import { useAppStore } from '@/stores/app';
import { useAuthStore } from '@/stores/auth';
import { THEME_PRESET_COLORS } from '@/utils/theme';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const appStore = useAppStore();

const keyword = ref(typeof route.query.kw === 'string' ? route.query.kw : '');
const loginVisible = ref(false);
const pendingRequests = ref(0);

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

watch([() => auth.isLogin, () => route.fullPath], () => void loadPendingRequests(), { immediate: true });

const isFloating = computed(() => route.name === 'home');

watch(
  () => route.query.kw,
  (kw) => {
    keyword.value = typeof kw === 'string' ? kw : '';
  },
);

const navItems = [
  { name: '首页', icon: House },
  { name: '番剧', icon: Film },
  { name: '直播', icon: VideoCameraFilled },
  { name: '游戏中心', icon: Aim },
  { name: '会员购', icon: Ticket },
  { name: '漫画', icon: Reading },
  { name: '赛事', icon: Trophy },
  { name: '下载客户端', icon: Download },
];

interface QuickEntry {
  name: string;
  icon: object;
  to?: string;
}

const quickEntries: QuickEntry[] = [
  { name: '大会员', icon: Medal, to: '/vip' },
  { name: '消息', icon: BellFilled, to: '/message' },
  { name: '聊天', icon: ChatDotRound, to: '/chat' },
  { name: '好友', icon: User, to: '/friends' },
  { name: '网盘', icon: FolderOpened, to: '/disk' },
  { name: '动态', icon: Sunny, to: '/dynamic' },
  { name: '收藏', icon: Star },
  { name: '历史', icon: Clock, to: '/history' },
  { name: '创作中心', icon: EditPen, to: '/creator' },
];

function requireLogin() {
  ElMessage.warning('请先登录');
  loginVisible.value = true;
}

function goEntry(entry: QuickEntry) {
  if (!entry.to) return;
  if (!auth.isLogin) {
    requireLogin();
    return;
  }
  router.push(entry.to);
}

function handleNav(name: string) {
  if (name === '首页') {
    router.push({ name: 'home' });
    return;
  }
  ElMessage.info(`「${name}」为演示入口`);
}

function handleUpload() {
  if (!auth.isLogin) {
    requireLogin();
    return;
  }
  ElMessage.info('「投稿」为演示入口');
}

function goHot() {
  router.push({ name: 'home', query: { cat: 'hot' } });
}

function doSearch() {
  const kw = keyword.value.trim();
  router.push({ name: 'home', query: kw ? { kw } : {} });
}

async function handleLogout() {
  await auth.logout();
  ElMessage.success('已退出登录');
  router.push({ name: 'home' });
}

function handleCommand(command: string) {
  if (command === 'home-page') {
    if (auth.userId) {
      router.push(`/space/${auth.userId}`);
    } else {
      ElMessage.warning('用户信息缺失，请重新登录');
    }
    return;
  }
  if (command === 'friends') {
    router.push('/friends');
    return;
  }
  if (command === 'favorites') {
    router.push('/favorites');
    return;
  }
  if (command === 'drafts') {
    router.push('/creator/drafts');
    return;
  }
  if (command === 'logout') {
    void handleLogout();
  }
}

// 搜索框提示词轮换
const placeholder = ref('');
let timer: number | undefined;

onMounted(() => {
  void getHotSearch(10).then((words) => {
    const keywords = words.map((item) => item.keyword).filter(Boolean);
    if (!keywords.length) return;
    let index = 0;
    placeholder.value = keywords[0] ?? '';
    timer = window.setInterval(() => {
      index = (index + 1) % keywords.length;
      placeholder.value = keywords[index] ?? '';
    }, 4000);
  }).catch(() => {});
});

onBeforeUnmount(() => window.clearInterval(timer));
</script>

<template>
  <header class="app-header" :class="{ 'is-floating': isFloating }">
    <div class="header-inner">
      <div class="left">
        <router-link to="/" class="logo">
          <svg viewBox="0 0 64 48" width="40" height="30">
            <rect x="2" y="10" width="60" height="36" rx="9" fill="none" stroke="currentColor" stroke-width="4.5" />
            <line x1="18" y1="3" x2="27" y2="12" stroke="currentColor" stroke-width="5" stroke-linecap="round" />
            <line x1="46" y1="3" x2="37" y2="12" stroke="currentColor" stroke-width="5" stroke-linecap="round" />
            <polygon points="26,20 26,36 40,28" fill="currentColor" />
          </svg>
        </router-link>
        <nav class="nav-items">
          <button
            v-for="item in navItems"
            :key="item.name"
            type="button"
            class="nav-item"
            :title="item.name"
            @click="handleNav(item.name)"
          >
            <el-icon :size="15"><component :is="item.icon" /></el-icon>
            <span>{{ item.name }}</span>
          </button>
        </nav>
      </div>

      <div class="search-box">
        <input
          v-model="keyword"
          type="text"
          :placeholder="placeholder"
          @keyup.enter="doSearch"
        />
        <button type="button" class="search-btn" @click="doSearch">
          <el-icon :size="16" color="#fff"><Search /></el-icon>
        </button>
      </div>

      <div class="right">
        <nav class="quick-entries">
          <template v-for="entry in quickEntries" :key="entry.name">
            <div v-if="entry.name === '收藏'" class="fav-wrap">
              <button type="button" class="entry-item" :title="entry.name">
                <el-icon :size="18"><component :is="entry.icon" /></el-icon>
                <span>{{ entry.name }}</span>
              </button>
              <div class="fav-dropdown">
                <FavPanel />
              </div>
            </div>
            <button v-else type="button" class="entry-item" :title="entry.name" @click="goEntry(entry)">
              <el-icon :size="18"><component :is="entry.icon" /></el-icon>
              <span>{{ entry.name }}</span>
            </button>
          </template>
        </nav>
        <el-dropdown trigger="click">
          <button type="button" class="entry-item" title="主题">
            <el-icon :size="18"><Brush /></el-icon>
            <span>主题</span>
          </button>
          <template #dropdown>
            <div class="theme-panel">
              <div class="theme-row">
                <span>深色模式</span>
                <el-switch :model-value="appStore.isDark" @change="appStore.toggleDark()" />
              </div>
              <div class="theme-colors">
                <button
                  v-for="color in THEME_PRESET_COLORS"
                  :key="color.value"
                  type="button"
                  class="color-dot"
                  :class="{ active: appStore.primary === color.value }"
                  :style="{ background: color.value }"
                  :title="color.name"
                  @click="appStore.setPrimary(color.value)"
                />
              </div>
            </div>
          </template>
        </el-dropdown>
        <button type="button" class="upload-btn" @click="handleUpload">
          <el-icon :size="15"><Upload /></el-icon>
          <span>投稿</span>
        </button>
        <el-dropdown v-if="auth.isLogin" trigger="click" @command="handleCommand">
          <div class="avatar" :title="auth.account">
            {{ auth.account.slice(0, 1).toUpperCase() }}
          </div>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item disabled>{{ auth.account }}</el-dropdown-item>
              <el-dropdown-item command="friends">
                <span class="menu-text">
                  好友
                  <em v-if="pendingRequests" class="menu-count">{{ pendingRequests }}</em>
                </span>
              </el-dropdown-item>
              <el-dropdown-item command="home-page">我的主页</el-dropdown-item>
              <el-dropdown-item command="favorites">我的收藏</el-dropdown-item>
              <el-dropdown-item command="drafts">草稿箱</el-dropdown-item>
              <el-dropdown-item divided command="logout">退出登录</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
        <button v-else type="button" class="login-btn" @click="loginVisible = true">登录</button>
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
}

.app-header.is-floating {
  position: absolute;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.4), rgba(0, 0, 0, 0));
  color: #fff;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
  box-shadow: none;
}

.is-floating :deep(.el-icon) {
  filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.25));
}

.header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  max-width: 1500px;
  height: 100%;
  margin: 0 auto;
  padding: 0 16px;
  box-sizing: border-box;
}

.left {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
  min-width: 0;
}

.logo {
  display: flex;
  align-items: center;
  color: inherit;
  flex-shrink: 0;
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
  padding: 6px 8px;
  border: none;
  background: transparent;
  border-radius: 6px;
  font-size: 13px;
  color: inherit;
  cursor: pointer;
  white-space: nowrap;
}

.nav-item:hover {
  background: var(--hover-mask);
}

.is-floating .nav-item:hover {
  background: rgba(255, 255, 255, 0.18);
}

.search-box {
  display: flex;
  align-items: center;
  flex: 1 1 200px;
  min-width: 150px;
  max-width: 440px;
  height: 40px;
  margin: 0 8px;
  padding: 0 4px 0 0;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color);
  border-radius: 8px;
  text-shadow: none;
}

.is-floating .search-box {
  border-color: transparent;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
}

.search-box input {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0 14px;
  border: none;
  outline: none;
  background: transparent;
  font-size: 13px;
  color: var(--el-text-color-primary);
}

.search-box input::placeholder {
  color: var(--el-text-color-placeholder);
}

.search-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: none;
  border-radius: 50%;
  background: var(--el-color-primary);
  cursor: pointer;
  flex-shrink: 0;
}

.search-btn:hover {
  background: var(--el-color-primary-dark-2);
}

.right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  margin-left: auto;
}

.quick-entries {
  display: flex;
  align-items: center;
  gap: 2px;
}

.entry-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 5px 9px;
  border: none;
  background: transparent;
  border-radius: 6px;
  font-size: 12px;
  color: inherit;
  cursor: pointer;
  white-space: nowrap;
}

.entry-item:hover {
  background: var(--hover-mask);
}

.is-floating .entry-item:hover {
  background: rgba(255, 255, 255, 0.18);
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

.theme-panel {
  width: 190px;
  padding: 12px 14px;
}

.theme-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  font-size: 13px;
  color: var(--text-primary);
}

.theme-colors {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.color-dot {
  width: 22px;
  height: 22px;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 50%;
  cursor: pointer;
}

.color-dot.active {
  border-color: var(--text-primary);
  box-shadow: inset 0 0 0 2px var(--bg-card);
}

.upload-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px 16px;
  border: none;
  border-radius: 999px;
  background: var(--el-color-primary);
  color: #fff;
  font-size: 13px;
  cursor: pointer;
}

.upload-btn:hover {
  background: var(--el-color-primary-dark-2);
}

.login-btn {
  padding: 7px 22px;
  border: 1px solid var(--el-color-primary);
  border-radius: 999px;
  background: transparent;
  color: var(--el-color-primary);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.login-btn:hover {
  background: var(--el-color-primary-light-9);
}

.is-floating .login-btn {
  border-color: transparent;
  background: #fff;
}

.is-floating .login-btn:hover {
  background: var(--el-color-primary-light-9);
}

.avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: var(--el-color-primary);
  border: 2px solid rgba(0, 0, 0, 0.1);
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  text-shadow: none;
}

.is-floating .avatar {
  border-color: rgba(255, 255, 255, 0.9);
}

@media (max-width: 1600px) {
  .header-inner {
    padding: 0 12px;
    gap: 8px;
  }

  .quick-entries .entry-item span {
    display: none;
  }

  .quick-entries .entry-item {
    padding: 6px 7px;
  }
}

@media (max-width: 1440px) {
  .nav-items .nav-item:nth-child(n+5) {
    display: none;
  }

  /* 紧凑隐藏低频入口 */
  .quick-entries .entry-item:nth-child(1),
  .quick-entries .entry-item:nth-child(3),
  .quick-entries .entry-item:nth-child(4),
  .quick-entries .entry-item:nth-child(5) {
    display: none;
  }
}

@media (max-width: 1200px) {
  .nav-items .nav-item span {
    display: none;
  }

  .nav-items .nav-item:nth-child(n+4) {
    display: none;
  }

  .upload-btn span {
    display: none;
  }

  .upload-btn {
    padding: 8px 10px;
  }
}

@media (max-width: 960px) {
  .nav-items,
  .quick-entries {
    display: none;
  }
}
</style>
