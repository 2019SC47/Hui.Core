<script setup lang="ts">
import { getSupplyChainSnapshot } from '@/api/dashboard'
import { useSnapshot } from '@/composables/useSnapshot'
import MetricCard from '@/components/MetricCard.vue'
import ScreenShell from '@/components/ScreenShell.vue'
import StatePanel from '@/components/StatePanel.vue'

const { data, loading, error, stale, refresh } = useSnapshot(getSupplyChainSnapshot, 'supply-chain')
const number = (value: number) => new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 }).format(value)
const money = (value: number) => new Intl.NumberFormat('zh-CN', { notation: 'compact', maximumFractionDigits: 1 }).format(value)
const currencyAmounts = (items: { currencyCode: string; amount: number }[]) => items.map(x => `${x.currencyCode} ${money(x.amount)}`).join(' · ') || '—'
</script>

<template>
  <ScreenShell title="供应链驾驶舱" subtitle="从询价、采购到收货与付款的执行健康度" :data-as-of="data?.meta.dataAsOf" :stale="stale" :demo="data?.meta.isDemo">
    <StatePanel v-if="loading && !data" title="正在建立供应链快照" message="正在读取询价、订单、收货和付款聚合数据。" />
    <StatePanel v-else-if="error && !data" title="供应链快照读取失败" :message="error" kind="error" @retry="refresh" />
    <template v-else-if="data">
      <div v-if="stale" class="stale-banner">刷新暂时中断，当前展示最近一次成功快照。{{ error }}</div>
      <section class="metric-grid metric-grid--6">
        <MetricCard label="已发布询价" :value="data.rfq.publishedCount" :note="`${data.rfq.deadlinePassedCount} 笔已到报价截止`" />
        <MetricCard label="已提交报价" :value="data.quotations.submittedCount" :note="`共 ${data.quotations.totalCount} 份报价`" />
        <MetricCard label="执行中采购单" :value="data.purchaseOrders.pendingCount" :note="`总计 ${data.purchaseOrders.totalCount} 笔`" />
        <MetricCard label="采购金额" :value="currencyAmounts(data.purchaseOrders.orderedAmounts)" note="有效采购订单，按币种分列" />
        <MetricCard label="收货批次" :value="data.receipts.receiptCount" :note="`无拒收率 ${(data.receipts.cleanReceiptRate * 100).toFixed(1)}% · 拒收 ${data.receipts.rejectedLineCount} 行`" :tone="data.receipts.rejectedLineCount ? 'warning' : 'default'" />
        <MetricCard label="交付逾期" :value="data.purchaseOrders.overdueCount" note="未完全收货" :tone="data.purchaseOrders.overdueCount ? 'danger' : 'default'" />
      </section>

      <section class="dashboard-grid dashboard-grid--supply">
        <article class="panel flow-panel">
          <header><div><span class="panel-kicker">FLOW</span><h2>采购履约链</h2></div></header>
          <div class="flow-line">
            <div><span>询价</span><strong>{{ data.rfq.totalCount }}</strong><small>发布 {{ data.rfq.publishedCount }}</small></div>
            <i></i><div><span>报价</span><strong>{{ data.quotations.totalCount }}</strong><small>提交 {{ data.quotations.submittedCount }}</small></div>
            <i></i><div><span>采购订单</span><strong>{{ data.purchaseOrders.totalCount }}</strong><small>执行中 {{ data.purchaseOrders.pendingCount }}</small></div>
            <i></i><div><span>收货</span><strong>{{ data.receipts.receiptCount }}</strong><small>拒收行 {{ data.receipts.rejectedLineCount }}</small></div>
          </div>
          <div class="progress-block"><span>采购明细完成率 · {{ data.purchaseOrders.completedLineCount }} / {{ data.purchaseOrders.totalLineCount }} 行</span><strong>{{ (data.purchaseOrders.fulfillmentRate * 100).toFixed(1) }}%</strong>
            <div><i :style="{ width: `${data.purchaseOrders.fulfillmentRate * 100}%` }"></i></div>
          </div>
        </article>
        <article class="panel supplier-panel">
          <header><div><span class="panel-kicker">SUPPLIER</span><h2>供应商订单排行</h2></div></header>
          <div class="ranking-list">
            <div v-for="(supplier, index) in data.supplierRanking" :key="supplier.supplierId">
              <span class="rank-index">{{ String(index + 1).padStart(2, '0') }}</span>
              <div><strong>{{ supplier.supplierName }}</strong><small>{{ supplier.orderCount }} 笔订单 · 执行中 {{ supplier.openOrderCount }} · 逾期 {{ supplier.overdueOrderCount }}</small></div>
              <b>{{ currencyAmounts(supplier.orderedAmounts) }}</b>
            </div>
          </div>
        </article>
        <article class="panel coverage-panel">
          <header><div><span class="panel-kicker">UPSTREAM</span><h2>上游协同覆盖</h2></div></header>
          <div class="source-status"><span>供应商响应</span><b :class="{ off: !data.supplierResponses.available }">{{ data.supplierResponses.available ? '已接入' : '待接入' }}</b><small>{{ data.supplierResponses.reason }}</small></div>
          <div class="source-status"><span>ASN</span><b :class="{ off: !data.asn.available }">{{ data.asn.available ? '已接入' : '待接入' }}</b><small>{{ data.asn.reason }}</small></div>
        </article>
        <article class="panel finance-panel">
          <header><div><span class="panel-kicker">FINANCE</span><h2>应付与付款</h2></div></header>
          <template v-if="data.finance.canView">
            <div class="finance-lines"><div><span>未结应付</span><strong>{{ data.finance.outstandingPayables.map(x => `${x.currencyCode} ${money(x.amount)}`).join(' · ') || '—' }}</strong></div><div><span>累计付款</span><strong>{{ data.finance.paidAmounts.map(x => `${x.currencyCode} ${money(x.amount)}`).join(' · ') || '—' }}</strong></div></div>
          </template>
          <StatePanel v-else title="财务指标已隐藏" :message="data.finance.unavailableReason || '无权限'" />
        </article>
        <article class="panel risk-panel-wide">
          <header><div><span class="panel-kicker">EXCEPTION</span><h2>供应链异常</h2></div><b>{{ data.risks.length }}</b></header>
          <div v-if="data.risks.length" class="risk-list risk-list--horizontal"><div v-for="risk in data.risks" :key="risk.code" class="risk-row" :class="`risk-row--${risk.level}`"><span class="risk-row__count">{{ risk.count }}</span><div><strong>{{ risk.title }}</strong><p>{{ risk.description }}</p></div></div></div>
          <StatePanel v-else title="当前无高优先级异常" message="已接入采购链路未发现截止或交付逾期。" />
        </article>
      </section>
    </template>
  </ScreenShell>
</template>
