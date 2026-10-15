<template>
  <div class="page" v-loading="loading">
    <header class="page-header">
      <div class="header-info">
        <h2 class="page-title">
          {{ detail?.transferNo || '调拨单详情' }}
          <el-tag v-if="detail" :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
        </h2>
        <p class="page-desc">仓间调拨；过账后两端同时过账并写入库存流水，过账不可撤销</p>
      </div>
      <div class="header-actions">
        <el-button @click="goBack">返回列表</el-button>
        <el-button v-if="detail && detail.status === 'DRAFT'" type="primary" :loading="posting" @click="handlePost">过账</el-button>
        <el-button v-if="detail && detail.status === 'DRAFT'" type="danger" :loading="cancelling" @click="handleCancel">作废</el-button>
      </div>
    </header>

    <template v-if="detail">
      <el-card shadow="never" class="section-card">
        <div class="section-title">基本信息</div>
        <el-descriptions :column="3" border size="small">
          <el-descriptions-item label="调拨单号">{{ detail.transferNo }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="版本">V{{ detail.revision }}</el-descriptions-item>
          <el-descriptions-item label="调出仓储">{{ fromWarehouseLabel }}</el-descriptions-item>
          <el-descriptions-item label="调入仓储">{{ toWarehouseLabel }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ fmtDateTime(detail.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="过账时间">{{ detail.postedAt ? fmtDateTime(detail.postedAt) : '—' }}</el-descriptions-item>
          <el-descriptions-item label="备注">{{ detail.remark || '—' }}</el-descriptions-item>
        </el-descriptions>
      </el-card>

      <el-card shadow="never" class="section-card">
        <div class="section-title">调拨明细</div>
        <el-table :data="detail.items || []" border size="small">
          <el-table-column prop="lineNo" label="#" width="50" align="center" />
          <el-table-column label="物料" min-width="200" show-overflow-tooltip>
            <template #default="{ row }">{{ materialLabel(row as ErpStockTransferLine) }}</template>
          </el-table-column>
          <el-table-column prop="quantity" label="调拨数量" width="130" align="right" />
          <template #empty>
            <EmptyState description="该调拨单没有明细" />
          </template>
        </el-table>
      </el-card>

      <el-card shadow="never" class="section-card">
        <div class="section-title">单据关系</div>
        <ErpDocumentRelationPanel type="STOCK_TRANSFER" :document-id="detail.id" />
      </el-card>
    </template>

    <ErrorState v-else-if="loadError" @retry="loadDetail" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getStockTransferApi, postStockTransferApi, cancelStockTransferApi, type ErpStockTransferRow, type ErpStockTransferLine
} from '@/api/erp-stock'
import { statusText, statusTag, fmtDateTime } from '../purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import ErpDocumentRelationPanel from '../components/ErpDocumentRelationPanel.vue'

const route = useRoute()
const router = useRouter()
const transferId = computed(() => String(route.params.id || ''))

const detail = ref<ErpStockTransferRow | null>(null)
const loading = ref(false)
const loadError = ref(false)
const posting = ref(false)
const cancelling = ref(false)

const fromWarehouseLabel = computed(() => {
  if (!detail.value) return '—'
  const { fromWarehouseName, fromWarehouseCode } = detail.value
  return fromWarehouseName ? `${fromWarehouseName}（${fromWarehouseCode}）` : '—'
})

const toWarehouseLabel = computed(() => {
  if (!detail.value) return '—'
  const { toWarehouseName, toWarehouseCode } = detail.value
  return toWarehouseName ? `${toWarehouseName}（${toWarehouseCode}）` : '—'
})

function materialLabel(line: ErpStockTransferLine): string {
  return line.materialName ? `${line.materialName}（${line.materialCode}）` : '—'
}

async function loadDetail() {
  if (!transferId.value) return
  loading.value = true
  loadError.value = false
  try {
    detail.value = await getStockTransferApi(transferId.value)
  } catch {
    loadError.value = true
    detail.value = null
  } finally {
    loading.value = false
  }
}

function goBack() {
  router.push('/erp/stock-transfers')
}

async function handlePost() {
  if (!detail.value) return
  try {
    await ElMessageBox.confirm(
      `确认调拨单「${detail.value.transferNo}」过账？过账后调出/调入仓储同时增减现存量并写入流水，且不可撤销。`,
      '调拨过账', { type: 'warning' }
    )
  } catch { return }
  posting.value = true
  try {
    await postStockTransferApi(detail.value.id, { commandId: crypto.randomUUID(), expectedRevision: detail.value.revision })
    ElMessage.success('调拨单已过账')
    await loadDetail()
  } finally {
    posting.value = false
  }
}

async function handleCancel() {
  if (!detail.value) return
  try {
    await ElMessageBox.confirm(
      `确认作废调拨单「${detail.value.transferNo}」？作废后该单不再生效。`,
      '调拨作废', { type: 'warning', confirmButtonText: '确认作废', cancelButtonText: '取消' }
    )
  } catch { return }
  cancelling.value = true
  try {
    await cancelStockTransferApi(detail.value.id, detail.value.revision)
    ElMessage.success('调拨单已作废')
    await loadDetail()
  } finally {
    cancelling.value = false
  }
}

watch(transferId, loadDetail)

onMounted(loadDetail)
</script>

<style scoped lang="scss">
.section-card { margin-bottom: 16px; }
.section-title { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; margin-bottom: 12px; }
</style>
