<template>
  <div class="error-container">
    <div class="error-content">
      <h1 class="error-code">403</h1>
      <h2 class="error-title">暂无访问权限</h2>
      <p class="error-desc">对不起，您的账号没有权限访问该资源或执行此操作。</p>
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
      color: var(--el-color-danger);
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
