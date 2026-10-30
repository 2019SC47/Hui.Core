<script setup lang="ts">
import { computed } from 'vue'
import { getExecutiveSnapshot } from '@/api/dashboard'
import { formatMoney } from '@/app/format'
import { useSnapshot } from '@/composables/useSnapshot'
import MetricCard from '@/components/MetricCard.vue'
import ScreenShell from '@/components/ScreenShell.vue'
import StatePanel from '@/components/StatePanel.vue'
import StatusChart from '@/components/StatusChart.vue'

const { data, loading, error, stale, refresh } = useSnapshot(getExecutiveSnapshot, 'executive')
const currencyAmounts = (items: { currencyCode: string; amount: number }[]) => items.map(x => `${x.currencyCode} ${formatMoney(x.amount)}`).join(' · ') || '—'
const payable = computed(() => data.value?.finance.outstandingPayables.map(x => `${x.currencyCode} ${formatMoney(x.amount)}`).join(' · ') || '—')
const purchaseStatusLabels: Record<string, string> = {
  DRAFT: '草稿', PENDING_APPROVAL: '审批中', RETURNED: '已退回', REJECTED: '已驳回', TERMINATED: '已终止',
  OPEN: '执行中', PARTIALLY_RECEIVED: '部分收货', RECEIVED: '已收货', CLOSED: '已关闭', CANCELED: '已取消'
}
const salesStatusLabels: Record<string, string> = {
  OPEN: '待发货', DELIVERING: '发货中', COMPLETED: '已完成', CANCELED: '已取消'
}
</script>

<template>
  <ScreenShell title="经营总览" subtitle="订单、库存、合同、项目与资金压力的统一经营视角" :data-as-of="data?.meta.dataAsOf" :timezone="data?.meta.timezone" :stale="stale" :error="error" :demo="data?.meta.isDemo">
    <StatePanel v-if="loading && !data" title="正在建立经营快照" message="正在读取当前组织的业务聚合数据。" />
    <StatePanel v-else-if="error && !data" title="经营快照读取失败" :message="error" kind="error" @retry="refresh" />
    <template v-else-if="data">
      <div v-if="stale" class="stale-banner">实时刷新暂时中断，当前保留最近一次成功快照。{{ error }}</div>
      <section class="metric-grid metric-grid--6">
        <MetricCard label="采购订单" :value="data.procurement.orderCount" :note="`${data.procurement.openOrderCount} 笔执行中`" />
        <MetricCard label="采购金额" :value="currencyAmounts(data.procurement.orderedAmounts)" :note="`已收货 ${currencyAmounts(data.procurement.receivedAmounts)}`" />
        <MetricCard label="执行中销售单" :value="data.sales.openOrderCount" :note="`共 ${data.sales.orderCount} 笔销售订单`" />
        <MetricCard label="库存物料" :value="data.inventory.materialCount" note="按物料跨仓去重" />
        <MetricCard label="低库存" :value="data.inventory.lowStockMaterialCount" note="低于安全库存" :tone="data.inventory.lowStockMaterialCount ? 'warning' : 'default'" />
        <MetricCard label="逾期项目" :value="data.projects.overdueCount" :note="`${data.projects.activeCount} 个启用项目`" :tone="data.projects.overdueCount ? 'danger' : 'default'" />
      </section>

      <section class="dashboard-grid dashboard-grid--executive">
        <article class="panel panel--chart">
          <header><div><span class="panel-kicker">PROCUREMENT</span><h2>采购订单状态</h2></div><b>{{ data.procurement.orderCount }}</b></header>
          <StatusChart :data="data.procurement.statuses" :labels="purchaseStatusLabels" />
        </article>
        <article class="panel panel--chart">
          <header><div><span class="panel-kicker">SALES</span><h2>销售订单状态</h2></div><b>{{ data.sales.orderCount }}</b></header>
          <StatusChart :data="data.sales.statuses" :labels="salesStatusLabels" />
        </article>
        <article class="panel panel--finance">
          <header><div><span class="panel-kicker">FINANCE</span><h2>资金压力</h2></div></header>
          <div v-if="data.finance.canView" class="finance-stack">
            <div><span>未结应付</span><strong>{{ payable }}</strong></div>
            <div><span>累计付款</span><strong>{{ data.finance.paidAmounts.map(x => `${x.currencyCode} ${formatMoney(x.amount)}`).join(' · ') || '—' }}</strong></div>
          </div>
          <StatePanel v-else title="财务指标已隐藏" :message="data.finance.unavailableReason || '无权限'" />
        </article>
        <article class="panel panel--risk">
          <header><div><span class="panel-kicker">RISK</span><h2>风险雷达</h2></div><b>{{ data.risks.length }}</b></header>
          <div v-if="data.risks.length" class="risk-list">
            <div v-for="risk in data.risks" :key="risk.code" class="risk-row" :class="`risk-row--${risk.level}`">
              <span class="risk-row__count">{{ risk.count }}</span><div><strong>{{ risk.title }}</strong><p>{{ risk.description }}</p></div>
            </div>
          </div>
          <StatePanel v-else title="当前无高优先级风险" message="基于已接入 ERP 事实未发现逾期或安全库存异常。" />
        </article>
        <article class="panel panel--events">
          <header><div><span class="panel-kicker">ACTIVITY</span><h2>最新业务事件</h2></div></header>
          <div v-if="data.recentEvents.length" class="event-list">
            <div v-for="item in data.recentEvents" :key="`${item.type}-${item.title}-${item.occurredAt}`" class="event-row">
              <span>{{ item.type === 'purchase-order' ? '采' : item.type === 'sales-order' ? '销' : '收' }}</span>
              <div><strong>{{ item.title }}</strong><p>{{ item.description }}</p></div>
              <time>{{ new Date(item.occurredAt).toLocaleString('zh-CN', { hour12: false }) }}</time>
            </div>
          </div>
          <p v-else class="panel-empty">暂无业务事件</p>
        </article>
        <article class="panel panel--coverage">
          <header><div><span class="panel-kicker">COVERAGE</span><h2>经营数据覆盖</h2></div></header>
          <div class="coverage-list">
            <div><span>合同</span><strong>{{ data.contracts.signedCount }} / {{ data.contracts.contractCount }}</strong><small>已签 / 全部 · {{ currencyAmounts(data.contracts.signedAmounts) }}</small></div>
            <div><span>应收</span><strong>{{ data.receivable.available ? '已接入' : '待接入' }}</strong><small>{{ data.receivable.reason }}</small></div>
            <div><span>预算</span><strong>{{ data.budget.available ? '已接入' : '待接入' }}</strong><small>{{ data.budget.reason }}</small></div>
          </div>
        </article>
      </section>
    </template>
  </ScreenShell>
</template>
