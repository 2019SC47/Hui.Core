<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';

import * as mallApi from '@/api/modules/mall';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import {
  MallAfterSaleStatuses,
  MallAfterSaleTypes,
  MallOrderStatuses,
  type MallAfterSaleDetailDto,
} from '@/types/mall';

/** 售后详情：进度时间线只由 Core 真实时间戳推导，缺时间的节点不显示时间 */

const router = useRouter();

const afterSaleId = computed(() => String(router.currentRoute.value.params.id ?? ''));

const detail = ref<MallAfterSaleDetailDto | null>(null);
const loading = ref(true);
const failed = ref(false);
const canceling = ref(false);

const STATUS_LABELS: Record<number, string> = {
  [MallAfterSaleStatuses.Pending]: '待处理',
  [MallAfterSaleStatuses.Approved]: '已同意',
  [MallAfterSaleStatuses.Rejected]: '已拒绝',
  [MallAfterSaleStatuses.Refunded]: '已退款',
  [MallAfterSaleStatuses.Canceled]: '已撤销',
};

const TYPE_LABELS: Record<number, string> = {
  [MallAfterSaleTypes.Refund]: '仅退款',
  [MallAfterSaleTypes.ReturnRefund]: '退货退款',
};

const ORDER_STATUS_LABELS: Record<number, string> = {
  [MallOrderStatuses.PendingPayment]: '待付款',
  [MallOrderStatuses.PendingFinalPayment]: '待尾款',
  [MallOrderStatuses.PendingShipment]: '待发货',
  [MallOrderStatuses.Shipped]: '已发货',
  [MallOrderStatuses.Completed]: '已完成',
  [MallOrderStatuses.Canceled]: '已取消',
  [MallOrderStatuses.Refunded]: '已退款',
};

function formatPrice(value: number): string {
  return `¥${value.toFixed(2)}`;
}

function formatTime(value: string | null): string {
  return value ? value.slice(0, 16).replace('T', ' ') : '';
}

interface AfterSaleTimelineNode {
  key: string;
  label: string;
  time: string;
  detail: string;
  done: boolean;
  danger?: boolean;
}

const timeline = computed<AfterSaleTimelineNode[]>(() => {
  const current = detail.value;
  if (!current) return [];

  const nodes: AfterSaleTimelineNode[] = [
    { key: 'created', label: '提交申请', time: formatTime(current.createdAt), detail: '', done: true },
  ];

  if (current.status === MallAfterSaleStatuses.Canceled) {
    nodes.push({
      key: 'canceled',
      label: '已撤销',
      time: formatTime(current.canceledAt),
      detail: '',
      done: true,
      danger: true,
    });
    return nodes;
  }

  if (current.handledAt) {
    nodes.push({
      key: 'handled',
      label: current.status === MallAfterSaleStatuses.Rejected ? '平台拒绝' : '平台同意',
      time: formatTime(current.handledAt),
      detail: current.adminRemark ? `回复：${current.adminRemark}` : '',
      done: true,
      danger: current.status === MallAfterSaleStatuses.Rejected,
    });
  } else {
    nodes.push({
      key: 'pending',
      label: '平台处理中',
      time: '',
      detail: '',
      done: false,
    });
  }

  if (current.status === MallAfterSaleStatuses.Refunded) {
    nodes.push({
      key: 'refunded',
      label: '退款完成',
      time: formatTime(current.refundedAt),
      detail: `已退款 ${formatPrice(current.refundAmount)}`,
      done: true,
    });
  }

  return nodes;
});

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    detail.value = await mallApi.getAfterSale(afterSaleId.value);
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function cancelAfterSale() {
  const current = detail.value;
  if (!current || canceling.value) return;
  try {
    await ElMessageBox.confirm(`撤销售后申请 ${current.afterSaleNo}？`, '撤销申请', {
      type: 'warning',
      confirmButtonText: '撤销',
      cancelButtonText: '再想想',
    });
  } catch {
    return;
  }
  canceling.value = true;
  try {
    await mallApi.cancelAfterSale(current.id);
    ElMessage.success('已撤销');
    await load();
  } finally {
    canceling.value = false;
  }
}

onMounted(() => {
  void load();
});
</script>

