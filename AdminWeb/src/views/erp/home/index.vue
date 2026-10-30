<template>
  <DomainHome
    title="ERP 工作台"
    description="供应链与经营异常优先：先处理审批、收发货与付款待办"
    :todos="todos"
    :loading="loading"
    :error="partialError"
    @refresh="loadAll"
  >
    <template #insights>
      <header class="panel-head">
        <h2>采购订单状态分布</h2>
      </header>
      <div class="chart-body">
        <HomeChart :option="orderStatusOption" :height="280" />
      </div>
    </template>
  </DomainHome>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import DomainHome, { type HomeTodo } from '@/components/common/DomainHome.vue'
import HomeChart from '@/components/common/HomeChart.vue'
import type { EChartsCoreOption } from 'echarts/core'
import { statusText } from '@/views/erp/purchase/shared'
import {
  getPurchaseRequestsApi, getPurchaseOrdersApi, getInquiriesApi
} from '@/api/procurement'
import { getGoodsReceiptsApi, getStockReceiptsApi } from '@/api/erp-stock'
import { getPayablesApi, getPaymentRequestsApi } from '@/api/erp-finance'
import { getContractsApi } from '@/api/erp-contract'
import { loadHomeCount, newHomeCount, type HomeCountItem } from '@/composables/homeCount'

const loading = computed(() => Object.values(counts).some(item => item.loading))
const counts = reactive<Record<string, HomeCountItem>>({
  requestApproval: newHomeCount(),
  orderApproval: newHomeCount(),
  goodsReceiptConfirm: newHomeCount(),
  stockReceiptPost: newHomeCount(),
  paymentRequestApproval: newHomeCount(),
  payableUnpaid: newHomeCount(),
  inquiryOpen: newHomeCount(),
  contractSigned: newHomeCount(),
  order_draft: newHomeCount(),
  order_pending_approval: newHomeCount(),
  order_open: newHomeCount(),
  order_completed: newHomeCount(),
  order_closed: newHomeCount()
})

const partialError = computed(() => Object.values(counts).some(item => item.denied))

const todos = computed<HomeTodo[]>(() => [
  { label: '待审批请购', to: '/erp/purchase/request?status=PENDING_APPROVAL', ...metric(counts.requestApproval) },
  { label: '待审批采购订单', to: '/erp/purchase/order?status=PENDING_APPROVAL', ...metric(counts.orderApproval) },
  { label: '待确认收货单', to: '/erp/goods-receipts?status=DRAFT', danger: true, ...metric(counts.goodsReceiptConfirm) },
  { label: '待过账入库单', to: '/erp/stock-receipts?status=DRAFT', danger: true, ...metric(counts.stockReceiptPost) },
  { label: '待审批付款申请', to: '/erp/payment-requests?status=PENDING_APPROVAL', ...metric(counts.paymentRequestApproval) },
  { label: '未付款应付', to: '/erp/payables?status=UNPAID', danger: true, ...metric(counts.payableUnpaid) }
])

function metric(item: HomeCountItem) {
  return { value: item.value, loading: item.loading, denied: item.denied }
}

const orderStatuses = ['DRAFT', 'PENDING_APPROVAL', 'OPEN', 'COMPLETED', 'CLOSED'] as const

const orderStatusOption = computed<EChartsCoreOption>(() => ({
  tooltip: { trigger: 'item' },
  legend: { bottom: 0, left: 'center' },
  series: [
    {
      name: '采购订单',
      type: 'pie',
      radius: ['42%', '68%'],
      center: ['50%', '44%'],
      avoidLabelOverlap: true,
      itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
      label: { formatter: '{b}: {c}' },
      data: orderStatuses.map(status => ({
        name: statusText(status),
        value: counts[`order_${status.toLowerCase()}`]?.denied ? 0 : counts[`order_${status.toLowerCase()}`]?.value ?? 0
      }))
    }
  ]
}))

async function loadAll() {
  await Promise.all([
    loadHomeCount(counts.requestApproval, () => getPurchaseRequestsApi({ pageIndex: 1, pageSize: 1, status: 'PENDING_APPROVAL' })),
    loadHomeCount(counts.orderApproval, () => getPurchaseOrdersApi({ pageIndex: 1, pageSize: 1, status: 'PENDING_APPROVAL' })),
    loadHomeCount(counts.goodsReceiptConfirm, () => getGoodsReceiptsApi({ pageIndex: 1, pageSize: 1, status: 'DRAFT' })),
    loadHomeCount(counts.stockReceiptPost, () => getStockReceiptsApi({ pageIndex: 1, pageSize: 1, status: 'DRAFT' })),
    loadHomeCount(counts.paymentRequestApproval, () => getPaymentRequestsApi({ pageIndex: 1, pageSize: 1, status: 'PENDING_APPROVAL' })),
    loadHomeCount(counts.payableUnpaid, () => getPayablesApi({ pageIndex: 1, pageSize: 1, status: 'UNPAID' })),
    loadHomeCount(counts.inquiryOpen, () => getInquiriesApi({ pageIndex: 1, pageSize: 1, status: 'PUBLISHED' })),
    loadHomeCount(counts.contractSigned, () => getContractsApi({ pageIndex: 1, pageSize: 1, status: 'SIGNED' })),
    ...orderStatuses.map(status =>
      loadHomeCount(counts[`order_${status.toLowerCase()}`], () => getPurchaseOrdersApi({ pageIndex: 1, pageSize: 1, status }))
    )
  ])
}

onMounted(loadAll)
</script>

<style scoped lang="scss">
.panel-head {
  display: flex; justify-content: space-between; align-items: center;
  padding: 13px 20px;
  border-bottom: 1px solid var(--el-border-color-lighter);
  h2 { margin: 0; font-size: 14px; font-weight: 600; color: var(--el-text-color-primary); }
}
.chart-body { padding: 8px 12px 12px; }
</style>
