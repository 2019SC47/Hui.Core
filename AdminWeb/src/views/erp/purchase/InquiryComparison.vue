<template>
  <el-card shadow="never" class="section-card" v-loading="loading">
    <div class="section-title">
      比价与定标
      <el-tag v-if="comparison" :type="awardStatusTag(comparison.awardStatus)" size="small">
        {{ awardStatusText(comparison.awardStatus) }}
      </el-tag>
      <span class="spacer" />
      <el-button v-if="canAward" type="primary" size="small" :loading="saving" @click="saveAwards">保存定标</el-button>
      <el-button v-if="canGenerate" type="success" size="small" :loading="generating" @click="generateOrders">生成采购订单</el-button>
      <el-button v-if="canSubmitGenerated" size="small" :loading="submitting" @click="submitGenerated">批量送审</el-button>
    </div>

    <el-alert v-if="comparison?.awardLocked" type="warning" :closable="false" show-icon
      title="该询价已生成下游采购订单，定标结果已锁定，不能重新定标。" class="hint-alert" />

    <el-table v-if="comparison?.items.length" :data="comparison.items" border size="small" class="matrix">
      <el-table-column type="index" label="#" width="50" align="center" fixed="left" />
      <el-table-column label="物料" min-width="200" fixed="left" show-overflow-tooltip>
        <template #default="{ row }">
          {{ (row as ComparisonItem).materialName }}
          <span v-if="(row as ComparisonItem).materialCode" class="muted">（{{ (row as ComparisonItem).materialCode }}）</span>
        </template>
      </el-table-column>
      <el-table-column label="需求" width="100" align="right" fixed="left">
        <template #default="{ row }">{{ fmtNum((row as ComparisonItem).quantity) }}</template>
      </el-table-column>
      <el-table-column label="已中标" width="100" align="right" fixed="left">
        <template #default="{ row }">
          <span :class="{ 'text-success': (row as ComparisonItem).awardedQty > 0 }">{{ fmtNum((row as ComparisonItem).awardedQty) }}</span>
        </template>
      </el-table-column>
      <el-table-column v-for="col in quoteColumns" :key="col.quotationId"
        :label="`${col.supplierName} · V${col.versionNo}`" width="190" align="center">
        <template #default="{ row }">
          <div v-if="cellOf(row as ComparisonItem, col.quotationId)" class="quote-cell">
            <div class="quote-price">{{ cellOf(row as ComparisonItem, col.quotationId)!.currencyCode }} {{ fmtNum(cellOf(row as ComparisonItem, col.quotationId)!.unitPrice) }}</div>
            <div class="quote-meta">可供 {{ fmtNum(cellOf(row as ComparisonItem, col.quotationId)!.quantity) }} · 交期 {{ fmtDate(cellOf(row as ComparisonItem, col.quotationId)!.deliveryDate) }}</div>
            <el-input-number v-if="canAward"
              :model-value="awardQty[cellOf(row as ComparisonItem, col.quotationId)!.quotationItemId] ?? 0"
              :min="0" :max="cellOf(row as ComparisonItem, col.quotationId)!.quantity" :precision="4"
              size="small" controls-position="right" class="award-input"
              @update:model-value="onAwardChange(cellOf(row as ComparisonItem, col.quotationId)!.quotationItemId, $event)" />
            <el-tag v-else-if="cellOf(row as ComparisonItem, col.quotationId)!.awardedQty > 0" type="success" size="small">
              中标 {{ fmtNum(cellOf(row as ComparisonItem, col.quotationId)!.awardedQty) }}
            </el-tag>
          </div>
          <span v-else class="muted">—</span>
        </template>
      </el-table-column>
      <template #empty>
        <EmptyState description="暂无已提交报价可比价" />
      </template>
    </el-table>
    <ErrorState v-if="!loading && loadError" @retry="reload" />
    <EmptyState v-else-if="!loading" description="暂无询价明细" />

    <template v-if="comparison?.generatedPurchaseOrders.length">
      <div class="section-title generated-title">已生成采购订单</div>
      <el-table :data="comparison.generatedPurchaseOrders" border size="small">
        <el-table-column prop="orderNo" label="订单号" width="180" />
        <el-table-column prop="supplierName" label="供应商" min-width="180" show-overflow-tooltip />
        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="statusTag(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="itemCount" label="行数" width="80" align="right" />
        <el-table-column label="金额" width="140" align="right">
          <template #default="{ row }">{{ row.currencyCode }} {{ fmtNum(row.totalAmount) }}</template>
        </el-table-column>
      </el-table>
    </template>
  </el-card>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getInquiryComparisonApi, saveInquiryAwardsApi, generateInquiryPurchaseOrdersApi, submitGeneratedPurchaseOrdersApi,
  type ComparisonItem, type ComparisonQuote, type InquiryComparison
} from '@/api/procurement'
import { statusText, statusTag, fmtDate } from '../purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

type TagType = 'success' | 'warning' | 'info' | 'danger' | 'primary'

const AWARD_STATUS: Record<string, { text: string; tag: TagType }> = {
  NONE: { text: '未定标', tag: 'info' },
  PARTIAL: { text: '部分定标', tag: 'warning' },
  COMPLETE: { text: '已定标', tag: 'success' }
}

function awardStatusText(status?: string | null): string {
  return (status && AWARD_STATUS[status]?.text) || status || '未定标'
}

function awardStatusTag(status?: string | null): TagType {
  return (status && AWARD_STATUS[status]?.tag) || 'info'
}

const props = defineProps<{ inquiryId: string }>()
const emit = defineEmits<{ refresh: [] }>()

