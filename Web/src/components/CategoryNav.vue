<script setup lang="ts">
import type { Category } from '@/types/portal';

defineProps<{
  categories: Category[];
  modelValue: string;
}>();

defineEmits<{
  'update:modelValue': [value: string];
}>();
</script>

<template>
  <div class="category-nav">
    <button
      v-for="category in categories"
      :key="category.id"
      type="button"
      class="category-item"
      :class="{ active: category.id === modelValue }"
      @click="$emit('update:modelValue', category.id)"
    >
      {{ category.name }}
    </button>
  </div>
</template>

<style scoped>
.category-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
}

.category-item {
  border: none;
  padding: 5px 14px;
  border-radius: 6px;
  background: #fff;
  color: var(--el-text-color-regular);
  font-size: 13px;
  line-height: 20px;
  cursor: pointer;
  transition:
    color 0.2s ease,
    background 0.2s ease;
}

.category-item:hover {
  color: var(--el-color-primary);
}

.category-item.active {
  background: var(--el-color-primary);
  color: #fff;
}

.category-item.active:hover {
  color: #fff;
}
</style>
