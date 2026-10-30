<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';

import * as mallApi from '@/api/modules/mall';
import MallPayDialog from '@/components/MallPayDialog.vue';
import { openExternal } from '@/platform/desktop';
import { buildTrackingUrl } from '@/utils/mallTracking';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import {
  MallAfterSaleStatuses,
  MallOrderStatuses,
  type MallDeliveryCompanyDto,
  type MallOrderDetailDto,
} from '@/types/mall';

/** 订单详情：支付、金额、收货信息、物流、商品明细与售后申请，数据对齐 Core /v1/mall/orders/{id} */

const router = useRouter();

const orderId = computed(() => String(router.currentRoute.value.params.id ?? ''));

const order = ref<MallOrderDetailDto | null>(null);
const companies = ref<MallDeliveryCompanyDto[]>([]);
const companiesFailed = ref(false);
const loading = ref(true);
const failed = ref(false);
const acting = ref(false);

const trackingUrl = computed(() => {
  const delivery = order.value?.delivery;
  if (!delivery?.deliveryCompanyId) {
    return null;
  }
  const company = companies.value.find((item) => item.id === delivery.deliveryCompanyId);
  return buildTrackingUrl(company?.trackingUrlTemplate, delivery.trackingNo);
});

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

const PREORDER_LABELS: Record<number, string> = {
  0: '无',
  1: '待付定金',
  2: '等待尾款期',
  3: '待付尾款',
  4: '已完成',
};

function formatPrice(value: number): string {
  return `¥${value.toFixed(2)}`;
}

function formatTime(value: string | null): string {
  return value ? value.slice(0, 16).replace('T', ' ') : '—';
}

interface OrderTimelineNode {
  key: string;
  label: string;
  time: string;
  detail: string;
  done: boolean;
}

/** 时间线节点仅由 Core 给出的真实时间戳与金额推导，缺失时间不补造 */
const orderTimeline = computed<OrderTimelineNode[]>(() => {
  const current = order.value;
  if (!current) return [];

  const isPreorder = current.preorderStatus >= 1;
  const nodes: OrderTimelineNode[] = [
    { key: 'created', label: '下单成功', time: formatTime(current.createdAt), detail: '', done: true },
    {
      key: 'pay',
      label: isPreorder ? '支付定金' : '支付订单',
      time: '',
      detail: current.paidAmount > 0 ? `已支付 ${formatPrice(current.paidAmount)}` : '未支付',
      done: current.paidAmount > 0,
    },
  ];

  if (current.finalPayStartAt) {
    nodes.push({
      key: 'final-pay',
      label: '尾款支付窗口',
      time: `${formatTime(current.finalPayStartAt)} ~ ${formatTime(current.finalPayEndAt)}`,
      detail: '',
      done: current.orderStatus > MallOrderStatuses.PendingFinalPayment,
    });
  }

  if (current.expireAt && current.orderStatus === MallOrderStatuses.PendingPayment) {
    nodes.push({ key: 'expire', label: '付款截止', time: formatTime(current.expireAt), detail: '', done: false });
  }

  nodes.push({
    key: 'shipped',
    label: '商家发货',
    time: current.shippedAt ? formatTime(current.shippedAt) : '',
    detail: current.delivery ? `${current.delivery.company} · ${current.delivery.trackingNo}` : '',
    done: Boolean(current.shippedAt),
  });

  if (current.orderStatus === MallOrderStatuses.Canceled) {
    nodes.push({ key: 'canceled', label: '订单已取消', time: '', detail: '', done: true });
  } else if (current.orderStatus === MallOrderStatuses.Refunded) {
    nodes.push({
      key: 'refunded',
      label: '订单已退款',
      time: '',
      detail: `已退款 ${formatPrice(current.refundedAmount)}`,
      done: true,
    });
  } else {
    nodes.push({
      key: 'completed',
      label: '订单完成',
      time: '',
      detail: '',
      done: current.orderStatus === MallOrderStatuses.Completed,
    });
  }

  return nodes;
});

const canCancel = computed(() => order.value?.orderStatus === MallOrderStatuses.PendingPayment);
const canComplete = computed(() => order.value?.orderStatus === MallOrderStatuses.Shipped);
const canPay = computed(
  () =>
    order.value &&
    (order.value.orderStatus === MallOrderStatuses.PendingPayment ||
      order.value.orderStatus === MallOrderStatuses.PendingFinalPayment),
);

