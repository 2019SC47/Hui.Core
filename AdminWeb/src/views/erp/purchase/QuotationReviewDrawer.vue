<template>
  <el-drawer :model-value="modelValue" title="报价回看" size="720px" @update:model-value="emit('update:modelValue', $event)">
    <div v-loading="loading">
      <ErrorState v-if="loadError" @retry="load" />
      <template v-else-if="detail">
        <el-alert
          v-if="portal"
          type="warning"
          :closable="false"
          show-icon
          title="这张报价来自外部协作门户，内部不能代为修改或提交。"
          class="source-alert"
        />
        <el-descriptions :column="2" border>
          <el-descriptions-item label="报价单号">{{ detail.quotationNo }}</el-descriptions-item>
          <el-descriptions-item label="版本">V{{ detail.versionNo }}</el-descriptions-item>
          <el-descriptions-item label="供应商">{{ supplierText }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="来源">
            <el-tag :type="portal ? 'warning' : 'info'" size="small">{{ quotationSourceLabel(detail.source) }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="提交时间">{{ fmtDateTime(detail.submittedAt) }}</el-descriptions-item>
        </el-descriptions>
        <el-table :data="detail.items" border class="lines">
          <el-table-column label="询价行" min-width="180" show-overflow-tooltip>
            <template #default="{ row }">{{ lineLabel(row.inquiryItemId) }}</template>
          </el-table-column>
          <el-table-column label="数量" width="120" align="right">
            <template #default="{ row }">{{ fmtNum(row.quantity) }}</template>
          </el-table-column>
          <el-table-column label="单价" width="140" align="right">
            <template #default="{ row }">{{ fmtNum(row.unitPrice) }}</template>
          </el-table-column>
          <el-table-column label="税率" width="100" align="right">
            <template #default="{ row }">{{ fmtNum(row.taxRate) }}</template>
          </el-table-column>
          <el-table-column label="交货日期" width="120">
            <template #default="{ row }">{{ fmtDate(row.deliveryDate) }}</template>
          </el-table-column>
          <template #empty>
            <EmptyState description="这张报价没有明细" />
          </template>
        </el-table>
      </template>
    </div>
  </el-drawer>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import { getQuotationApi, type QuotationDetail } from '@/api/procurement'
import { fmtDate, fmtDateTime, statusTag, statusText } from './shared'
import { isPortalQuotation, quotationSourceLabel } from './quotationSource'

const props = defineProps<{
  modelValue: boolean
  quotationId: string | null
  lineLabels?: Record<string, string>
}>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

const loading = ref(false)
const loadError = ref(false)
const detail = ref<QuotationDetail | null>(null)
const portal = computed(() => isPortalQuotation(detail.value?.source))
const supplierText = computed(() => {
  if (!detail.value) return '—'
  return detail.value.supplierCode
    ? `${detail.value.supplierName}（${detail.value.supplierCode}）`
    : detail.value.supplierName || '—'
})

watch(() => [props.modelValue, props.quotationId] as const, ([open, id]) => {
  if (open && id) void load()
})

async function load() {
  if (!props.quotationId) return
  loading.value = true
  loadError.value = false
  try {
    detail.value = await getQuotationApi(props.quotationId)
  } catch {
    loadError.value = true
    detail.value = null
  } finally {
    loading.value = false
  }
}

function lineLabel(inquiryItemId: string): string {
  return props.lineLabels?.[inquiryItemId] || inquiryItemId
}

function fmtNum(value: number): string {
  return Number.isFinite(value) ? value.toLocaleString('zh-CN', { maximumFractionDigits: 4 }) : '—'
}
</script>

<style scoped>
.source-alert { margin-bottom: 12px; }
.lines { margin-top: 16px; }
</style>
