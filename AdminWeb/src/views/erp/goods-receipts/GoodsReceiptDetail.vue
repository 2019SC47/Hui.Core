<template>
  <div class="page" v-loading="loading">
    <header class="page-header">
      <div class="header-info">
        <h2 class="page-title">
          {{ detail?.documentNo || '收货单详情' }}
          <el-tag v-if="detail" :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
        </h2>
        <p class="page-desc">登记采购订单到货数量；确认后累计订单合格收货量并生成可入库余额</p>
      </div>
      <div class="header-actions">
        <el-button @click="goBack">返回列表</el-button>
        <el-button v-if="detail && detail.status === 'DRAFT'" type="primary" :loading="confirming" @click="handleConfirm">确认收货</el-button>
      </div>
    </header>

    <template v-if="detail">
      <el-card shadow="never" class="section-card">
        <div class="section-title">基本信息</div>
        <el-descriptions :column="3" border size="small">
          <el-descriptions-item label="收货单号">{{ detail.documentNo }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="版本">V{{ detail.revision }}</el-descriptions-item>
          <el-descriptions-item label="采购订单">
            <el-link v-if="purchaseOrderNo" type="primary" @click="goPurchaseOrder">{{ purchaseOrderNo }}</el-link>
            <span v-else>—</span>
          </el-descriptions-item>
          <el-descriptions-item label="收货仓储">{{ warehouseLabel }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ fmtDateTime(detail.createdAt) }}</el-descriptions-item>
        </el-descriptions>
      </el-card>

      <el-card shadow="never" class="section-card">
        <div class="section-title">
          收货明细
          <span class="amount">到货合计：{{ totalArrived }}</span>
        </div>
        <el-table :data="detail.items || []" border size="small">
          <el-table-column prop="lineNo" label="#" width="50" align="center" />
          <el-table-column label="物料" min-width="200" show-overflow-tooltip>
            <template #default="{ row }">{{ materialLabel(row as ErpStockLine) }}</template>
          </el-table-column>
          <el-table-column prop="arrivedQty" label="到货量" width="110" align="right" />
          <el-table-column prop="acceptedQty" label="合格量" width="110" align="right" />
          <el-table-column prop="rejectedQty" label="拒收量" width="110" align="right" />
          <el-table-column prop="stockedQty" label="已入库量" width="110" align="right" />
          <el-table-column prop="unitCost" label="单位成本" width="120" align="right" />
          <template #empty>
            <EmptyState description="该收货单没有明细" />
          </template>
        </el-table>
      </el-card>

      <el-card shadow="never" class="section-card">
        <div class="section-title">来源关系</div>
        <ErpDocumentRelationPanel type="GOODS_RECEIPT" :document-id="detail.id" />
      </el-card>
    </template>

    <ErrorState v-else-if="loadError" @retry="loadDetail" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getGoodsReceiptApi, confirmGoodsReceiptApi, type ErpStockDocumentRow, type ErpStockLine } from '@/api/erp-stock'
import { getPurchaseOrderApi } from '@/api/procurement'
import { statusText, statusTag, fmtDateTime } from '../purchase/shared'
import ErrorState from '@/components/common/ErrorState.vue'
import ErpDocumentRelationPanel from '../components/ErpDocumentRelationPanel.vue'

const route = useRoute()
const router = useRouter()
const receiptId = computed(() => String(route.params.id || ''))

const detail = ref<ErpStockDocumentRow | null>(null)
const loading = ref(false)
const loadError = ref(false)
const confirming = ref(false)
const purchaseOrderNo = ref('')

/** 单据头已带仓储名称与编码，无需再拉仓储候选 */
const warehouseLabel = computed(() => {
  if (!detail.value) return '—'
  const { warehouseName, warehouseCode } = detail.value
  return warehouseName ? `${warehouseName}（${warehouseCode}）` : '—'
})

/** 行级物料名称与编码由 Core 回填，避免详情页全量拉主数据 */
function materialLabel(line: ErpStockLine): string {
  return line.materialName ? `${line.materialName}（${line.materialCode}）` : '—'
}

const totalArrived = computed(() => {
  if (!detail.value?.items?.length) return '0'
  return detail.value.items.reduce((acc, item) => acc + item.arrivedQty, 0).toFixed(4)
})

async function loadDetail() {
  if (!receiptId.value) return
  loading.value = true
  loadError.value = false
  try {
    const receipt = await getGoodsReceiptApi(receiptId.value)
    detail.value = receipt
    await loadPurchaseOrderNo(receipt.sourceId)
  } catch {
    loadError.value = true
    detail.value = null
  } finally {
    loading.value = false
  }
}

/** 列表/详情只持有采购订单 Id，补一次订单查询换取可读单号并支持跳转 */
async function loadPurchaseOrderNo(sourceId: string) {
  purchaseOrderNo.value = ''
  if (!sourceId) return
  try {
    purchaseOrderNo.value = (await getPurchaseOrderApi(sourceId)).orderNo
  } catch {
    purchaseOrderNo.value = ''
  }
}

function goBack() {
  router.push('/erp/goods-receipts')
}

function goPurchaseOrder() {
  if (detail.value) router.push(`/erp/purchase/order/${detail.value.sourceId}`)
}

async function handleConfirm() {
  if (!detail.value) return
  try {
    await ElMessageBox.confirm(
      `确认收货单「${detail.value.documentNo}」的到货数量？确认后累计采购订单合格收货量。`,
      '确认收货', { type: 'warning' }
    )
  } catch { return }
  confirming.value = true
  try {
    await confirmGoodsReceiptApi(detail.value.id, { commandId: crypto.randomUUID(), expectedRevision: detail.value.revision })
    ElMessage.success('收货单已确认')
    await loadDetail()
  } finally {
    confirming.value = false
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