<script setup lang="ts">
withDefaults(
  defineProps<{
    loading: boolean;
    error: boolean;
    empty: boolean;
    emptyText?: string;
  }>(),
  { emptyText: '暂无内容' },
);

defineEmits<{ retry: [] }>();
</script>

<template>
  <div v-if="loading" class="state-block">
    <van-loading size="24" />
  </div>
  <div v-else-if="error" class="state-block">
    <van-empty image="network" description="加载失败，请重试">
      <van-button round type="primary" size="small" @click="$emit('retry')">重新加载</van-button>
    </van-empty>
  </div>
  <van-empty v-else-if="empty" :description="emptyText" />
  <slot v-else />
</template>

<style scoped>
.state-block {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 240px;
}
</style>
