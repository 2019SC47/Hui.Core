<template>
  <DomainHome
    title="平台工作台"
    description="平台健康、账号安全与治理待办"
    :todos="todos"
    :loading="loading"
    :error="partialError"
    @refresh="loadAll"
  >
    <template #insights>
      <header class="panel-head">
        <h2>近 7 天登录结果</h2>
      </header>
      <div class="chart-body">
        <HomeChart :option="loginOption" :height="280" />
      </div>
    </template>
  </DomainHome>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive } from 'vue'
import DomainHome, { type HomeTodo } from '@/components/common/DomainHome.vue'
import HomeChart from '@/components/common/HomeChart.vue'
import type { EChartsCoreOption } from 'echarts/core'
import { getUsersApi } from '@/api/system'
import { getReportsApi } from '@/api/report'
import { getLoginLogsApi } from '@/api/loginLog'
import { getBlacklistApi } from '@/api/blacklist'
import { getMemberListApi } from '@/api/member'
import { loadHomeCount, newHomeCount, type HomeCountItem } from '@/composables/homeCount'

const loading = computed(() => Object.values(counts).some(item => item.loading))
const counts = reactive<Record<string, HomeCountItem>>({
  pendingReports: newHomeCount(),
  blacklist: newHomeCount(),
  users: newHomeCount(),
  members: newHomeCount(),
  loginSuccess: newHomeCount(),
  loginFailure: newHomeCount()
})

const partialError = computed(() => Object.values(counts).some(item => item.denied))

/** 近 7 天登录口径与登录日志页一致 */
const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString()

const todos = computed<HomeTodo[]>(() => [
  { label: '待处理举报', to: '/system/report?status=0', danger: true, ...metric(counts.pendingReports) },
  { label: '黑名单条目', to: '/system/blacklist', ...metric(counts.blacklist) },
  { label: '系统用户', to: '/system/user', ...metric(counts.users) },
  { label: '会员', to: '/system/member', ...metric(counts.members) }
])

function metric(item: HomeCountItem) {
  return { value: item.value, loading: item.loading, denied: item.denied }
}

const loginOption = computed<EChartsCoreOption>(() => ({
  tooltip: { trigger: 'item' },
  legend: { bottom: 0, left: 'center' },
  series: [
    {
      name: '登录',
      type: 'pie',
      radius: ['42%', '68%'],
      center: ['50%', '44%'],
      itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
      label: { formatter: '{b}: {c}' },
      color: ['#67c23a', '#f56c6c'],
      data: [
        { name: '登录成功', value: counts.loginSuccess.denied ? 0 : counts.loginSuccess.value },
        { name: '登录失败', value: counts.loginFailure.denied ? 0 : counts.loginFailure.value }
      ]
    }
  ]
}))

async function loadAll() {
  await Promise.all([
    loadHomeCount(counts.pendingReports, () => getReportsApi({ pageIndex: 1, pageSize: 1, status: 0 })),
    loadHomeCount(counts.blacklist, () => getBlacklistApi({ pageIndex: 1, pageSize: 1 })),
    loadHomeCount(counts.users, () => getUsersApi({ pageIndex: 1, pageSize: 1 })),
    loadHomeCount(counts.members, () => getMemberListApi({ pageIndex: 1, pageSize: 1 })),
    loadHomeCount(counts.loginSuccess, () => getLoginLogsApi({ pageIndex: 1, pageSize: 1, success: true, startAt: weekAgo })),
    loadHomeCount(counts.loginFailure, () => getLoginLogsApi({ pageIndex: 1, pageSize: 1, success: false, startAt: weekAgo }))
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
