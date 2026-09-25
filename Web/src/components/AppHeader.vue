<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Bell, Promotion, Search, VideoPlay } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';

import { hotSearchWords } from '@/mock/portal';
import { useAuthStore } from '@/stores/auth';

import LoginDialog from './LoginDialog.vue';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const keyword = ref(typeof route.query.kw === 'string' ? route.query.kw : '');
const placeholder = ref(hotSearchWords[0]?.keyword ?? '');
const loginDialogVisible = ref(false);

let timer: number | undefined;
let hotIndex = 0;

onMounted(() => {
  timer = window.setInterval(() => {
    hotIndex = (hotIndex + 1) % hotSearchWords.length;
    placeholder.value = hotSearchWords[hotIndex].keyword;
  }, 4000);
});

onBeforeUnmount(() => {
  window.clearInterval(timer);
});

watch(
  () => route.query.kw,
  (kw) => {
    keyword.value = typeof kw === 'string' ? kw : '';
  },
);

function doSearch() {
  const kw = keyword.value.trim();
  router.push({ name: 'home', query: kw ? { kw } : {} });
}

function handleUpload() {
  ElMessage.info('演示环境，投稿暂未开放');
}

async function handleLogout() {
  await auth.logout();
  router.push({ name: 'home' });
}
</script>

<template>
  <header class="app-header">
    <div class="header-inner">
      <div class="left">
        <router-link to="/" class="logo">
          <span class="logo-mark">
            <el-icon :size="18" color="#fff"><VideoPlay /></el-icon>
          </span>
          <span class="logo-text">PEMS</span>
        </router-link>
        <router-link to="/" class="channel" :class="{ active: route.name === 'home' }">
          首页
        </router-link>
      </div>

      <div class="center">
        <el-input
          v-model="keyword"
          class="search-input"
          :placeholder="`大家都在搜：${placeholder}`"
          clearable
          @keyup.enter="doSearch"
        >
          <template #suffix>
            <el-icon class="search-btn" @click="doSearch"><Search /></el-icon>
          </template>
        </el-input>
      </div>

      <div class="right">
        <template v-if="auth.isLogin">
          <span class="bell" title="消息通知">
            <el-badge :value="6" :offset="[2, 2]">
              <el-icon :size="20"><Bell /></el-icon>
            </el-badge>
          </span>
          <el-dropdown trigger="click">
            <span class="avatar">
              {{ (auth.account || '用').slice(0, 1).toUpperCase() }}
            </span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item disabled>{{ auth.account || '用户' }}</el-dropdown-item>
                <el-dropdown-item divided @click="handleLogout">退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </template>
        <template v-else>
          <el-button round plain @click="handleUpload">
            <el-icon style="margin-right: 4px"><Promotion /></el-icon>
            投稿
          </el-button>
          <el-button type="primary" round @click="loginDialogVisible = true">登录</el-button>
        </template>
      </div>
    </div>

    <LoginDialog v-model="loginDialogVisible" />
  </header>
</template>

<style scoped>
.app-header {
  position: fixed;
  top: 0;
  right: 0;
  left: 0;
  z-index: 100;
  height: 60px;
  background: #fff;
  border-bottom: 1px solid var(--el-border-color-light);
}

.header-inner {
  display: flex;
  align-items: center;
  gap: 24px;
  max-width: 1400px;
  height: 100%;
  margin: 0 auto;
  padding: 0 24px;
}

.left {
  display: flex;
  align-items: center;
  gap: 20px;
}

.logo {
  display: flex;
  align-items: center;
  gap: 8px;
}

.logo-mark {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: var(--el-color-primary);
}

.logo-text {
  font-size: 18px;
  font-weight: 700;
  color: var(--el-text-color-primary);
}

.channel {
  font-size: 14px;
  color: var(--el-text-color-regular);
}

.channel:hover,
.channel.active {
  color: var(--el-color-primary);
}

.center {
  flex: 1;
  display: flex;
  justify-content: center;
}

.search-input {
  max-width: 500px;
  width: 100%;
}

.search-input :deep(.el-input__wrapper) {
  border-radius: 999px;
  background: var(--el-bg-color-page);
  box-shadow: none;
}

.search-input :deep(.el-input__wrapper.is-focus) {
  background: #fff;
  box-shadow: 0 0 0 1px var(--el-color-primary) inset;
}

.search-btn {
  cursor: pointer;
  color: var(--el-text-color-secondary);
}

.search-btn:hover {
  color: var(--el-color-primary);
}

.right {
  display: flex;
  align-items: center;
  gap: 16px;
}

.bell {
  display: flex;
  align-items: center;
  cursor: pointer;
  color: var(--el-text-color-regular);
}

.bell:hover {
  color: var(--el-color-primary);
}

.avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--el-color-primary);
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  outline: none;
}
</style>
