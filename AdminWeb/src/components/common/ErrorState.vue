<template>
  <div class="error-state">
    <i class="iconfont error-state__icon icon-weizhi" />
    <p class="error-state__text">{{ description }}</p>
    <el-button v-if="showRetry" size="small" type="primary" plain @click="emit('retry')">
      <i class="iconfont icon-refresh error-state__retry-icon" />重新加载
    </el-button>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    description?: string
    showRetry?: boolean
  }>(),
  {
    description: '数据加载失败，请稍后重试',
    showRetry: true
  }
)

const emit = defineEmits<{ retry: [] }>()
</script>

<style scoped>
.error-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 32px 16px;
  color: var(--el-text-color-secondary);
}

.error-state__icon {
  font-size: 40px;
  color: var(--el-color-danger);
}

.error-state__text {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
}

.error-state__retry-icon {
  margin-right: 4px;
  font-size: 13px;
}
</style>
