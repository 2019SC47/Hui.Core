<template>
  <DomainHome
    title="OA 工作台"
    description="个人办公与行政运行：先处理审批中的行政单据"
    :todos="todos"
    :loading="loading"
    :error="partialError"
    @refresh="loadAll"
  >
    <template #insights>
      <header class="panel-head">
        <h2>行政单据审批分布</h2>
      </header>
      <div class="chart-body">
        <HomeChart :option="requestOption" :height="280" />
      </div>
    </template>
  </DomainHome>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive } from 'vue'
import DomainHome, { type HomeTodo } from '@/components/common/DomainHome.vue'
import HomeChart from '@/components/common/HomeChart.vue'
import type { EChartsCoreOption } from 'echarts/core'
import { getOaLeavesApi, getOaTripsApi, getOaExpensesApi, getNoticesApi } from '@/api/oa'
import { loadHomeCount, newHomeCount, type HomeCountItem } from '@/composables/homeCount'

const loading = computed(() => Object.values(counts).some(item => item.loading))
const counts = reactive<Record<string, HomeCountItem>>({
  leaveReview: newHomeCount(),
  tripReview: newHomeCount(),
  expenseReview: newHomeCount(),
  leaveApproved: newHomeCount(),
  tripApproved: newHomeCount(),
  expenseApproved: newHomeCount(),
  noticeDraft: newHomeCount()
})

const partialError = computed(() => Object.values(counts).some(item => item.denied))

const REQUEST_TYPES = [
  { key: 'leave', label: '请假', api: getOaLeavesApi },
  { key: 'trip', label: '出差', api: getOaTripsApi },
  { key: 'expense', label: '报销', api: getOaExpensesApi }
] as const

const todos = computed<HomeTodo[]>(() => [
  { label: '请假审批中', to: '/oa/request?status=1', ...metric(counts.leaveReview) },
  { label: '出差审批中', to: '/oa/request?status=1', ...metric(counts.tripReview) },
  { label: '报销审批中', to: '/oa/request?status=1', ...metric(counts.expenseReview) }
])

function metric(item: HomeCountItem) {
  return { value: item.value, loading: item.loading, denied: item.denied }
}

/** 审批中 / 已批准 分组柱状图，口径与行政单据页 status 筛选一致 */
const requestOption = computed<EChartsCoreOption>(() => ({
  tooltip: { trigger: 'axis' },
  legend: { bottom: 0, left: 'center' },
  grid: { left: 40, right: 20, top: 30, bottom: 52 },
  xAxis: { type: 'category', data: REQUEST_TYPES.map(type => type.label) },
  yAxis: { type: 'value', minInterval: 1 },
  series: [
    {
      name: '审批中',
      type: 'bar',
      barMaxWidth: 36,
      itemStyle: { color: '#409eff', borderRadius: [4, 4, 0, 0] },
      data: REQUEST_TYPES.map(type => (counts[`${type.key}Review`].denied ? 0 : counts[`${type.key}Review`].value))
    },
    {
      name: '已批准',
      type: 'bar',
      barMaxWidth: 36,
      itemStyle: { color: '#67c23a', borderRadius: [4, 4, 0, 0] },
      data: REQUEST_TYPES.map(type => (counts[`${type.key}Approved`].denied ? 0 : counts[`${type.key}Approved`].value))
    }
  ]
}))

async function loadAll() {
  await Promise.all([
    ...REQUEST_TYPES.map(type =>
      loadHomeCount(counts[`${type.key}Review`], () => type.api({ pageIndex: 1, pageSize: 1, status: 1 }))
    ),
    ...REQUEST_TYPES.map(type =>
      loadHomeCount(counts[`${type.key}Approved`], () => type.api({ pageIndex: 1, pageSize: 1, status: 2 }))
    ),
    loadHomeCount(counts.noticeDraft, () => getNoticesApi({ pageIndex: 1, pageSize: 1, status: 0 }))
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
