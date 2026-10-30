<template>
  <div class="state-block">
    <el-empty v-if="state === 'empty'" :description="description">
      <slot />
    </el-empty>
    <div v-else-if="state === 'error'" class="state-error">
      <p class="state-error-title">加载失败</p>
      <p class="state-error-msg">{{ description }}</p>
      <el-button size="small" @click="$emit('retry')">重试</el-button>
    </div>
    <div v-else-if="state === 'forbidden'" class="state-error">
      <p class="state-error-title">无权访问</p>
      <p class="state-error-msg">{{ description }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ state: 'empty' | 'error' | 'forbidden'; description?: string }>()
defineEmits<{ retry: [] }>()
</script>

<style scoped>
.state-block { padding: 40px 0; }
.state-error { text-align: center; }
.state-error-title { margin: 0 0 4px; font-size: 15px; font-weight: 600; color: #4a5a6c; }
.state-error-msg { margin: 0 0 12px; font-size: 13px; color: #8b99a9; }
</style>
