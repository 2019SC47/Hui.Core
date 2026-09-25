<script setup lang="ts">
import { useRouter } from 'vue-router';
import { User } from '@element-plus/icons-vue';

import { useAuthStore } from '@/stores/auth';

const router = useRouter();
const auth = useAuthStore();

async function handleLogout() {
  await auth.logout();
  router.push({ name: 'home' });
}
</script>

<template>
  <el-container class="layout">
    <el-header class="layout-header">
      <div class="layout-header-inner">
        <router-link to="/" class="brand">PEMS</router-link>
        <nav class="nav">
          <router-link to="/">首页</router-link>
        </nav>
        <div class="user-area">
          <template v-if="auth.isLogin">
            <el-dropdown>
              <span class="user-name">
                <el-icon><User /></el-icon>
                {{ auth.userInfo?.displayName || auth.userInfo?.userName || '用户' }}
              </span>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item @click="handleLogout">退出登录</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </template>
          <router-link v-else :to="{ name: 'login' }">登录</router-link>
        </div>
      </div>
    </el-header>
    <el-main class="layout-main">
      <router-view />
    </el-main>
    <el-footer class="layout-footer">© 2026 PEMS</el-footer>
  </el-container>
</template>

<style scoped>
.layout {
  min-height: 100vh;
}

.layout-header {
  border-bottom: 1px solid var(--el-border-color-light);
  background: var(--el-bg-color);
}

.layout-header-inner {
  display: flex;
  align-items: center;
  gap: 32px;
  max-width: 1200px;
  margin: 0 auto;
  height: 100%;
}

.brand {
  font-size: 20px;
  font-weight: 600;
  color: var(--el-color-primary);
  text-decoration: none;
}

.nav {
  display: flex;
  gap: 24px;
  flex: 1;
}

.nav a {
  color: var(--el-text-color-primary);
  text-decoration: none;
}

.nav a:hover {
  color: var(--el-color-primary);
}

.user-area .user-name {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  color: var(--el-text-color-primary);
}

.layout-main {
  max-width: 1200px;
  width: 100%;
  margin: 0 auto;
}

.layout-footer {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--el-text-color-secondary);
  border-top: 1px solid var(--el-border-color-light);
}
</style>
