<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router';
import { VideoPlay } from '@element-plus/icons-vue';

import LoginPanel from '@/components/LoginPanel.vue';

const route = useRoute();
const router = useRouter();

function handleSuccess() {
  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/';
  router.replace(redirect);
}
</script>

<template>
  <div class="login-page">
    <div class="login-card">
      <div class="brand">
        <span class="brand-mark">
          <el-icon :size="22" color="#fff"><VideoPlay /></el-icon>
        </span>
        <h2>登录 PEMS</h2>
        <p class="brand-tip">演示门户，与线上数据无关</p>
      </div>
      <LoginPanel @success="handleSuccess" />
    </div>
  </div>
</template>

<style scoped>
.login-page {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 24px;
  background:
    linear-gradient(135deg, var(--el-color-primary-light-9), var(--el-color-primary-light-7));
}

.login-card {
  width: 400px;
  padding: 36px 36px 30px;
  background: var(--bg-card);
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.08);
}

.brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  margin-bottom: 24px;
}

.brand-mark {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--el-color-primary);
}

.brand h2 {
  margin: 0;
  font-size: 20px;
  color: var(--el-text-color-primary);
}

.brand-tip {
  margin: 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>
