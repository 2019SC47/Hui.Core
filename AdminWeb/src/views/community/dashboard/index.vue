<template>
  <DomainHome
    title="社区工作台"
    description="内容运营与治理：先处理待审内容与异常"
    :todos="todos"
    :loading="loading"
    :error="partialError"
    @refresh="loadAll"
  >
    <template #insights>
      <header class="panel-head">
        <h2>视频状态分布</h2>
      </header>
      <div class="chart-body">
        <HomeChart :option="videoStatusOption" :height="280" />
      </div>
    </template>
  </DomainHome>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive } from 'vue'
import DomainHome, { type HomeTodo } from '@/components/common/DomainHome.vue'
import HomeChart from '@/components/common/HomeChart.vue'
import type { EChartsCoreOption } from 'echarts/core'
import { getVideosApi, getVideoCommentsApi, getDanmakuApi } from '@/api/video'
import { loadHomeCount, newHomeCount, type HomeCountItem } from '@/composables/homeCount'

const loading = computed(() => Object.values(counts).some(item => item.loading))
const counts = reactive<Record<string, HomeCountItem>>({
  auditing: newHomeCount(),
  rejected: newHomeCount(),
  offline: newHomeCount(),
  hiddenComments: newHomeCount(),
  disabledDanmaku: newHomeCount(),
  published: newHomeCount()
})

const partialError = computed(() => Object.values(counts).some(item => item.denied))

const VIDEO_STATUS_TEXT: Record<string, string> = {
  published: '已发布', auditing: '审核中', rejected: '已驳回', offline: '已下线'
}

const todos = computed<HomeTodo[]>(() => [
  { label: '待审视频', to: '/content/video?status=auditing', danger: true, ...metric(counts.auditing) },
  { label: '已驳回视频', to: '/content/video?status=rejected', ...metric(counts.rejected) },
  { label: '已隐藏评论', to: '/content/video-comment?status=hidden', ...metric(counts.hiddenComments) },
  { label: '已停用弹幕', to: '/content/danmaku', ...metric(counts.disabledDanmaku) }
])

function metric(item: HomeCountItem) {
  return { value: item.value, loading: item.loading, denied: item.denied }
}

const VIDEO_STATUSES = ['published', 'auditing', 'rejected', 'offline'] as const

const videoStatusOption = computed<EChartsCoreOption>(() => ({
  tooltip: { trigger: 'item' },
  legend: { bottom: 0, left: 'center' },
  series: [
    {
      name: '视频',
      type: 'pie',
      radius: ['42%', '68%'],
      center: ['50%', '44%'],
      itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
      label: { formatter: '{b}: {c}' },
      data: VIDEO_STATUSES.map(status => ({
        name: VIDEO_STATUS_TEXT[status],
        value: counts[status].denied ? 0 : counts[status].value
      }))
    }
  ]
}))

async function loadAll() {
  await Promise.all([
    loadHomeCount(counts.auditing, () => getVideosApi({ pageIndex: 1, pageSize: 1, status: 'auditing' })),
    loadHomeCount(counts.rejected, () => getVideosApi({ pageIndex: 1, pageSize: 1, status: 'rejected' })),
    loadHomeCount(counts.offline, () => getVideosApi({ pageIndex: 1, pageSize: 1, status: 'offline' })),
    loadHomeCount(counts.published, () => getVideosApi({ pageIndex: 1, pageSize: 1, status: 'published' })),
    loadHomeCount(counts.hiddenComments, () => getVideoCommentsApi({ pageIndex: 1, pageSize: 1, status: 'hidden' })),
    loadHomeCount(counts.disabledDanmaku, () => getDanmakuApi({ pageIndex: 1, pageSize: 1, enabled: false }))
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