/** 可申请售后：待尾款/待发货/已发货/已完成，且无处理中的售后（Core 规则） */
const canApplyAfterSale = computed(() => {
  if (!order.value) return false;
  if (![1, 2, 3, 4].includes(order.value.orderStatus)) return false;
  return (
    order.value.afterSaleStatus !== MallAfterSaleStatuses.Pending &&
    order.value.afterSaleStatus !== MallAfterSaleStatuses.Approved
  );
});

const payDialogVisible = ref(false);
const afterSaleDialogVisible = ref(false);
const afterSaleReason = ref('');
const applyingAfterSale = ref(false);

const AFTER_SALE_STATUS_LABELS: Record<number, string> = {
  [MallAfterSaleStatuses.Pending]: '待处理',
  [MallAfterSaleStatuses.Approved]: '已同意',
  [MallAfterSaleStatuses.Rejected]: '已拒绝',
  [MallAfterSaleStatuses.Refunded]: '已退款',
  [MallAfterSaleStatuses.Canceled]: '已撤销',
};

const AFTER_SALE_TYPE_LABELS: Record<number, string> = { 0: '仅退款', 1: '退货退款' };

async function applyAfterSale() {
  if (!order.value || applyingAfterSale.value) return;
  const reason = afterSaleReason.value.trim();
  if (!reason) {
    ElMessage.warning('请填写售后原因');
    return;
  }
  applyingAfterSale.value = true;
  try {
    await mallApi.createAfterSale(order.value.id, { reason });
    ElMessage.success('售后申请已提交');
    afterSaleDialogVisible.value = false;
    afterSaleReason.value = '';
    await load();
  } finally {
    applyingAfterSale.value = false;
  }
}

