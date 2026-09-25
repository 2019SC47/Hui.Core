<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import {
  BellFilled,
  Clock,
  EditPen,
  Medal,
  Star,
  Sunny,
  Upload,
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
          <svg viewBox="0 0 64 48" width="42" height="32">
            <rect x="2" y="10" width="60" height="36" rx="8" fill="#fb7299" />
            <line x1="18" y1="3" x2="27" y2="12" stroke="#fb7299" stroke-width="5" stroke-linecap="round" />
            <line x1="46" y1="3" x2="37" y2="12" stroke="#fb7299" stroke-width="5" stroke-linecap="round" />
            <rect x="9" y="17" width="46" height="22" rx="4" fill="#fff" />
            <polygon points="28,23 28,33 37,28" fill="#fb7299" />
          </svg>
          <span class="logo-text">PEMS</span>
        </router-link>
        <a href="javascript:;" class="quick-link" @click="handleEntry('动态')">动态</a>
        <a href="javascript:;" class="quick-link" @click="goHot">热门</a>
      </div>

      <div class="search-box">
        <input
          v-model="keyword"
          type="text"
          :placeholder="placeholder"
          @keyup.enter="doSearch"
        />
        <button type="button" class="search-btn" @click="doSearch">搜索</button>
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
            <el-icon :size="16"><Upload /></el-icon>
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
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 100;
  height: 64px;
  background: #fff;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.header-inner {
  display: flex;
  align-items: center;
  gap: 24px;
  max-width: 1500px;
  height: 100%;
  margin: 0 auto;
  padding: 0 24px;
}

.left {
  display: flex;
  align-items: center;
  gap: 20px;
  flex-shrink: 0;
}

.logo {
  display: flex;
  align-items: center;
  gap: 8px;
}

.logo-text {
  font-size: 18px;
  font-weight: 800;
  color: var(--el-text-color-primary);
}

.quick-link {
  font-size: 14px;
  color: var(--el-text-color-primary);
}

.quick-link:hover {
  color: var(--el-color-primary);
}

.search-box {
  display: flex;
  align-items: center;
  flex: 1;
  max-width: 440px;
  height: 40px;
  background: var(--el-fill-color);
  border: 1px solid transparent;
  border-radius: 8px;
  overflow: hidden;
  transition:
    background 0.2s ease,
    border-color 0.2s ease;
}

.search-box:focus-within {
  background: #fff;
  border-color: var(--el-text-color-placeholder);
}

.search-box input {
  flex: 1;
  height: 100%;
  padding: 0 16px;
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
  width: 64px;
  height: 100%;
  border: none;
  background: var(--el-color-primary);
  color: #fff;
  font-size: 14px;
  cursor: pointer;
}

.search-btn:hover {
  background: var(--el-color-primary-dark-2);
}

.right {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-shrink: 0;
  margin-left: auto;
}

.quick-entries {
  display: flex;
  align-items: center;
  gap: 4px;
}

.entry-item {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 10px;
  border: none;
  background: transparent;
  border-radius: 6px;
  font-size: 13px;
  color: var(--el-text-color-primary);
  cursor: pointer;
  white-space: nowrap;
}

.entry-item:hover {
  background: var(--el-fill-color-light);
  color: var(--el-color-primary);
}

.upload-btn,
.login-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px 16px;
  border: none;
  border-radius: 8px;
  background: var(--el-color-primary);
  color: #fff;
  font-size: 13px;
  cursor: pointer;
}

.upload-btn:hover,
.login-btn:hover {
  background: var(--el-color-primary-dark-2);
}

.avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: var(--el-color-primary);
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}

@media (max-width: 1280px) {
  .quick-entries .entry-item span {
    display: none;
  }
}

@media (max-width: 960px) {
  .quick-entries {
    display: none;
  }
}
</style>
