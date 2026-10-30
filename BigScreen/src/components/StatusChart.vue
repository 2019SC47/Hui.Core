<script setup lang="ts">
import * as echarts from 'echarts'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { StatusCount } from '@/types/dashboard'

const props = defineProps<{ data: StatusCount[]; labels?: Record<string, string> }>()
const root = ref<HTMLDivElement>()
let chart: echarts.ECharts | null = null
let observer: ResizeObserver | null = null

function render() {
  if (!root.value) return
  // 整屏会被 ScaleBox 放大到 2K/4K，canvas 位图必须预留更高像素密度，否则扇形与图例发虚
  chart ||= echarts.init(root.value, undefined, {
    devicePixelRatio: Math.max(window.devicePixelRatio || 1, 2)
  })
  chart.setOption({
    animationDuration: 450,
    tooltip: { trigger: 'item' },
    legend: { bottom: 0, textStyle: { color: '#a6aebc', fontSize: 12 }, itemWidth: 9, itemHeight: 9 },
    series: [{
      type: 'pie',
      radius: ['58%', '78%'],
      center: ['50%', '43%'],
      label: { show: false },
      itemStyle: { borderWidth: 3, borderColor: '#1a1e26' },
      data: props.data.map(item => ({ name: props.labels?.[item.status] || item.status, value: item.count }))
    }]
  })
}

watch(() => props.data, render, { deep: true })
onMounted(() => {
  render()
  if (root.value) {
    observer = new ResizeObserver(() => chart?.resize())
    observer.observe(root.value)
  }
})
onBeforeUnmount(() => {
  observer?.disconnect()
  chart?.dispose()
})
</script>

<template>
  <div class="status-chart">
    <div ref="root" class="status-chart__canvas"></div>
    <p v-if="!data.length" class="status-chart__empty">暂无数据</p>
  </div>
</template>
