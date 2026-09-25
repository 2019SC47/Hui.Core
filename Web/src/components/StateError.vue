<script setup lang="ts">
withDefaults(
  defineProps<{
    description?: string;
    retryable?: boolean;
  }>(),
  {
    retryable: true,
  },
);

const emit = defineEmits<{
  retry: [];
}>();
</script>

<template>
  <el-result icon="error" title="加载失败" :sub-title="description ?? '出错了，请稍后重试'">
    <template #extra>
      <el-button v-if="retryable" @click="emit('retry')">重试</el-button>
    </template>
  </el-result>
</template>
