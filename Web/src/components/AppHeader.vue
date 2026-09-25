<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import {
  Aim,
  BellFilled,
  Clock,
  Download,
  EditPen,
  Film,
  House,
  Medal,
  Reading,
  Search,
  Star,
  Sunny,
  Ticket,
  Trophy,
  Upload,
  VideoCameraFilled,
} from '@element-plus/icons-vue';

import LoginDialog from '@/components/LoginDialog.vue';
import { hotSearchWords } from '@/mock/portal';
import { useAuthStore } from '@/stores/auth';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const keyword = ref(typeof route.query.kw === 'string' ? route.query.kw : '');
const loginVisible = ref(false);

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

const quickEntries = [
  { name: '大会员', icon: Medal },
  { name: '消息', icon: BellFilled },
  { name: '动态', icon: Sunny },
  { name: '收藏', icon: Star },
  { name: '历史', icon: Clock },
  { name: '创作中心', icon: EditPen },
];

function handleEntry(name: string) {
  ElMessage.info(`「${name}」为演示入口`);
}

function goHot() {
  router.push({ name: 'home', query: { cat: 'hot' } });
}

function doSearch() {
  const kw = keyword.value.trim();
  router.push({ name: 'home', query: kw ? { kw } : {} });
}

async function handleLogout() {
  auth.logout();
  ElMessage.success('已退出登录');
  router.push({ name: 'home' });
}

// 搜索框提示词轮换
const placeholder = ref('');
let timer: number | undefined;

onMounted(() => {
  let index = 0;
  placeholder.value = hotSearchWords[0]?.keyword ?? '';
  timer = window.setInterval(() => {
    index = (index + 1) % hotSearchWords.length;
    placeholder.value = hotSearchWords[index].keyword;
  }, 4000);
});

onBeforeUnmount(() => window.clearInterval(timer));
</script>

<template>
  <header class="app-header">
    <div class="header-inner">
      <div class="left">
        <router-link to="/" class="logo">
          <svg viewBox="0 0 64 48" width="40" height="30">
            <rect x="2" y="10" width="60" height="36" rx="9" fill="none" stroke="#fff" stroke-width="4.5" />
            <line x1="18" y1="3" x2="27" y2="12" stroke="#fff" stroke-width="5" stroke-linecap="round" />
            <line x1="46" y1="3" x2="37" y2="12" stroke="#fff" stroke-width="5" stroke-linecap="round" />
            <polygon points="26,20 26,36 40,28" fill="#fff" />
          </svg>
        </router-link>
        <nav class="nav-items">
          <button
            v-for="item in navItems"
            :key="item.name"
            type="button"
            class="nav-item"
            @click="handleEntry(item.name)"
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
        <template v-if="auth.isLogin">
          <nav class="quick-entries">
            <button
              v-for="entry in quickEntries"
              :key="entry.name"
              type="button"
              class="entry-item"
              @click="handleEntry(entry.name)"
            >
              <el-icon :size="18"><component :is="entry.icon" /></el-icon>
              <span>{{ entry.name }}</span>
            </button>
          </nav>
          <button type="button" class="upload-btn" @click="handleEntry('投稿')">
            <el-icon :size="15"><Upload /></el-icon>
            <span>投稿</span>
          </button>
          <el-dropdown trigger="click" @command="handleLogout">
            <div class="avatar" :title="auth.account">
              {{ auth.account.slice(0, 1).toUpperCase() }}
            </div>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item disabled>{{ auth.account }}</el-dropdown-item>
                <el-dropdown-item divided command="logout">退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </template>
        <template v-else>
          <button type="button" class="upload-btn" @click="handleEntry('投稿')">
            <el-icon :size="15"><Upload /></el-icon>
            <span>投稿</span>
          </button>
          <button type="button" class="login-btn" @click="loginVisible = true">登录</button>
        </template>
      </div>
    </div>
    <LoginDialog v-model="loginVisible" />
  </header>
</template>

<style scoped>
.app-header {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 100;
  height: 64px;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
}

.app-header :deep(.el-icon) {
  filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.25));
}

.header-inner {
  display: flex;
  align-items: center;
  gap: 20px;
  max-width: 1500px;
  height: 100%;
  margin: 0 auto;
  padding: 0 24px;
}

.left {
  display: flex;
  align-items: center;
  gap: 18px;
  flex-shrink: 0;
}

.logo {
  display: flex;
  align-items: center;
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
  padding: 6px 10px;
  border: none;
  background: transparent;
  border-radius: 6px;
  font-size: 13px;
  color: #fff;
  cursor: pointer;
  white-space: nowrap;
}

.nav-item:hover {
  background: rgba(255, 255, 255, 0.18);
}

.search-box {
  display: flex;
  align-items: center;
  flex: 1;
  max-width: 440px;
  height: 40px;
  margin: 0 auto;
  padding: 0 4px 0 0;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
  text-shadow: none;
}

.search-box input {
  flex: 1;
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
  gap: 14px;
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
  color: #fff;
  cursor: pointer;
  white-space: nowrap;
}

.entry-item:hover {
  background: rgba(255, 255, 255, 0.18);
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
  padding: 8px 22px;
  border: none;
  border-radius: 999px;
  background: #fff;
  color: var(--el-color-primary);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.login-btn:hover {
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
  border: 2px solid rgba(255, 255, 255, 0.9);
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}

@media (max-width: 1280px) {
  .nav-items .nav-item span {
    display: none;
  }

  .quick-entries .entry-item span {
    display: none;
  }
}

@media (max-width: 960px) {
  .nav-items,
  .quick-entries {
    display: none;
  }
}
</style>