async function load() {
  loading.value = true;
  failed.value = false;
  companiesFailed.value = false;
  try {
    const detail = await mallApi.getOrder(orderId.value);
    order.value = detail;
    const companyId = detail.delivery?.deliveryCompanyId;
    if (!companyId) {
      companies.value = [];
    } else {
      try {
        companies.value = await mallApi.getDeliveryCompanies();
      } catch {
        companies.value = [];
        companiesFailed.value = true;
      }
    }
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function openTracking(): Promise<void> {
  if (!trackingUrl.value) {
    return;
  }
  try {
    await openExternal(trackingUrl.value);
  } catch {
    ElMessage.error('无法打开物流跟踪页面');
  }
}

async function cancelOrder() {
  if (!order.value) return;
  try {
    await ElMessageBox.confirm(`取消订单 ${order.value.orderNo}？`, '取消订单', {
      type: 'warning',
      confirmButtonText: '取消订单',
      cancelButtonText: '再想想',
    });
  } catch {
    return;
  }
  acting.value = true;
  try {
    await mallApi.cancelOrder(order.value.id);
    ElMessage.success('订单已取消');
    await load();
  } finally {
    acting.value = false;
  }
}

async function completeOrder() {
  if (!order.value) return;
  acting.value = true;
  try {
    await mallApi.completeOrder(order.value.id);
    ElMessage.success('已确认收货');
    await load();
  } finally {
    acting.value = false;
  }
}

onMounted(() => {
  void load();
});
</script>

<template>
  <div class="mall-order-detail-page">
    <div class="inner">
      <header class="head">
        <div class="head-titles">
          <h2 class="page-title">订单详情</h2>
          <p v-if="order" class="page-subtitle">{{ order.orderNo }} · 下单于 {{ formatTime(order.createdAt) }}</p>
        </div>
        <el-button size="small" @click="router.push({ name: 'mall-orders' })">我的订单</el-button>
      </header>

      <StateLoading v-if="loading" :rows="6" />
      <StateError v-else-if="failed" description="订单加载失败" @retry="load" />
      <StateEmpty v-else-if="!order" description="订单不存在" />
      <template v-else>
        <section class="card status-card">
          <div class="status-line">
            <span class="status-value">{{ STATUS_LABELS[order.orderStatus] ?? '未知' }}</span>
            <span class="status-sub">
              支付：{{ PAYMENT_LABELS[order.paymentStatus] ?? '未知' }}
              <template v-if="order.preorderStatus > 0"> · 预售：{{ PREORDER_LABELS[order.preorderStatus] ?? '未知' }}</template>
            </span>
            <span v-if="order.expireAt && order.orderStatus === MallOrderStatuses.PendingPayment" class="expire">
              付款截止 {{ formatTime(order.expireAt) }}
            </span>
          </div>
          <div class="status-actions">
            <el-button v-if="canPay" type="primary" size="small" @click="payDialogVisible = true">去支付</el-button>
            <el-button v-if="canCancel" size="small" :loading="acting" @click="cancelOrder">取消订单</el-button>
            <el-button v-if="canComplete" type="primary" size="small" :loading="acting" @click="completeOrder">
              确认收货
            </el-button>
          </div>
        </section>

        <section class="card">
          <h3 class="card-title">订单时间线</h3>
          <ol class="timeline">
            <li
              v-for="(node, index) in orderTimeline"
              :key="node.key"
              class="timeline-node"
              :class="{ done: node.done, last: index === orderTimeline.length - 1 }"
            >
              <span class="node-dot" />
              <div class="node-main">
                <p class="node-label">
                  {{ node.label }}
                  <span v-if="node.time" class="node-time">{{ node.time }}</span>
                </p>
                <p v-if="node.detail" class="node-detail">{{ node.detail }}</p>
              </div>
            </li>
          </ol>
        </section>

        <section v-if="order.afterSaleStatus !== null" class="card">
          <h3 class="card-title">售后进度</h3>
          <p class="info-line">
            {{ AFTER_SALE_TYPE_LABELS[order.afterSaleType ?? 0] ?? '—' }} ·
            <span :class="{ 'after-sale-active': order.afterSaleStatus === MallAfterSaleStatuses.Pending }">
              {{ AFTER_SALE_STATUS_LABELS[order.afterSaleStatus] ?? '未知' }}
            </span>
          </p>
          <el-button
            v-if="order.afterSaleId"
            size="small"
            @click="router.push({ name: 'mall-after-sale-detail', params: { id: order.afterSaleId } })"
          >
            查看售后详情
          </el-button>
        </section>

        <section class="card">
          <h3 class="card-title">收货信息</h3>
          <p class="info-line">
            <span class="receiver">{{ order.receiverName }}</span>
            <span class="phone">{{ order.receiverPhone }}</span>
          </p>
          <p class="info-line address">{{ order.receiverAddress }}</p>
          <p v-if="order.remark" class="info-line remark">备注：{{ order.remark }}</p>
        </section>

        <section v-if="order.delivery" class="card">
          <h3 class="card-title">物流信息</h3>
          <p class="info-line">
            {{ order.delivery.company }} · {{ order.delivery.trackingNo }} · 发货于 {{ formatTime(order.delivery.shippedAt) }}
          </p>
          <p v-if="trackingUrl" class="info-line">
            <button type="button" class="track-link" @click="openTracking">查看物流轨迹</button>
          </p>
          <p v-else-if="companiesFailed && order.delivery.deliveryCompanyId" class="info-line track-hint">
            物流跟踪地址没有加载成功，运单号仍可交给承运商查询。
          </p>
        </section>

        <section class="card">
          <h3 class="card-title">商品明细</h3>
          <ul class="goods-list">
            <li v-for="item in order.items" :key="item.skuId" class="goods-item">
              <img v-if="item.cover" :src="item.cover" :alt="item.productName" class="cover" />
              <span v-else class="cover cover-placeholder">无图</span>
              <div class="goods-main">
                <span class="goods-name ellipsis-1">{{ item.productName }}</span>
                <span class="goods-sku ellipsis-1">{{ item.skuName }}</span>
                <span class="goods-unit">{{ formatPrice(item.unitPrice) }} x{{ item.quantity }}</span>
              </div>
              <span class="goods-total">{{ formatPrice(item.totalAmount) }}</span>
            </li>
          </ul>
        </section>

        <section class="card">
          <h3 class="card-title">金额明细</h3>
          <dl class="amount-list">
            <div>
              <dt>商品原价</dt>
              <dd>{{ formatPrice(order.originalAmount) }}</dd>
            </div>
            <div v-if="order.memberDiscountAmount > 0">
              <dt>会员优惠（{{ order.memberLevel }}）</dt>
              <dd class="discount">-{{ formatPrice(order.memberDiscountAmount) }}</dd>
            </div>
            <div>
              <dt>商品合计</dt>
              <dd>{{ formatPrice(order.totalAmount) }}</dd>
            </div>
            <div>
              <dt>应付</dt>
              <dd>{{ formatPrice(order.payableAmount) }}</dd>
            </div>
            <div v-if="order.paidAmount > 0">
              <dt>已支付</dt>
              <dd>{{ formatPrice(order.paidAmount) }}</dd>
            </div>
            <div v-if="order.refundedAmount > 0">
              <dt>已退款</dt>
              <dd>{{ formatPrice(order.refundedAmount) }}</dd>
            </div>
            <div v-if="order.finalPayStartAt">
              <dt>尾款支付窗口</dt>
              <dd>{{ formatTime(order.finalPayStartAt) }} ~ {{ formatTime(order.finalPayEndAt) }}</dd>
            </div>
          </dl>
        </section>
        <section v-if="canApplyAfterSale" class="card after-sale-card">
          <h3 class="card-title">售后</h3>
          <p class="info-line">已支付款项可发起退款{{ order.orderStatus >= MallOrderStatuses.Shipped ? '（退货退款）' : '' }}，由平台审核处理。</p>
          <el-button size="small" @click="afterSaleDialogVisible = true">申请售后</el-button>
        </section>
      </template>
    </div>

    <MallPayDialog v-model:visible="payDialogVisible" :order="order" @paid="load" />

    <el-dialog v-model="afterSaleDialogVisible" title="申请售后" width="440px">
      <p class="dialog-tip">
        订单 {{ order?.orderNo ?? '' }} · 可退金额 {{ formatPrice((order?.paidAmount ?? 0) - (order?.refundedAmount ?? 0)) }}
      </p>
      <el-input
        v-model="afterSaleReason"
        type="textarea"
        :rows="3"
        maxlength="500"
        placeholder="请描述售后原因（必填）"
      />
      <template #footer>
        <el-button @click="afterSaleDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="applyingAfterSale" @click="applyAfterSale">提交申请</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.mall-order-detail-page {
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
  padding: 16px 18px;
  border: 1px solid var(--border-line);
  border-radius: 10px;
  background: var(--bg-panel);
}

.status-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.status-line {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.status-value {
  font-size: 17px;
  font-weight: 700;
  color: var(--el-color-primary);
}

.status-sub {
  font-size: 12px;
  color: var(--text-secondary);
}

.expire {
  font-size: 12px;
  color: var(--el-color-danger);
}

.status-actions {
  flex: none;
  display: flex;
  gap: 8px;
}

.card-title {
  margin: 0 0 12px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.info-line {
  margin: 0 0 6px;
  font-size: 13px;
  color: var(--text-regular);
}

.info-line:last-child {
  margin-bottom: 0;
}

.track-link {
  padding: 0;
  border: 0;
  background: none;
  color: var(--el-color-primary, #1677ff);
  font-size: 13px;
  cursor: pointer;
}

.track-hint {
  color: var(--text-secondary);
}

.receiver {
  font-weight: 600;
  color: var(--text-primary);
  margin-right: 10px;
}

.remark {
  color: var(--text-secondary);
}

.after-sale-active {
  color: var(--el-color-warning);
  font-weight: 600;
}

.after-sale-card .el-button {
  margin-top: 6px;
}

.dialog-tip {
  margin: 0 0 10px;
  font-size: 12px;
  color: var(--text-secondary);
}

.goods-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.goods-item {
  display: flex;
  align-items: center;
  gap: 12px;
}

.cover {
  width: 52px;
  height: 52px;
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

.goods-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.goods-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.goods-sku {
  font-size: 11px;
  color: var(--text-secondary);
}

.goods-unit {
  font-size: 12px;
  color: var(--text-secondary);
}

.goods-total {
  flex: none;
  font-size: 13px;
  font-weight: 600;
  color: var(--el-color-danger);
}

.amount-list {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.amount-list div {
  display: flex;
  justify-content: space-between;
}

.amount-list dt {
  font-size: 13px;
  color: var(--text-secondary);
}

.amount-list dd {
  margin: 0;
  font-size: 13px;
  color: var(--text-primary);
}

.amount-list .discount {
  color: var(--el-color-success);
}

.timeline {
  margin: 0;
  padding: 0;
  list-style: none;
}

.timeline-node {
  position: relative;
  padding-left: 18px;
  padding-bottom: 14px;
}

.timeline-node::before {
  content: '';
  position: absolute;
  left: 3px;
  top: 12px;
  bottom: 0;
  width: 1px;
  background: var(--border-line);
}

.timeline-node.last {
  padding-bottom: 0;
}

.timeline-node.last::before {
  display: none;
}

.node-dot {
  position: absolute;
  left: 0;
  top: 5px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--border-line);
}

.timeline-node.done .node-dot {
  background: var(--el-color-primary);
}

.node-label {
  margin: 0;
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 13px;
  color: var(--text-placeholder);
}

.timeline-node.done .node-label {
  color: var(--text-primary);
}

.node-time {
  font-size: 11px;
  font-weight: 400;
  color: var(--text-secondary);
}

.node-detail {
  margin: 3px 0 0;
  font-size: 11px;
  color: var(--text-secondary);
}
</style>
