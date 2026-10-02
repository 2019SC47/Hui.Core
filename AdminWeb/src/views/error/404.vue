<template>
  <div class="error-container">
    <div class="error-content">
      <h1 class="error-code">404</h1>
      <h2 class="error-title">页面找不到了</h2>
      <p class="error-desc">抱歉，您访问的页面不存在或已被移除。</p>
      <el-button type="primary" @click="handleBack">返回首页</el-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'

const router = useRouter()

function handleBack() {
  router.push('/')
}
</script>

<style scoped lang="scss">
.error-container {
  width: 100%;
  height: 100%;
  min-height: 400px;
  display: flex;
  align-items: center;
  justify-content: center;

  .error-content {
    text-align: center;

    .error-code {
      font-size: 80px;
      font-weight: 800;
      color: var(--el-text-color-secondary);
      margin: 0;
      line-height: 1;
    }

    .error-title {
      font-size: 24px;
      color: var(--el-text-color-primary);
      margin: 16px 0 8px;
    }

    .error-desc {
      font-size: 14px;
      color: var(--el-text-color-secondary);
      margin-bottom: 24px;
    }
  }
}
</style>