<template>
  <div class="after-sale-detail-page">
    <div class="inner">
      <header class="head">
        <div class="head-titles">
          <h2 class="page-title">售后详情</h2>
          <p v-if="detail" class="page-subtitle">{{ detail.afterSaleNo }}</p>
        </div>
        <el-button size="small" @click="router.push({ name: 'mall-after-sale' })">售后记录</el-button>
      </header>

      <StateLoading v-if="loading" :rows="4" />
      <StateError v-else-if="failed" description="售后详情加载失败" @retry="load" />
      <StateEmpty v-else-if="!detail" description="售后单不存在" />
      <template v-else>
        <section class="card summary-card">
          <div class="summary-head">
            <span class="summary-type">{{ TYPE_LABELS[detail.type] ?? '—' }}</span>
            <span class="summary-status" :class="`status-${detail.status}`">
              {{ STATUS_LABELS[detail.status] ?? '未知' }}
            </span>
          </div>
          <p class="summary-amount">{{ formatPrice(detail.refundAmount) }}</p>
          <p class="summary-order">
            订单
            <a @click="router.push({ name: 'mall-order-detail', params: { id: detail.orderId } })">
              {{ detail.orderNo }}
            </a>
            <span class="order-status">{{ ORDER_STATUS_LABELS[detail.orderStatus] ?? '—' }}</span>
          </p>
        </section>

        <section class="card">
          <h3 class="card-title">处理进度</h3>
          <ol class="timeline">
            <li
              v-for="node in timeline"
              :key="node.key"
              class="timeline-node"
              :class="{ done: node.done, danger: node.danger }"
            >
              <span class="dot"></span>
              <div class="node-body">
                <p class="node-label">
                  {{ node.label }}
                  <span v-if="node.time" class="node-time">{{ node.time }}</span>
                </p>
                <p v-if="node.detail" class="node-detail">{{ node.detail }}</p>
              </div>
            </li>
          </ol>
        </section>

        <section class="card">
          <h3 class="card-title">售后商品</h3>
          <div class="goods-line">
            <img v-if="detail.firstItemCover" :src="detail.firstItemCover" :alt="detail.firstItemName ?? ''" class="cover" />
            <span v-else class="cover cover-placeholder">无图</span>
            <div class="goods-main">
              <span class="goods-name ellipsis-1">{{ detail.firstItemName ?? '—' }}</span>
              <span class="goods-sub">共 {{ detail.itemCount }} 类商品 · {{ detail.totalQuantity }} 件</span>
            </div>
          </div>
          <p class="reason">申请理由：{{ detail.reason }}</p>
        </section>

        <section v-if="detail.refunds.length" class="card">
          <h3 class="card-title">退款流水</h3>
          <ul class="refund-list">
            <li v-for="refund in detail.refunds" :key="refund.id" class="refund-item">
              <span class="refund-provider">{{ refund.provider }}</span>
              <span class="refund-no">{{ refund.transactionNo ?? '—' }}</span>
              <span class="refund-amount">{{ formatPrice(refund.amount) }}</span>
              <span class="refund-time">{{ formatTime(refund.refundedAt) }}</span>
            </li>
          </ul>
        </section>

        <div v-if="detail.status === MallAfterSaleStatuses.Pending" class="actions">
          <el-button type="danger" plain :loading="canceling" @click="cancelAfterSale">撤销申请</el-button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.after-sale-detail-page {
  height: 100%;
  overflow: auto;
  background: var(--bg-app);
}

.inner {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 860px;
  margin: 0 auto;
  padding: 20px 24px 32px;
}

.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.page-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
}

.page-subtitle {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.card {
  padding: 14px 16px;
  border: 1px solid var(--border-line);
  border-radius: 10px;
  background: var(--bg-panel);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.card-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.summary-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.summary-type {
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
}

.summary-status {
  font-size: 12px;
  font-weight: 600;
}

.status-0 {
  color: var(--el-color-warning);
}

.status-1 {
  color: var(--el-color-primary);
}

.status-2,
.status-4 {
  color: var(--text-placeholder);
}

.status-3 {
  color: var(--el-color-success);
}

.summary-amount {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  color: var(--el-color-danger);
}

.summary-order {
  margin: 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.summary-order a {
  color: var(--text-secondary);
  cursor: pointer;
}

.summary-order a:hover {
  color: var(--el-color-primary);
}

.order-status {
  margin-left: 8px;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--bg-panel-subtle);
}

.timeline {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.timeline-node {
  position: relative;
  display: flex;
  gap: 10px;
  padding-left: 4px;
}

.timeline-node .dot {
  flex: none;
  width: 9px;
  height: 9px;
  margin-top: 5px;
  border-radius: 50%;
  background: var(--border-line);
}

.timeline-node.done .dot {
  background: var(--el-color-primary);
}

.timeline-node.danger .dot {
  background: var(--el-color-danger);
}

.timeline-node:not(:last-child)::after {
  content: '';
  position: absolute;
  left: 8px;
  top: 16px;
  bottom: -16px;
  width: 1px;
  background: var(--border-line);
}

.node-body {
  min-width: 0;
}

.node-label {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.timeline-node.danger .node-label {
  color: var(--el-color-danger);
}

.node-time {
  margin-left: 8px;
  font-size: 11px;
  font-weight: 400;
  color: var(--text-placeholder);
}

.node-detail {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--text-secondary);
  line-height: 1.5;
}

.goods-line {
  display: flex;
  align-items: center;
  gap: 10px;
}

.cover {
  flex: none;
  width: 44px;
  height: 44px;
  border-radius: 8px;
  object-fit: cover;
  background: var(--bg-panel-subtle);
}

.cover-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: var(--text-placeholder);
}

.goods-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.goods-name {
  font-size: 13px;
  color: var(--text-primary);
}

.goods-sub {
  font-size: 11px;
  color: var(--text-secondary);
}

.reason {
  margin: 0;
  padding: 8px 10px;
  border-radius: 6px;
  background: var(--bg-panel-subtle);
  font-size: 12px;
  color: var(--text-regular);
  line-height: 1.6;
}

.refund-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.refund-item {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: var(--text-secondary);
}

.refund-provider {
  flex: none;
  color: var(--text-primary);
}

.refund-no {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.refund-amount {
  flex: none;
  font-weight: 600;
  color: var(--el-color-danger);
}

.refund-time {
  flex: none;
  color: var(--text-placeholder);
}

.actions {
  display: flex;
  justify-content: flex-end;
}
</style>
