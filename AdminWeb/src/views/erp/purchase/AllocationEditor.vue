<template>
  <el-dialog :model-value="visible" :title="title" width="760px" destroy-on-close @update:model-value="close" @open="init">
    <el-table :data="rows" border max-height="360">
      <el-table-column prop="requestNo" label="请购单号" width="160" />
      <el-table-column label="行号" width="70" align="center">
        <template #default="{ row }">{{ row.lineNo }}</template>
      </el-table-column>
      <el-table-column prop="materialName" label="物料" min-width="180" show-overflow-tooltip />
      <el-table-column label="可分配数量" width="110" align="right">
        <template #default="{ row }">{{ row.availableQuantity }}</template>
      </el-table-column>
      <el-table-column label="本次分配" width="170">
        <template #default="{ row }">
          <el-input-number v-model="row.allocQty" :min="0" :max="row.availableQuantity" :precision="4" :step="1" size="small" controls-position="right" style="width: 140px" />
        </template>
      </el-table-column>
      <template #empty>
        <EmptyState description="该物料没有可分配的已批准请购" />
      </template>
    </el-table>
    <p class="alloc-sum" :class="{ 'alloc-sum--error': overflow }">
      本 次 分 配 合 计：{{ total }} / 行数量 {{ lineQuantity }}；不分配则该行不关联请购来源（订单行需填直采原因）。
    </p>
    <template #footer>
      <el-button @click="close">取消</el-button>
      <el-button type="primary" :disabled="overflow" @click="confirm">确定</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { RequestAllocationInput, RequestSourceCandidate } from '@/api/procurement'
import EmptyState from '@/components/common/EmptyState.vue'

interface AllocRow extends RequestSourceCandidate {
  allocQty: number
}

const props = defineProps<{
  visible: boolean
  title: string
  candidates: RequestSourceCandidate[]
  /** 已有的分配（编辑时回显），键为 requestItemId */
  existing?: RequestAllocationInput[]
  /** 当前明细行数量，分配合计必须等于它或整体为空 */
  lineQuantity: number
}>()

const emit = defineEmits<{
  'update:visible': [value: boolean]
  confirm: [allocations: RequestAllocationInput[]]
}>()

const rows = ref<AllocRow[]>([])

function init() {
  const used = new Map(props.existing?.map(item => [item.requestItemId, item.quantity]))
  rows.value = props.candidates.map(candidate => ({
    ...candidate,
    allocQty: used.get(candidate.requestItemId) || 0
  }))
}

const total = computed(() => rows.value.reduce((sum, row) => sum + (row.allocQty || 0), 0))
const overflow = computed(() => total.value > props.lineQuantity)

function confirm() {
  if (total.value > 0 && total.value !== props.lineQuantity) {
    ElMessage.warning(`分配合计 ${total.value} 与该行数量 ${props.lineQuantity} 不一致`)
    return
  }
  emit('confirm', rows.value
    .filter(row => row.allocQty > 0)
    .map(row => ({ requestItemId: row.requestItemId, quantity: row.allocQty })))
  close()
}

function close() {
  emit('update:visible', false)
}
</script>

<style scoped lang="scss">
.alloc-sum { margin-top: 10px; font-size: 12px; color: var(--el-text-color-secondary); }
.alloc-sum--error { color: var(--el-color-danger); }
</style>
