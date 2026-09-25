<script setup lang="ts">
const props = defineProps<{
  total: number;
  pageIndex: number;
  pageSize: number;
}>();

const emit = defineEmits<{
  change: [pageIndex: number];
}>();

function handleCurrentChange(page: number) {
  if (page !== props.pageIndex) {
    emit('change', page);
  }
}
</script>

<template>
  <div v-if="total > 0" class="pagination-bar">
    <el-pagination
      background
      layout="prev, pager, next"
      :total="total"
      :page-size="pageSize"
      :current-page="pageIndex"
      @current-change="handleCurrentChange"
    />
    <span class="pagination-total">共 {{ total }} 条</span>
  </div>
</template>

<style scoped>
.pagination-bar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 16px 0 4px;
}

.pagination-total {
  font-size: 12px;
  color: var(--text-secondary);
}
</style>
