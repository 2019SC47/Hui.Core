<template>
  <div class="page" v-loading="loading">
    <header class="page-header">
      <div class="header-info">
        <h2 class="page-title">
          {{ detail?.documentNo || '入库单详情' }}
          <el-tag v-if="detail" :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
        </h2>
        <p class="page-desc">按已确认收货单入库；过账后增加现存量并写入库存流水，过账不可撤销</p>
      </div>
      <div class="header-actions">
        <el-button @click="goBack">返回列表</el-button>
        <el-button v-if="detail && detail.status === 'DRAFT'" type="primary" :loading="posting" @click="handlePost">过账</el-button>
      </div>
    </header>

    <template v-if="detail">
      <el-card shadow="never" class="section-card">
        <div class="section-title">基本信息</div>
        <el-descriptions :column="3" border size="small">
          <el-descriptions-item label="入库单号">{{ detail.documentNo }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="版本">V{{ detail.revision }}</el-descriptions-item>
          <el-descriptions-item label="来源收货单">
            <el-link v-if="detail.sourceId" type="primary" @click="goGoodsReceipt">{{ sourceReceiptNo || '查看来源收货单' }}</el-link>
            <span v-else>—</span>
          </el-descriptions-item>
          <el-descriptions-item label="入库仓储">{{ warehouseLabel }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ fmtDateTime(detail.createdAt) }}</el-descriptions-item>
        </el-descriptions>
      </el-card>

      <el-card shadow="never" class="section-card">
        <div class="section-title">
          入库明细
          <span class="amount">入库金额合计：{{ totalAmount }}</span>
        </div>
        <el-table :data="detail.items || []" border size="small">
          <el-table-column prop="lineNo" label="#" width="50" align="center" />
          <el-table-column label="物料" min-width="200" show-overflow-tooltip>
            <template #default="{ row }">{{ materialLabel(row as ErpStockLine) }}</template>
          </el-table-column>
          <el-table-column prop="quantity" label="入库数量" width="120" align="right" />
          <el-table-column prop="unitCost" label="单位成本" width="120" align="right" />
          <el-table-column prop="amount" label="入库金额" width="130" align="right" />
          <template #empty>
            <EmptyState description="该入库单没有明细" />
          </template>
        </el-table>
      </el-card>

      <el-card shadow="never" class="section-card">
        <div class="section-title">来源关系</div>
        <ErpDocumentRelationPanel type="STOCK_RECEIPT" :document-id="detail.id" />
      </el-card>
    </template>

    <ErrorState v-else-if="loadError" @retry="loadDetail" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getStockReceiptApi, postStockReceiptApi, getGoodsReceiptApi, type ErpStockDocumentRow, type ErpStockLine } from '@/api/erp-stock'
import { statusText, statusTag, fmtDateTime } from '../purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import ErpDocumentRelationPanel from '../components/ErpDocumentRelationPanel.vue'

const route = useRoute()
const router = useRouter()
const receiptId = computed(() => String(route.params.id || ''))

const detail = ref<ErpStockDocumentRow | null>(null)
const loading = ref(false)
const loadError = ref(false)
const posting = ref(false)
const sourceReceiptNo = ref('')

/** 单据头已带仓储名称与编码，无需再拉仓储候选 */
const warehouseLabel = computed(() => {
  if (!detail.value) return '—'
  const { warehouseName, warehouseCode } = detail.value
  return warehouseName ? `${warehouseName}（${warehouseCode}）` : '—'
})

const totalAmount = computed(() => {
  if (!detail.value?.items?.length) return '0'
  return detail.value.items.reduce((acc, item) => acc + item.amount, 0).toFixed(2)
})

/** 行级物料名称与编码由 Core 回填，避免详情页全量拉主数据 */
function materialLabel(line: ErpStockLine): string {
  return line.materialName ? `${line.materialName}（${line.materialCode}）` : '—'
}

async function loadDetail() {
  if (!receiptId.value) return
  loading.value = true
  loadError.value = false
  try {
    const receipt = await getStockReceiptApi(receiptId.value)
    detail.value = receipt
    await loadSourceReceiptNo(receipt.sourceId)
  } catch {
    loadError.value = true
    detail.value = null
  } finally {
    loading.value = false
  }
}

/** 列表/详情只持有来源收货单 Id，补一次查询换取可读单号 */
async function loadSourceReceiptNo(sourceId: string) {
  sourceReceiptNo.value = ''
  if (!sourceId) return
  try {
    sourceReceiptNo.value = (await getGoodsReceiptApi(sourceId)).documentNo
  } catch {
    sourceReceiptNo.value = ''
  }
}

function goBack() {
  router.push('/erp/stock-receipts')
}

function goGoodsReceipt() {
  if (detail.value) router.push(`/erp/goods-receipts/${detail.value.sourceId}`)
}

async function handlePost() {
  if (!detail.value) return
  try {
    await ElMessageBox.confirm(
      `确认入库单「${detail.value.documentNo}」过账？过账后增加库存现存量并写入流水，且不可撤销。`,
      '入库过账', { type: 'warning' }
    )
  } catch { return }
  posting.value = true
  try {
    await postStockReceiptApi(detail.value.id, { commandId: crypto.randomUUID(), expectedRevision: detail.value.revision })
    ElMessage.success('入库单已过账')
    await loadDetail()
  } finally {
    posting.value = false
  }
}

watch(receiptId, loadDetail)

onMounted(loadDetail)
</script>

<style scoped lang="scss">
.section-card { margin-bottom: 16px; }
.section-title { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; margin-bottom: 12px; }
.amount { margin-left: auto; font-size: 13px; color: var(--el-color-danger); font-weight: normal; }
</style>