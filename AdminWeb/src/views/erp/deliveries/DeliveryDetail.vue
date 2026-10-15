<template>
  <div class="page" v-loading="loading">
    <header class="page-header">
      <div class="header-info">
        <h2 class="page-title">
          {{ detail?.deliveryNo || '发货单详情' }}
          <el-tag v-if="detail" :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
        </h2>
        <p class="page-desc">按销售订单发货；过账后扣减订单可发货量，过账不可撤销</p>
      </div>
      <div class="header-actions">
        <el-button @click="goBack">返回列表</el-button>
        <el-button v-if="detail && detail.status === 'DRAFT'" type="primary" :loading="posting" @click="handlePost">发货过账</el-button>
      </div>
    </header>

    <template v-if="detail">
      <el-card shadow="never" class="section-card">
        <div class="section-title">基本信息</div>
        <el-descriptions :column="3" border size="small">
          <el-descriptions-item label="发货单号">{{ detail.deliveryNo }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="版本">V{{ detail.revision }}</el-descriptions-item>
          <el-descriptions-item label="来源销售订单">
            <el-link v-if="detail.salesOrderId" type="primary" @click="goSalesOrder">{{ salesOrderNo || '查看来源销售订单' }}</el-link>
            <span v-else>—</span>
          </el-descriptions-item>
          <el-descriptions-item label="发货仓储">{{ warehouseLabel }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ fmtDateTime(detail.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="过账时间">{{ detail.postedAt ? fmtDateTime(detail.postedAt) : '—' }}</el-descriptions-item>
        </el-descriptions>
      </el-card>

      <el-card shadow="never" class="section-card">
        <div class="section-title">发货明细</div>
        <el-table :data="detail.items || []" border size="small">
          <el-table-column prop="lineNo" label="#" width="50" align="center" />
          <el-table-column label="物料" min-width="200" show-overflow-tooltip>
            <template #default="{ row }">{{ materialLabel(row as ErpDeliveryLine) }}</template>
          </el-table-column>
          <el-table-column prop="quantity" label="发货数量" width="130" align="right" />
          <template #empty>
            <EmptyState description="该发货单没有明细" />
          </template>
        </el-table>
      </el-card>

      <el-card shadow="never" class="section-card">
        <div class="section-title">单据关系</div>
        <ErpDocumentRelationPanel type="DELIVERY" :document-id="detail.id" />
      </el-card>
    </template>

    <ErrorState v-else-if="loadError" @retry="loadDetail" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getDeliveryApi, postDeliveryApi, getSalesOrderApi, type ErpDeliveryRow, type ErpDeliveryLine } from '@/api/erp-sales'
import { statusText, statusTag, fmtDateTime } from '../purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import ErpDocumentRelationPanel from '../components/ErpDocumentRelationPanel.vue'

const route = useRoute()
const router = useRouter()
const deliveryId = computed(() => String(route.params.id || ''))

const detail = ref<ErpDeliveryRow | null>(null)
const loading = ref(false)
const loadError = ref(false)
const posting = ref(false)
const salesOrderNo = ref('')

const warehouseLabel = computed(() => {
  if (!detail.value) return '—'
  const { warehouseName, warehouseCode } = detail.value
  return warehouseName ? `${warehouseName}（${warehouseCode}）` : '—'
})

function materialLabel(line: ErpDeliveryLine): string {
  return line.materialName ? `${line.materialName}（${line.materialCode}）` : '—'
}

async function loadDetail() {
  if (!deliveryId.value) return
  loading.value = true
  loadError.value = false
  try {
    const delivery = await getDeliveryApi(deliveryId.value)
    detail.value = delivery
    await loadSalesOrderNo(delivery.salesOrderId)
  } catch {
    loadError.value = true
    detail.value = null
  } finally {
    loading.value = false
  }
}

/** 列表/详情只持有来源销售订单 Id，补一次查询换取可读单号 */
async function loadSalesOrderNo(salesOrderId: string) {
  salesOrderNo.value = ''
  if (!salesOrderId) return
  try {
    salesOrderNo.value = (await getSalesOrderApi(salesOrderId)).orderNo
  } catch {
    salesOrderNo.value = ''
  }
}

function goBack() {
  router.push('/erp/deliveries')
}

function goSalesOrder() {
  if (detail.value) router.push(`/erp/sales-orders/${detail.value.salesOrderId}`)
}

async function handlePost() {
  if (!detail.value) return
  try {
    await ElMessageBox.confirm(
      `确认发货单「${detail.value.deliveryNo}」过账？过账后扣减销售订单可发货量，且不可撤销。`,
      '发货过账', { type: 'warning' }
    )
  } catch { return }
  posting.value = true
  try {
    await postDeliveryApi(detail.value.id, { commandId: crypto.randomUUID(), expectedRevision: detail.value.revision })
    ElMessage.success('发货单已过账')
    await loadDetail()
  } finally {
    posting.value = false
  }
}

watch(deliveryId, loadDetail)

onMounted(loadDetail)
</script>

<style scoped lang="scss">
.section-card { margin-bottom: 16px; }
.section-title { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; margin-bottom: 12px; }
</style>