const comparison = ref<InquiryComparison | null>(null)
const awardQty = ref<Record<string, number>>({})
const loading = ref(false)
const loadError = ref(false)
const saving = ref(false)
const generating = ref(false)
const submitting = ref(false)

const canAward = computed(() => comparison.value?.allowedActions.includes('award') ?? false)
const canGenerate = computed(() => comparison.value?.allowedActions.includes('generatePurchaseOrders') ?? false)
const canSubmitGenerated = computed(() => comparison.value?.allowedActions.includes('submitGeneratedPurchaseOrders') ?? false)

/** 供应商 × 版本列：按报价单头去重，同供应商多版本各自成列 */
const quoteColumns = computed(() => {
  const map = new Map<string, { quotationId: string; supplierName: string; versionNo: number }>()
  for (const item of comparison.value?.items ?? []) {
    for (const quote of item.quotes) {
      if (!map.has(quote.quotationId)) {
        map.set(quote.quotationId, { quotationId: quote.quotationId, supplierName: quote.supplierName, versionNo: quote.versionNo })
      }
    }
  }
  return [...map.values()].sort((a, b) => a.supplierName.localeCompare(b.supplierName) || a.versionNo - b.versionNo)
})

function cellOf(row: ComparisonItem, quotationId: string): ComparisonQuote | undefined {
  return row.quotes.find(quote => quote.quotationId === quotationId)
}

function fmtNum(value?: number | null): string {
  return Number(value ?? 0).toLocaleString('zh-CN', { maximumFractionDigits: 4 })
}

function onAwardChange(quotationItemId: string, value: number | undefined) {
  awardQty.value[quotationItemId] = Number(value ?? 0)
}

function resetDraft(data: InquiryComparison) {
  const draft: Record<string, number> = {}
  for (const item of data.items) {
    for (const quote of item.quotes) {
      if (quote.awardedQty > 0) draft[quote.quotationItemId] = quote.awardedQty
    }
  }
  awardQty.value = draft
}

async function reload() {
  if (!props.inquiryId) return
  loading.value = true
  loadError.value = false
  try {
    const data = await getInquiryComparisonApi(props.inquiryId)
    comparison.value = data
    resetDraft(data)
  } catch {
    loadError.value = true
    comparison.value = null
  } finally {
    loading.value = false
  }
}

async function saveAwards() {
  if (!comparison.value) return
  const items = []
  for (const item of comparison.value.items) {
    let lineTotal = 0
    for (const quote of item.quotes) {
      const qty = awardQty.value[quote.quotationItemId] ?? 0
      if (qty < 0) {
        ElMessage.warning(`第 ${item.lineNo} 行中标数量不能为负`)
        return
      }
      lineTotal += qty
      if (qty > 0) items.push({ inquiryItemId: item.inquiryItemId, quotationItemId: quote.quotationItemId, awardedQty: qty })
    }
    if (lineTotal > item.quantity + 1e-6) {
      ElMessage.warning(`第 ${item.lineNo} 行中标合计 ${fmtNum(lineTotal)} 超过需求量 ${fmtNum(item.quantity)}`)
      return
    }
  }
  if (!items.length) {
    ElMessage.warning('请至少为一行填写中标数量')
    return
  }
  saving.value = true
  try {
    await saveInquiryAwardsApi(props.inquiryId, {
      commandId: crypto.randomUUID(),
      expectedRevision: comparison.value.revision,
      items
    })
    ElMessage.success('定标已保存')
    await reload()
    emit('refresh')
  } finally {
    saving.value = false
  }
}

async function generateOrders() {
  if (!comparison.value) return
  try {
    await ElMessageBox.confirm('按当前定标结果按供应商生成采购订单？', '生成采购订单', { type: 'warning' })
  } catch { return }
  generating.value = true
  try {
    const result = await generateInquiryPurchaseOrdersApi(props.inquiryId, {
      commandId: crypto.randomUUID(),
      expectedRevision: comparison.value.revision
    })
    ElMessage.success(result.replayed ? '采购订单已存在（命令重放）' : `已生成 ${result.orders.length} 张采购订单`)
    await reload()
    emit('refresh')
  } finally {
    generating.value = false
  }
}

async function submitGenerated() {
  if (!comparison.value) return
  try {
    await ElMessageBox.confirm('批量提交本次生成的采购订单进入审批？', '批量送审', { type: 'warning' })
  } catch { return }
  submitting.value = true
  try {
    const result = await submitGeneratedPurchaseOrdersApi(props.inquiryId, {
      commandId: crypto.randomUUID(),
      expectedRevision: comparison.value.revision
    })
    ElMessage.success(`提交完成：成功 ${result.submittedCount}，跳过 ${result.skippedCount}，失败 ${result.failedCount}`)
    await reload()
    emit('refresh')
  } finally {
    submitting.value = false
  }
}

watch(() => props.inquiryId, reload)
onMounted(reload)
</script>

<style scoped lang="scss">
.section-card { margin-bottom: 16px; }
.section-title { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; margin-bottom: 12px; }
.spacer { flex: 1; }
.hint-alert { margin-bottom: 12px; }
.generated-title { margin-top: 16px; }
.matrix { width: 100%; }
.quote-cell { display: flex; flex-direction: column; align-items: center; gap: 2px; }
.quote-price { font-weight: 600; }
.quote-meta { font-size: 12px; color: var(--el-text-color-secondary); }
.award-input { width: 120px; margin-top: 2px; }
.muted { color: var(--el-text-color-secondary); }
.text-success { color: var(--el-color-success); }
</style>