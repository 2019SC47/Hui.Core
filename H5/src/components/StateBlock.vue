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
    <van-loading size="24" vertical text="加载中" />
  </div>
  <div v-else-if="error" class="state-block">
    <van-empty image="error" description="加载失败，请检查网络后重试">
      <van-button round type="primary" size="small" class="state-retry" @click="$emit('retry')">
        重新加载
      </van-button>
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

.state-retry {
  min-width: 96px;
}
</style>
