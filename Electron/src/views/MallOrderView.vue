<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';

import * as mallApi from '@/api/modules/mall';
import MallPayDialog from '@/components/MallPayDialog.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { MallOrderStatuses, type MallOrderDto } from '@/types/mall';

/** 订单列表：状态 tab 筛选 + 加载更多，行内支付/取消/确认收货，数据对齐 Core /v1/mall/orders */

const router = useRouter();

const PAGE_SIZE = 10;

const STATUS_TABS: { label: string; value: number | null; name: string }[] = [
  { label: '全部', value: null, name: 'all' },
  { label: '待付款', value: MallOrderStatuses.PendingPayment, name: '0' },
  { label: '待尾款', value: MallOrderStatuses.PendingFinalPayment, name: '1' },
  { label: '待发货', value: MallOrderStatuses.PendingShipment, name: '2' },
  { label: '已发货', value: MallOrderStatuses.Shipped, name: '3' },
  { label: '已完成', value: MallOrderStatuses.Completed, name: '4' },
];

const STATUS_LABELS: Record<number, string> = {
  [MallOrderStatuses.PendingPayment]: '待付款',
  [MallOrderStatuses.PendingFinalPayment]: '待尾款',
  [MallOrderStatuses.PendingShipment]: '待发货',
  [MallOrderStatuses.Shipped]: '已发货',
  [MallOrderStatuses.Completed]: '已完成',
  [MallOrderStatuses.Canceled]: '已取消',
  [MallOrderStatuses.Refunded]: '已退款',
};

const PAYMENT_LABELS: Record<number, string> = { 0: '未支付', 1: '部分支付', 2: '已支付', 3: '已退款' };

const activeTab = ref('all');
const items = ref<MallOrderDto[]>([]);
const totalCount = ref(0);
const pageIndex = ref(1);
const loading = ref(true);
const loadingMore = ref(false);
const failed = ref(false);
const actingOrderId = ref('');

const hasMore = computed(() => items.value.length < totalCount.value);
const currentStatus = computed(() => STATUS_TABS.find((tab) => tab.name === activeTab.value)?.value ?? null);

const payDialogVisible = ref(false);
const payingOrder = ref<MallOrderDto | null>(null);

const canPay = (order: MallOrderDto) =>
  order.orderStatus === MallOrderStatuses.PendingPayment ||
  order.orderStatus === MallOrderStatuses.PendingFinalPayment;

function openPay(order: MallOrderDto) {
  payingOrder.value = order;
  payDialogVisible.value = true;
}

const firstCover = computed(() => (order: MallOrderDto) => order.items[0]?.cover ?? '');

function formatPrice(value: number): string {
  return `¥${value.toFixed(2)}`;
}

function formatTime(value: string | null): string {
  return value ? value.slice(0, 16).replace('T', ' ') : '';
}

