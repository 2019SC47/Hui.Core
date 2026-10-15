<template>
  <el-tooltip v-if="text" placement="top" :show-after="300">
    <template #content>
      <div class="long-text-full">{{ text }}</div>
    </template>
    <span class="long-text-cell">{{ text }}</span>
  </el-tooltip>
  <span v-else class="long-text-empty">{{ empty }}</span>
</template>

<script setup lang="ts">
// 长文本单元格：省略显示，悬浮查看全文（纯文本渲染、保留换行，不做 HTML 注入）
withDefaults(
  defineProps<{
    text?: string | null
    empty?: string
  }>(),
  { empty: '—' }
)
</script>

<style scoped lang="scss">
.long-text-cell {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.long-text-full {
  white-space: pre-line;
  max-width: 360px;
  max-height: 240px;
  overflow: auto;
}
.long-text-empty {
  color: var(--el-text-color-placeholder);
}
</style>
