<template>
  <DomainHome
    title="会员购工作台"
    description="交易履约优先：先处理支付、发货与售后待办"
    :todos="todos"
    :loading="loading"
    :error="partialError"
    @refresh="loadAll"
  >
    <template #insights>
      <header class="panel-head">
        <h2>订单履约状态分布</h2>
      </header>
      <div class="chart-body">
        <HomeChart :option="orderStatusOption" :height="280" />
      </div>
    </template>
  </DomainHome>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive } from 'vue'
import DomainHome, { type HomeTodo } from '@/components/common/DomainHome.vue'
import HomeChart from '@/components/common/HomeChart.vue'
import type { EChartsCoreOption } from 'echarts/core'
import { getMallOrdersApi, getMallAfterSalesApi, getMallProductsApi } from '@/api/mall'
import { loadHomeCount, newHomeCount, type HomeCountItem } from '@/composables/homeCount'

const loading = computed(() => Object.values(counts).some(item => item.loading))
const counts = reactive<Record<string, HomeCountItem>>({
  awaitingPayment: newHomeCount(),
  awaitingDelivery: newHomeCount(),
  afterSaleReview: newHomeCount(),
  afterSaleRefund: newHomeCount(),
  productsOnShelf: newHomeCount(),
  order10: newHomeCount(),
  order20: newHomeCount(),
  order30: newHomeCount(),
  order40: newHomeCount(),
  order90: newHomeCount()
})

const partialError = computed(() => Object.values(counts).some(item => item.denied))

const ORDER_STATUS_TEXT: Record<number, string> = {
  10: '待支付', 20: '待发货', 30: '已发货', 40: '已完成', 90: '已取消'
}

const todos = computed<HomeTodo[]>(() => [
  { label: '待支付订单', to: '/mall/order?orderStatus=10', danger: true, ...metric(counts.awaitingPayment) },
  { label: '待发货订单', to: '/mall/order?orderStatus=20', ...metric(counts.awaitingDelivery) },
  { label: '售后待审核', to: '/mall/after-sale?status=0', danger: true, ...metric(counts.afterSaleReview) },
  { label: '售后待退款', to: '/mall/after-sale?status=1', danger: true, ...metric(counts.afterSaleRefund) }
])

function metric(item: HomeCountItem) {
  return { value: item.value, loading: item.loading, denied: item.denied }
}

const ORDER_STATUSES = [10, 20, 30, 40, 90] as const

const orderStatusOption = computed<EChartsCoreOption>(() => ({
  tooltip: { trigger: 'item' },
  legend: { bottom: 0, left: 'center' },
  series: [
    {
      name: '订单',
      type: 'pie',
      radius: ['42%', '68%'],
      center: ['50%', '44%'],
      itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
      label: { formatter: '{b}: {c}' },
      data: ORDER_STATUSES.map(status => ({
        name: ORDER_STATUS_TEXT[status],
        value: counts[`order${status}`].denied ? 0 : counts[`order${status}`].value
      }))
    }
  ]
}))

async function loadAll() {
  await Promise.all([
    loadHomeCount(counts.awaitingPayment, () => getMallOrdersApi({ pageIndex: 1, pageSize: 1, orderStatus: 10 })),
    loadHomeCount(counts.awaitingDelivery, () => getMallOrdersApi({ pageIndex: 1, pageSize: 1, orderStatus: 20 })),
    loadHomeCount(counts.afterSaleReview, () => getMallAfterSalesApi({ pageIndex: 1, pageSize: 1, status: 0 })),
    loadHomeCount(counts.afterSaleRefund, () => getMallAfterSalesApi({ pageIndex: 1, pageSize: 1, status: 1 })),
    loadHomeCount(counts.productsOnShelf, () => getMallProductsApi({ pageIndex: 1, pageSize: 1, status: 1 })),
    ...ORDER_STATUSES.map(status =>
      loadHomeCount(counts[`order${status}`], () => getMallOrdersApi({ pageIndex: 1, pageSize: 1, orderStatus: status }))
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