async function load() {
  pageIndex.value = 1;
  loading.value = true;
  failed.value = false;
  try {
    const result = await mallApi.getOrders({
      pageIndex: 1,
      pageSize: PAGE_SIZE,
      status: currentStatus.value ?? undefined,
    });
    items.value = result.items;
    totalCount.value = result.totalCount;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function loadMore() {
  if (loadingMore.value || !hasMore.value) return;
  loadingMore.value = true;
  try {
    const next = pageIndex.value + 1;
    const result = await mallApi.getOrders({
      pageIndex: next,
      pageSize: PAGE_SIZE,
      status: currentStatus.value ?? undefined,
    });
    items.value = [...items.value, ...result.items];
    totalCount.value = result.totalCount;
    pageIndex.value = next;
  } finally {
    loadingMore.value = false;
  }
}

watch(activeTab, () => {
  pageIndex.value = 1;
  void load();
});

async function cancelOrder(order: MallOrderDto) {
  try {
    await ElMessageBox.confirm(`取消订单 ${order.orderNo}？已创建的订单将作废。`, '取消订单', {
      type: 'warning',
      confirmButtonText: '取消订单',
      cancelButtonText: '再想想',
    });
  } catch {
    return;
  }
  actingOrderId.value = order.id;
  try {
    await mallApi.cancelOrder(order.id);
    ElMessage.success('订单已取消');
    await load();
  } finally {
    actingOrderId.value = '';
  }
}

async function completeOrder(order: MallOrderDto) {
  actingOrderId.value = order.id;
  try {
    await mallApi.completeOrder(order.id);
    ElMessage.success('已确认收货');
    await load();
  } finally {
    actingOrderId.value = '';
  }
}

onMounted(() => {
  void load();
});
</script>

<template>
  <div class="mall-orders-page">
    <div class="inner">
      <header class="head">
        <div class="head-titles">
          <h2 class="page-title">我的订单</h2>
          <p class="page-subtitle">支付功能将在下一批次开放，当前可查看与管理订单</p>
        </div>
        <el-button size="small" @click="$router.back()">返回</el-button>
      </header>

      <el-tabs v-model="activeTab" class="status-tabs">
        <el-tab-pane v-for="tab in STATUS_TABS" :key="tab.name" :label="tab.label" :name="tab.name" />
      </el-tabs>

      <StateLoading v-if="loading" :rows="5" />
      <StateError v-else-if="failed" description="订单加载失败" @retry="load" />
      <StateEmpty v-else-if="!items.length" description="暂无订单" />
      <template v-else>
        <ul class="order-list">
          <li v-for="order in items" :key="order.id" class="order-card">
            <div class="order-head" @click="router.push({ name: 'mall-order-detail', params: { id: order.id } })">
              <span class="order-no">订单号 {{ order.orderNo }}</span>
              <span class="order-time">{{ formatTime(order.createdAt) }}</span>
              <span class="order-status" :class="`status-${order.orderStatus}`">
                {{ STATUS_LABELS[order.orderStatus] ?? '未知' }}
                <template v-if="order.orderStatus !== MallOrderStatuses.Canceled && order.orderStatus !== MallOrderStatuses.Refunded">
                  · {{ PAYMENT_LABELS[order.paymentStatus] ?? '' }}
                </template>
              </span>
            </div>
            <div class="order-body" @click="router.push({ name: 'mall-order-detail', params: { id: order.id } })">
              <img v-if="firstCover(order)" :src="firstCover(order)" class="cover" alt="" />
              <span v-else class="cover cover-placeholder">无图</span>
              <div class="order-goods">
                <span class="goods-name ellipsis-1">{{ order.items[0]?.productName ?? '—' }}</span>
                <span v-if="order.items.length > 1" class="goods-more">等 {{ order.items.length }} 种商品</span>
              </div>
              <span class="order-amount">
                <span class="payable">{{ formatPrice(order.payableAmount) }}</span>
                <span v-if="order.memberDiscountAmount > 0" class="discount">会员已省 {{ formatPrice(order.memberDiscountAmount) }}</span>
              </span>
            </div>
            <div class="order-actions">
              <el-button
                v-if="canPay(order)"
                type="primary"
                size="small"
                @click="openPay(order)"
              >
                去支付
              </el-button>
              <el-button
                v-if="order.orderStatus === MallOrderStatuses.PendingPayment"
                size="small"
                :loading="actingOrderId === order.id"
                @click="cancelOrder(order)"
              >
                取消订单
              </el-button>
              <el-button
                v-if="order.orderStatus === MallOrderStatuses.Shipped"
                type="primary"
                size="small"
                :loading="actingOrderId === order.id"
                @click="completeOrder(order)"
              >
                确认收货
              </el-button>
              <el-button size="small" @click="router.push({ name: 'mall-order-detail', params: { id: order.id } })">
                订单详情
              </el-button>
            </div>
          </li>
        </ul>
        <div v-if="hasMore" class="load-more">
          <el-button :loading="loadingMore" @click="loadMore">加载更多</el-button>
        </div>
        <div class="after-sale-entry">
          <a @click="router.push({ name: 'mall-after-sale' })">售后记录</a>
        </div>
      </template>
    </div>

    <MallPayDialog
      v-model:visible="payDialogVisible"
      :order="payingOrder"
      @paid="load"
    />
  </div>
</template>

<style scoped>
.mall-orders-page {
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

.status-tabs :deep(.el-tabs__header) {
  margin-bottom: 0;
}

.order-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.order-card {
  border: 1px solid var(--border-line);
  border-radius: 10px;
  background: var(--bg-panel);
  overflow: hidden;
}

.order-head {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 16px;
  background: var(--bg-panel-subtle);
  font-size: 12px;
  color: var(--text-secondary);
  cursor: pointer;
}

.order-no {
  color: var(--text-primary);
  font-weight: 500;
}

.order-status {
  margin-left: auto;
  font-weight: 600;
}

.status-0,
.status-1 {
  color: var(--el-color-warning);
}

.status-2 {
  color: var(--el-color-primary);
}

.status-3 {
  color: var(--el-color-primary);
}

.status-4 {
  color: var(--el-color-success);
}

.status-5,
.status-6 {
  color: var(--text-placeholder);
}

.order-body {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  cursor: pointer;
}

.cover {
  width: 56px;
  height: 56px;
  flex: none;
  border-radius: 6px;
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

.order-goods {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.goods-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.goods-more {
  font-size: 11px;
  color: var(--text-secondary);
}

.order-amount {
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.payable {
  font-size: 15px;
  font-weight: 700;
  color: var(--el-color-danger);
}

.discount {
  font-size: 11px;
  color: var(--el-color-success);
}

.order-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 0 16px 12px;
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 6px 0 2px;
}

.after-sale-entry {
  display: flex;
  justify-content: center;
  font-size: 12px;
}

.after-sale-entry a {
  color: var(--text-secondary);
  cursor: pointer;
}

.after-sale-entry a:hover {
  color: var(--el-color-primary);
}
</style>
