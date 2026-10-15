<template>
  <div class="pagination-bar">
    <span class="bar-total">共 {{ total }} 条记录</span>
    <div class="bar-actions">
      <el-button
        text
        :icon="DArrowLeft"
        :disabled="disabled || pageIndex <= 1"
        @click="goFirst"
      >
        首页
      </el-button>
      <el-pagination
        :current-page="pageIndex"
        :page-size="pageSize"
        :page-sizes="pageSizes"
        :total="total"
        :disabled="disabled"
        layout="sizes, prev, pager, next, jumper"
        prev-text="上一页"
        next-text="下一页"
        @current-change="onPageChange"
        @size-change="onSizeChange"
      />
      <el-button
        text
        :icon="DArrowRight"
        :disabled="disabled || pageIndex >= lastPage"
        @click="goLast"
      >
        尾页
      </el-button>
      <el-button
        text
        :icon="Refresh"
        :disabled="disabled"
        @click="$emit('refresh')"
      >
        刷新
      </el-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { DArrowLeft, DArrowRight, Refresh } from '@element-plus/icons-vue'

export interface PageChange {
  pageIndex: number
  pageSize: number
}

const props = withDefaults(
  defineProps<{
    pageIndex: number
    pageSize: number
    total: number
    pageSizes?: number[]
    disabled?: boolean
  }>(),
  {
    pageSizes: () => [20, 50, 100, 500, 1000],
    disabled: false
  }
)

// 变更条数回第一页且保留过滤，由父级在 change 后统一发起请求
const emit = defineEmits<{
  (e: 'change', page: PageChange): void
  (e: 'refresh'): void
}>()

const lastPage = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))

function onPageChange(page: number) {
  emit('change', { pageIndex: page, pageSize: props.pageSize })
}

function onSizeChange(size: number) {
  emit('change', { pageIndex: 1, pageSize: size })
}

function goFirst() {
  if (props.pageIndex > 1) onPageChange(1)
}

function goLast() {
  if (props.pageIndex < lastPage.value) onPageChange(lastPage.value)
}
</script>

<style scoped lang="scss">
.pagination-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;

  .bar-total {
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }

  .bar-actions {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-wrap: wrap;
  }
}
</style>
