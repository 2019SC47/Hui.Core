<script setup lang="ts">
import { Menu } from '@element-plus/icons-vue';
import type { Category } from '@/types/portal';

defineProps<{
  categories: Category[];
  modelValue: string;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

function select(id: string) {
  emit('update:modelValue', id);
}
</script>

<template>
  <div class="category-nav">
    <button
      type="button"
      class="rec-block"
      :class="{ active: modelValue === 'rec' }"
      @click="select('rec')"
    >
      首页
    </button>
    <div class="dense-list">
      <button
        v-for="category in categories.filter((item) => item.id !== 'rec')"
        :key="category.id"
        type="button"
        class="category-item"
        :class="{ active: category.id === modelValue }"
        @click="select(category.id)"
      >
        {{ category.name }}
      </button>
    </div>
    <button type="button" class="more-btn">
      <el-icon :size="14"><Menu /></el-icon>
      <span>更多</span>
    </button>
  </div>
</template>

<style scoped>
.category-nav {
  display: flex;
  align-items: center;
  gap: 12px;
}

.rec-block {
  flex-shrink: 0;
  padding: 9px 22px;
  border: none;
  border-radius: 8px;
  background: var(--el-color-primary);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.rec-block.active:hover {
  background: var(--el-color-primary);
}

.dense-list {
  display: flex;
  align-items: center;
  flex: 1;
  overflow: hidden;
  white-space: nowrap;
  mask-image: linear-gradient(90deg, #000 92%, transparent);
}

.category-item {
  flex-shrink: 0;
  padding: 6px 9px;
  border: none;
  background: transparent;
  font-size: 13px;
  color: var(--el-text-color-regular);
  cursor: pointer;
  border-radius: 6px;
}

.category-item:hover {
  color: var(--el-color-primary);
}

.category-item.active {
  background: var(--el-color-primary);
  color: #fff;
}

.more-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  padding: 6px 10px;
  border: none;
  background: var(--el-fill-color);
  border-radius: 6px;
  font-size: 13px;
  color: var(--el-text-color-regular);
  cursor: pointer;
}

.more-btn:hover {
  color: var(--el-color-primary);
}
</style>
