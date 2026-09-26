<template>
  <div class="empty-state">
    <i class="iconfont empty-state__icon" :class="icon" />
    <p class="empty-state__text">{{ description }}</p>
    <div v-if="$slots.default" class="empty-state__extra">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    description?: string
    icon?: string
  }>(),
  {
    description: '暂无数据',
    icon: 'icon-chakan'
  }
)
</script>

<style scoped>
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 32px 16px;
  color: var(--el-text-color-secondary);
}

.empty-state__icon {
  font-size: 40px;
  color: var(--el-text-color-placeholder);
}

.empty-state__text {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
}

.empty-state__extra {
  margin-top: 4px;
}
</style>
