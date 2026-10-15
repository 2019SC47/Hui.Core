<template>
  <div class="page" v-loading="loading">
    <header class="page-header">
      <div class="header-info">
        <h2 class="page-title">
          {{ detail?.orderNo || '销售订单详情' }}
          <el-tag v-if="detail" :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
        </h2>
        <p class="page-desc">销售订单全链路：明细、发货进度与上下游单据关系</p>
      </div>
      <div class="header-actions">
        <el-button @click="goBack">返回列表</el-button>
      </div>
    </header>

    <template v-if="detail">
      <el-card shadow="never" class="section-card">
        <div class="section-title">基本信息</div>
        <el-descriptions :column="3" border size="small">
          <el-descriptions-item label="订单编号">{{ detail.orderNo }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="版本">V{{ detail.revision }}</el-descriptions-item>
          <el-descriptions-item label="客户">{{ customerLabel }}</el-descriptions-item>
          <el-descriptions-item label="关联项目">
            {{ detail.projectName ? `${detail.projectName}（${detail.projectNo}）` : '—' }}
          </el-descriptions-item>
          <el-descriptions-item label="订单日期">{{ detail.orderDate || '—' }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ fmtDateTime(detail.createdAt) }}</el-descriptions-item>
        </el-descriptions>
      </el-card>

      <el-card shadow="never" class="section-card">
        <div class="section-title">
          订单明细
          <span class="amount">订单金额合计：{{ formatAmount(orderAmount) }}</span>
        </div>
        <el-table :data="detail.items || []" border size="small">
          <el-table-column prop="lineNo" label="#" width="50" align="center" />
          <el-table-column label="物料" min-width="200" show-overflow-tooltip>
            <template #default="{ row }">{{ materialLabel(row as ErpSalesOrderLine) }}</template>
          </el-table-column>
          <el-table-column label="单位" width="80" align="center">
            <template #default="{ row }">{{ (row as ErpSalesOrderLine).uomName || '—' }}</template>
          </el-table-column>
          <el-table-column prop="quantity" label="订单数量" width="110" align="right" />
          <el-table-column prop="deliveredQty" label="已发货" width="110" align="right" />
          <el-table-column label="发货进度" width="150">
            <template #default="{ row }">
              <el-progress
                :percentage="rowDeliveredPercent(row as ErpSalesOrderLine)"
                :stroke-width="10"
                :status="rowDeliveredPercent(row as ErpSalesOrderLine) >= 100 ? 'success' : undefined"
              />
            </template>
          </el-table-column>
          <el-table-column prop="unitPrice" label="单价" width="120" align="right" />
          <el-table-column label="金额" width="130" align="right">
            <template #default="{ row }">{{ formatAmount(lineAmount(row as ErpSalesOrderLine)) }}</template>
          </el-table-column>
          <template #empty>
            <EmptyState description="该订单没有明细" />
          </template>
        </el-table>
      </el-card>

      <el-card shadow="never" class="section-card">
        <div class="section-title">单据关系</div>
        <ErpDocumentRelationPanel type="SALES_ORDER" :document-id="detail.id" />
      </el-card>
    </template>

    <ErrorState v-else-if="loadError" @retry="loadDetail" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getSalesOrderApi, type ErpSalesOrderRow, type ErpSalesOrderLine } from '@/api/erp-sales'
import { statusText, statusTag, fmtDateTime } from '../purchase/shared'
import { formatAmount } from '@/utils/format'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import ErpDocumentRelationPanel from '../components/ErpDocumentRelationPanel.vue'

const route = useRoute()
const router = useRouter()
const orderId = computed(() => String(route.params.id || ''))

const detail = ref<ErpSalesOrderRow | null>(null)
const loading = ref(false)
const loadError = ref(false)

const customerLabel = computed(() => {
  if (!detail.value) return '—'
  return detail.value.customerName ? `${detail.value.customerName}（${detail.value.customerCode}）` : '—'
})

const orderAmount = computed(() =>
  (detail.value?.items || []).reduce((acc, line) => acc + lineAmount(line), 0))

function lineAmount(line: ErpSalesOrderLine): number {
  return Number((line.quantity * line.unitPrice).toFixed(2))
}

function rowDeliveredPercent(line: ErpSalesOrderLine): number {
  if (!line.quantity) return 0
  return Math.min(100, Math.round((line.deliveredQty / line.quantity) * 100))
}

function materialLabel(line: ErpSalesOrderLine): string {
  return line.materialName ? `${line.materialName}（${line.materialCode}）` : '—'
}

async function loadDetail() {
  if (!orderId.value) return
  loading.value = true
  loadError.value = false
  try {
    detail.value = await getSalesOrderApi(orderId.value)
  } catch {
    loadError.value = true
    detail.value = null
  } finally {
    loading.value = false
  }
}

function goBack() {
  router.push('/erp/sales-orders')
}

watch(orderId, loadDetail)

onMounted(loadDetail)
</script>

<style scoped lang="scss">
.section-card { margin-bottom: 16px; }
.section-title { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; margin-bottom: 12px; }
.amount { margin-left: auto; font-size: 13px; color: var(--el-color-danger); font-weight: normal; }
</style>
