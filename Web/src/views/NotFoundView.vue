<script setup lang="ts">
</script>

<template>
  <div class="not-found">
    <el-result icon="warning" title="404" sub-title="你来到了一片荒原，页面不存在">
      <template #extra>
        <router-link to="/">
          <el-button type="primary" round>返回首页</el-button>
        </router-link>
      </template>
    </el-result>
  </div>
</template>

<style scoped>
.not-found {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 60vh;
}

.not-found :deep(.el-result) {
  padding: 48px 80px;
  background: var(--bg-card);
  border-radius: 12px;
}
</style>
