<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import {
  ArrowLeft,
  CircleCheck,
  Close,
  Goods,
  InfoFilled,
  Location,
  Tickets,
  Van,
  Wallet,
} from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import {
  cancelAfterSale,
  cancelOrder,
  completeOrder,
  createAfterSale,
  getAfterSales,
  getDeliveryCompanies,
  getOrder,
  getOrders,
  paySimulated,
  payWithBalance,
} from '@/api/modules/mall';
import { useAuthStore } from '@/stores/auth';
import type { MallAfterSaleDto, MallDeliveryCompanyDto, MallOrderDetailDto, MallOrderDto } from '@/types/mall';
import { buildTrackingUrl } from '@/utils/mallTracking';
import { isPayClosed, orderPayDeadline, payActionText, payClosedTip } from '@/utils/mallPay';

const router = useRouter();
const auth = useAuthStore();

const orders = ref<MallOrderDto[]>([]);
const total = ref(0);
const pageIndex = ref(1);
const pageSize = ref(10);
const activeStatus = ref<number | undefined>(undefined);

const loading = ref(false);
const error = ref<string | null>(null);
const actionLoadingId = ref<string | null>(null);

/**
 * 支付截止判定要随停留时间刷新，否则页面停在待付款列表上跨过截止点后按钮仍可点。
 * 列表页不需要秒级倒计时，30 秒粒度足够，也避免整页每分钟重渲染。
 */
const now = ref(Date.now());
let clockTimer: number | undefined;

// 详情弹窗
const detailVisible = ref(false);
const detailLoading = ref(false);
const currentDetail = ref<MallOrderDetailDto | null>(null);
const deliveryCompanies = ref<MallDeliveryCompanyDto[]>([]);
const deliveryCompaniesFailed = ref(false);

const trackingUrl = computed(() => {
  const delivery = currentDetail.value?.delivery;
  if (!delivery?.deliveryCompanyId) {
    return null;
  }
  const company = deliveryCompanies.value.find((item) => item.id === delivery.deliveryCompanyId);
  return buildTrackingUrl(company?.trackingUrlTemplate, delivery.trackingNo);
});

/** 详情弹窗里的截止态要跟列表口径一致：截止前给时间点，跨过截止点给提示 */
const detailPayClosed = computed(() =>
  currentDetail.value ? isPayClosed(currentDetail.value, now.value) : false,
);

const detailPayDeadline = computed(() => {
  const detail = currentDetail.value;
  if (!detail || detailPayClosed.value) {
    return null;
  }
  return orderPayDeadline(detail);
});

const statusTabs = [
  { label: '全部订单', value: undefined },
  { label: '待付款', value: 0 },
  { label: '待发货', value: 2 },
  { label: '已发货', value: 3 },
  { label: '已完成', value: 4 },
  { label: '已取消', value: 5 },
];

const ORDER_STATUS_MAP: Record<number, { label: string; type: string }> = {
  0: { label: '待付款', type: 'warning' },
  1: { label: '待付尾款', type: 'warning' },
  2: { label: '待发货', type: 'info' },
  3: { label: '已发货', type: 'primary' },
  4: { label: '已完成', type: 'success' },
  5: { label: '已取消', type: 'info' },
  6: { label: '已退款', type: 'danger' },
};

/** 切状态页签或翻页比请求快时，先发出的列表可能后到，用票号丢弃旧页 */
let loadTicket = 0;

async function loadData() {
  if (!auth.isLogin) {
    loading.value = false;
    return;
  }
  const ticket = ++loadTicket;
  loading.value = true;
  error.value = null;
  try {
    const res = await getOrders({
      pageIndex: pageIndex.value,
      pageSize: pageSize.value,
      status: activeStatus.value,
    });
    if (ticket !== loadTicket) return;
    orders.value = res.items || [];
    total.value = res.totalCount || 0;
  } catch (err: unknown) {
    if (ticket === loadTicket) {
      error.value = (err as Error)?.message || '加载订单列表失败';
    }
  } finally {
    if (ticket === loadTicket) loading.value = false;
  }
}

function handleStatusChange(val: number | undefined) {
  activeStatus.value = val;
  pageIndex.value = 1;
  void loadData();
}

function handlePageChange(page: number) {
  pageIndex.value = page;
  void loadData();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function handlePayWithBalance(order: MallOrderDto) {
  if (actionLoadingId.value) {
    return;
  }
  if (isPayClosed(order, now.value)) {
    ElMessage.warning(payClosedTip(order.orderStatus));
    return;
  }

  try {
    await ElMessageBox.confirm(
      `确定使用钱包余额支付 ¥${formatMoney(order.payableAmount)} 吗？`,
      '余额支付确认',
      {
        confirmButtonText: '立即扣减支付',
        cancelButtonText: '取消',
        type: 'info',
      },
    );
  } catch {
    // 用户主动关掉确认框，不动订单
    return;
  }

  actionLoadingId.value = order.id;
  try {
    await payWithBalance(order.id);
    ElMessage.success('余额支付成功！');
    await loadData();
  } catch (error) {
    ElMessage.error((error as Error)?.message || '余额支付失败');
    // 超时关单等拒绝会让本地状态过期，回读一次避免页面还显示可支付
    await loadData();
  } finally {
    actionLoadingId.value = null;
  }
}

async function handlePaySimulated(order: MallOrderDto) {
  if (actionLoadingId.value || isPayClosed(order, now.value)) {
    return;
  }
  actionLoadingId.value = order.id;
  try {
    await paySimulated(order.id);
    ElMessage.success('模拟支付成功！');
    await loadData();
  } catch (error) {
    ElMessage.error((error as Error)?.message || '支付失败');
    await loadData();
  } finally {
    actionLoadingId.value = null;
  }
}

async function handleCancel(order: MallOrderDto) {
  if (actionLoadingId.value) {
    return;
  }

  try {
    await ElMessageBox.confirm('确定要取消该订单吗？取消后不可撤回。', '取消订单', {
      confirmButtonText: '确定取消',
      cancelButtonText: '再想想',
      type: 'warning',
    });
  } catch {
    return;
  }

  actionLoadingId.value = order.id;
  try {
    await cancelOrder(order.id);
    ElMessage.success('订单已取消');
    await loadData();
  } catch (error) {
    ElMessage.error((error as Error)?.message || '取消订单失败');
  } finally {
    actionLoadingId.value = null;
  }
}

async function handleComplete(order: MallOrderDto) {
  if (actionLoadingId.value) {
    return;
  }

  try {
    await ElMessageBox.confirm('确认已收到商品且验收无误？', '确认收货', {
      confirmButtonText: '确认收货',
      cancelButtonText: '取消',
      type: 'success',
    });
  } catch {
    return;
  }

  actionLoadingId.value = order.id;
  try {
    await completeOrder(order.id);
    ElMessage.success('交易已完成！');
    await loadData();
  } catch (error) {
    ElMessage.error((error as Error)?.message || '确认收货失败');
  } finally {
    actionLoadingId.value = null;
  }
}

/** 关掉弹窗再点另一单时，慢的旧详情不能覆盖新打开的单 */
let detailTicket = 0;

async function handleViewDetail(orderId: string) {
  const ticket = ++detailTicket;
  detailVisible.value = true;
  detailLoading.value = true;
  deliveryCompaniesFailed.value = false;
  try {
    const detail = await getOrder(orderId);
    if (ticket !== detailTicket) return;
    currentDetail.value = detail;
    const companyId = detail.delivery?.deliveryCompanyId;
    if (!companyId) {
      deliveryCompanies.value = [];
    } else {
      try {
        const companies = await getDeliveryCompanies();
        if (ticket !== detailTicket) return;
        deliveryCompanies.value = companies;
      } catch {
        if (ticket !== detailTicket) return;
        deliveryCompanies.value = [];
        deliveryCompaniesFailed.value = true;
      }
    }
  } catch {
    // 失败原因已由拦截器统一提示，这里只把空弹窗关掉
    if (ticket !== detailTicket) return;
    detailVisible.value = false;
  } finally {
    if (ticket === detailTicket) {
      detailLoading.value = false;
    }
  }
}

function formatMoney(amount: number): string {
  return Number(amount || 0).toFixed(2);
}

function formatTime(iso: string | null | undefined): string {
  return iso ? iso.replace('T', ' ').slice(0, 16) : '';
}

function goMall() {
  router.push('/mall');
}

// 申请售后弹窗状态
const afterSaleDialogVisible = ref(false);
const afterSaleSubmitting = ref(false);
const selectedOrderForAfterSale = ref<MallOrderDto | null>(null);
const afterSaleForm = reactive({
  reasonCategory: '多买/拍错/不想要了',
  reasonDetail: '',
});

const AFTER_SALE_REASONS = [
  '多买/拍错/不想要了',
  '商家长时间未发货',
  '商品质量问题/瑕疵',
  '收到商品少件/破损',
  '与商品描述不符',
  '物流一直未更新',
  '其它原因',
];

// 售后记录抽屉状态
const afterSaleDrawerVisible = ref(false);
const afterSaleLoading = ref(false);
const afterSaleFailed = ref(false);
const afterSales = ref<MallAfterSaleDto[]>([]);
const afterSaleCancelingId = ref<string | null>(null);

const AFTER_SALE_STATUS_MAP: Record<number, { label: string; type: string }> = {
  0: { label: '待审核', type: 'warning' },
  1: { label: '审核通过', type: 'primary' },
  2: { label: '已退款', type: 'success' },
  3: { label: '已拒绝', type: 'danger' },
  4: { label: '已取消', type: 'info' },
};

function canApplyAfterSale(order: MallOrderDto): boolean {
  const eligibleStatuses = [1, 2, 3, 4];
  const refundable = (order.paidAmount || 0) - (order.refundedAmount || 0);
  return eligibleStatuses.includes(order.orderStatus) && refundable > 0;
}

function openAfterSaleDialog(order: MallOrderDto) {
  selectedOrderForAfterSale.value = order;
  afterSaleForm.reasonCategory = '多买/拍错/不想要了';
  afterSaleForm.reasonDetail = '';
  afterSaleDialogVisible.value = true;
}

async function handleSubmitAfterSale() {
  if (!selectedOrderForAfterSale.value || afterSaleSubmitting.value) return;
  const reasonText = afterSaleForm.reasonDetail.trim()
    ? `[${afterSaleForm.reasonCategory}] ${afterSaleForm.reasonDetail.trim()}`
    : afterSaleForm.reasonCategory;

  afterSaleSubmitting.value = true;
  try {
    await createAfterSale(selectedOrderForAfterSale.value.id, {
      reason: reasonText,
    });
    ElMessage.success('售后申请已提交，请耐心等待客服审核');
    afterSaleDialogVisible.value = false;
    await loadData();
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '提交售后申请失败');
  } finally {
    afterSaleSubmitting.value = false;
  }
}

/** 关抽屉再重开会重拉，先发出的响应不能晚到覆盖新数据 */
let afterSaleTicket = 0;

async function loadAfterSales() {
  const ticket = ++afterSaleTicket;
  afterSaleLoading.value = true;
  afterSaleFailed.value = false;
  try {
    const res = await getAfterSales({ pageIndex: 1, pageSize: 50 });
    if (ticket !== afterSaleTicket) return;
    afterSales.value = res.items || [];
  } catch {
    // 拉取失败不能渲染成「暂无售后」，否则用户会以为申请没提交
    if (ticket !== afterSaleTicket) return;
    afterSaleFailed.value = true;
  } finally {
    if (ticket === afterSaleTicket) {
      afterSaleLoading.value = false;
    }
  }
}

function openAfterSaleDrawer() {
  afterSaleDrawerVisible.value = true;
  void loadAfterSales();
}

async function handleCancelAfterSale(item: MallAfterSaleDto) {
  if (afterSaleCancelingId.value) {
    return;
  }

  try {
    await ElMessageBox.confirm('确定要撤销售后申请吗？', '撤销售后', {
      confirmButtonText: '确定撤销',
      cancelButtonText: '取消',
      type: 'warning',
    });
  } catch {
    return;
  }

  afterSaleCancelingId.value = item.id;
  try {
    await cancelAfterSale(item.id);
    ElMessage.success('售后申请已撤销');
    await loadAfterSales();
    await loadData();
  } catch (error) {
    ElMessage.error((error as Error)?.message || '撤销售后失败');
  } finally {
    afterSaleCancelingId.value = null;
  }
}

/**
 * 后台标签页的定时器会被节流，休眠或断网期间服务端超时 Job 可能已推进状态，
 * 回前台时先推 now 再重拉列表，避免停留在已过期的可支付状态上。
 */
function handleResume() {
  if (document.visibilityState !== 'visible') return;
  now.value = Date.now();
  if (auth.isLogin) {
    void loadData();
  }
}

onMounted(() => {
  void loadData();
  clockTimer = window.setInterval(() => {
    now.value = Date.now();
  }, 30_000);
  document.addEventListener('visibilitychange', handleResume);
  window.addEventListener('online', handleResume);
});

onBeforeUnmount(() => {
  window.clearInterval(clockTimer);
  document.removeEventListener('visibilitychange', handleResume);
  window.removeEventListener('online', handleResume);
});
</script>

<template>
  <PageContainer>
    <div class="orders-page">
      <!-- 顶部导航 -->
      <nav class="detail-nav" aria-label="页面导航">
        <div class="nav-left">
          <button type="button" class="back-btn" @click="goMall">
            <el-icon><ArrowLeft /></el-icon>
            <span>返回周边商城</span>
          </button>
          <span class="nav-divider">/</span>
          <span class="nav-current">我的商城订单</span>
        </div>
        <button type="button" class="btn-aftersales-entry" @click="openAfterSaleDrawer">
          <el-icon><Tickets /></el-icon>
          <span>售后与退款记录</span>
        </button>
      </nav>

      <!-- 订单状态 Tabs -->
      <div class="status-tabs-card">
        <button
          v-for="tab in statusTabs"
          :key="tab.label"
          type="button"
          class="status-tab"
          :class="{ active: activeStatus === tab.value }"
          @click="handleStatusChange(tab.value)"
        >
          {{ tab.label }}
        </button>
      </div>

      <!-- 状态指示 -->
      <StateEmpty v-if="!auth.isLogin" description="登录后可查看与管理您的商城订单" />
      <StateLoading v-else-if="loading && !orders.length" :rows="6" />
      <StateError v-else-if="error" :description="error" @retry="loadData" />
      <StateEmpty v-else-if="!orders.length" description="暂无符合条件的订单记录" />

      <!-- 订单列表 -->
      <div v-else class="orders-list">
        <article v-for="order in orders" :key="order.id" class="order-card">
          <!-- 订单头部 -->
          <div class="order-header">
            <div class="header-meta">
              <span class="order-time">{{ formatTime(order.createdAt) }}</span>
              <span v-if="order.orderStatus === 3 && order.shippedAt" class="order-time">
                发货时间：{{ formatTime(order.shippedAt) }}
              </span>
              <span class="order-no">订单号：{{ order.orderNo }}</span>
            </div>
            <div class="header-status">
              <span
                class="status-pill"
                :class="ORDER_STATUS_MAP[order.orderStatus]?.type || 'info'"
              >
                {{ ORDER_STATUS_MAP[order.orderStatus]?.label || '未知状态' }}
              </span>
            </div>
          </div>

          <!-- 订单商品项 -->
          <div class="order-body">
            <ul class="order-items">
              <li
                v-for="item in order.items"
                :key="item.skuId"
                class="order-item"
                @click="router.push(`/mall/product/${item.productId}`)"
              >
                <div class="item-cover-box">
                  <img v-if="item.cover" :src="item.cover" :alt="item.productName" class="item-cover" />
                  <div v-else class="item-cover-fallback">
                    <el-icon><Goods /></el-icon>
                  </div>
                </div>
                <div class="item-info">
                  <h3 class="item-name" :title="item.productName">{{ item.productName }}</h3>
                  <span class="item-sku">规格：{{ item.skuName }}</span>
                </div>
                <div class="item-price-col">
                  <span class="unit-price">¥{{ formatMoney(item.payUnitPrice || item.unitPrice) }}</span>
                  <span class="quantity">x{{ item.quantity }}</span>
                </div>
              </li>
            </ul>

            <!-- 结算与操作栏 -->
            <div class="order-footer-col">
              <div class="amount-summary">
                <span class="summary-label">
                  共 {{ order.items?.reduce((sum, i) => sum + i.quantity, 0) || 1 }} 件商品，
                </span>
                <span class="summary-payable">
                  实付款：<span class="payable-val">¥{{ formatMoney(order.payableAmount) }}</span>
                </span>
                <span v-if="order.memberDiscountAmount > 0" class="discount-hint">
                  (已立减 ¥{{ formatMoney(order.memberDiscountAmount) }})
                </span>
              </div>

              <!-- 快捷操作按钮 -->
              <div class="order-actions">
                <!-- 待付款 / 待付尾款 -->
                <template v-if="order.orderStatus === 0 || order.orderStatus === 1">
                  <span v-if="isPayClosed(order, now)" class="pay-closed-tip">
                    {{ payClosedTip(order.orderStatus) }}
                  </span>
                  <button
                    type="button"
                    class="btn-pay-balance"
                    :disabled="actionLoadingId === order.id || isPayClosed(order, now)"
                    @click="handlePayWithBalance(order)"
                  >
                    <el-icon><Wallet /></el-icon>
                    <span>{{ payActionText(order.orderStatus, isPayClosed(order, now)) }}</span>
                  </button>
                  <button
                    type="button"
                    class="btn-pay-sim"
                    :disabled="actionLoadingId === order.id || isPayClosed(order, now)"
                    @click="handlePaySimulated(order)"
                  >
                    <span>模拟支付</span>
                  </button>
                  <button
                    type="button"
                    class="btn-cancel"
                    :disabled="actionLoadingId === order.id"
                    @click="handleCancel(order)"
                  >
                    <span>取消订单</span>
                  </button>
                </template>

                <!-- 已发货 -->
                <template v-else-if="order.orderStatus === 3">
                  <button
                    type="button"
                    class="btn-complete"
                    :disabled="actionLoadingId === order.id"
                    @click="handleComplete(order)"
                  >
                    <el-icon><CircleCheck /></el-icon>
                    <span>确认收货</span>
                  </button>
                </template>

                <!-- 申请售后 -->
                <button
                  v-if="canApplyAfterSale(order)"
                  type="button"
                  class="btn-aftersale"
                  @click="openAfterSaleDialog(order)"
                >
                  <span>申请售后</span>
                </button>

                <!-- 通用详情 -->
                <button
                  type="button"
                  class="btn-detail"
                  @click="handleViewDetail(order.id)"
                >
                  <span>查看详情</span>
                </button>
              </div>
            </div>
          </div>
        </article>
      </div>

      <!-- 分页栏 -->
      <footer v-if="total > pageSize" class="pagination-bar">
        <el-pagination
          background
          layout="total, prev, pager, next, jumper"
          :current-page="pageIndex"
          :page-size="pageSize"
          :total="total"
          @current-change="handlePageChange"
        />
      </footer>

      <!-- 订单详情弹窗 -->
      <el-dialog
        v-model="detailVisible"
        title="订单详情"
        width="600px"
        destroy-on-close
      >
        <StateLoading v-if="detailLoading" :rows="4" />
        <div v-else-if="currentDetail" class="order-detail-dialog">
          <!-- 订单状态概览 -->
          <div class="detail-status-banner">
            <div class="status-main">
              <span class="big-status">
                {{ ORDER_STATUS_MAP[currentDetail.orderStatus]?.label || '未知状态' }}
              </span>
              <span v-if="detailPayDeadline" class="pay-deadline">
                支付截止：{{ formatTime(detailPayDeadline) }}
              </span>
              <span v-else-if="detailPayClosed" class="pay-closed-tip">
                {{ payClosedTip(currentDetail.orderStatus) }}
              </span>
            </div>
            <span class="order-sn">订单编号：{{ currentDetail.orderNo }}</span>
          </div>

          <!-- 收货信息 -->
          <div class="detail-section">
            <div class="section-title">
              <el-icon><Location /></el-icon>
              <span>收货信息</span>
            </div>
            <div class="section-content">
              <p>收货人：{{ currentDetail.receiverName }} ({{ currentDetail.receiverPhone }})</p>
              <p>收货地址：{{ currentDetail.receiverAddress }}</p>
              <p v-if="currentDetail.remark">买家留言：{{ currentDetail.remark }}</p>
            </div>
          </div>

          <!-- 物流配送信息 -->
          <div v-if="currentDetail.delivery || currentDetail.shippedAt" class="detail-section">
            <div class="section-title">
              <el-icon><Van /></el-icon>
              <span>物流配送</span>
            </div>
            <div class="section-content">
              <p v-if="currentDetail.delivery?.company">承运快递：{{ currentDetail.delivery.company }}</p>
              <p v-if="currentDetail.delivery?.trackingNo">运单编号：{{ currentDetail.delivery.trackingNo }}</p>
              <p v-if="currentDetail.delivery?.shippedAt || currentDetail.shippedAt">
                发货时间：{{ formatTime(currentDetail.delivery?.shippedAt || currentDetail.shippedAt) }}
              </p>
              <p v-if="trackingUrl">
                <a class="track-link" :href="trackingUrl" target="_blank" rel="noopener noreferrer">查看物流轨迹</a>
              </p>
              <p v-else-if="deliveryCompaniesFailed && currentDetail.delivery?.deliveryCompanyId">
                物流跟踪地址没有加载成功，运单号仍可交给承运商查询。
              </p>
            </div>
          </div>

          <!-- 费用清单 -->
          <div class="detail-section">
            <div class="section-title">
              <el-icon><InfoFilled /></el-icon>
              <span>费用与结算明细</span>
            </div>
            <div class="fee-table">
              <div class="fee-row">
                <span>商品总额</span>
                <span>¥{{ formatMoney(currentDetail.totalAmount) }}</span>
              </div>
              <div v-if="currentDetail.memberDiscountAmount > 0" class="fee-row discount">
                <span>会员立减</span>
                <span>-¥{{ formatMoney(currentDetail.memberDiscountAmount) }}</span>
              </div>
              <div class="fee-row total">
                <span>实付金额</span>
                <span class="payable">¥{{ formatMoney(currentDetail.payableAmount) }}</span>
              </div>
            </div>
          </div>
        </div>
      </el-dialog>

      <!-- 申请售后弹窗 -->
      <el-dialog
        v-model="afterSaleDialogVisible"
        title="申请订单售后退款"
        width="540px"
        :close-on-click-modal="false"
      >
        <div v-if="selectedOrderForAfterSale" class="aftersale-dialog-body">
          <div class="dialog-notice-box">
            <div class="notice-line">
              <span class="notice-k">关联订单：</span>
              <strong class="notice-v">{{ selectedOrderForAfterSale.orderNo }}</strong>
            </div>
            <div class="notice-line">
              <span class="notice-k">可退金额：</span>
              <strong class="notice-v price-highlight">
                ¥{{ formatMoney(selectedOrderForAfterSale.paidAmount - selectedOrderForAfterSale.refundedAmount) }}
              </strong>
            </div>
            <div class="notice-line">
              <span class="notice-k">售后类型：</span>
              <span class="notice-v">
                {{ [3, 4].includes(selectedOrderForAfterSale.orderStatus) ? '退货退款（商品已发出）' : '仅退款（商品未发出）' }}
              </span>
            </div>
          </div>

          <div class="as-form-group">
            <label class="as-label required">申请原因</label>
            <el-select v-model="afterSaleForm.reasonCategory" placeholder="请选择售后原因" class="w-full">
              <el-option v-for="r in AFTER_SALE_REASONS" :key="r" :label="r" :value="r" />
            </el-select>
          </div>

          <div class="as-form-group">
            <label class="as-label">详细说明（选填）</label>
            <el-input
              v-model="afterSaleForm.reasonDetail"
              type="textarea"
              :rows="3"
              maxlength="200"
              show-word-limit
              placeholder="请详细描述您遇到的问题，以便客服更快为您审核处理..."
            />
          </div>
        </div>

        <template #footer>
          <div class="dialog-footer">
            <el-button @click="afterSaleDialogVisible = false">取消</el-button>
            <el-button
              type="primary"
              :loading="afterSaleSubmitting"
              @click="handleSubmitAfterSale"
            >
              提交售后申请
            </el-button>
          </div>
        </template>
      </el-dialog>

      <!-- 售后记录抽屉 -->
      <el-drawer
        v-model="afterSaleDrawerVisible"
        title="售后与退款记录"
        size="560px"
      >
        <StateLoading v-if="afterSaleLoading" :rows="4" />
        <StateError
          v-else-if="afterSaleFailed"
          description="售后记录加载失败，请重试"
          @retry="loadAfterSales"
        />
        <StateEmpty v-else-if="!afterSales.length" description="暂无售后或退款申请记录" />
        <div v-else class="aftersales-list">
          <article v-for="asItem in afterSales" :key="asItem.id" class="as-card">
            <div class="as-card-head">
              <span class="as-no">售后单号：{{ asItem.afterSaleNo }}</span>
              <el-tag :type="(AFTER_SALE_STATUS_MAP[asItem.status]?.type as any) || 'info'" size="small">
                {{ AFTER_SALE_STATUS_MAP[asItem.status]?.label || '未知状态' }}
              </el-tag>
            </div>
            <div class="as-card-body">
              <div class="as-row">
                <span class="as-k">关联订单：</span>
                <span class="as-v">{{ asItem.orderNo }}</span>
              </div>
              <div class="as-row">
                <span class="as-k">退款金额：</span>
                <span class="as-v as-amount">¥{{ formatMoney(asItem.refundAmount) }}</span>
              </div>
              <div class="as-row">
                <span class="as-k">售后类型：</span>
                <span class="as-v">{{ asItem.type === 2 ? '退货退款' : '仅退款' }}</span>
              </div>
              <div class="as-row">
                <span class="as-k">申请原因：</span>
                <span class="as-v">{{ asItem.reason }}</span>
              </div>
              <div v-if="asItem.adminRemark" class="as-row remark-row">
                <span class="as-k">商家备注：</span>
                <span class="as-v">{{ asItem.adminRemark }}</span>
              </div>
              <div class="as-row time-row">
                <span class="as-k">申请时间：</span>
                <span class="as-v">{{ formatTime(asItem.createdAt) }}</span>
              </div>
            </div>
            <div v-if="asItem.status === 0" class="as-card-foot">
              <button
                type="button"
                class="as-cancel-btn"
                @click="handleCancelAfterSale(asItem)"
              >
                撤销售后申请
              </button>
            </div>
          </article>
        </div>
      </el-drawer>
    </div>
  </PageContainer>
</template>

<style scoped>
.orders-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.detail-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  color: var(--text-secondary, #86909c);
}

.nav-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.btn-aftersales-entry {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 14px;
  border-radius: 999px;
  border: 1px solid var(--border-line, #e5e6eb);
  background: var(--bg-card, #ffffff);
  color: var(--text-regular, #4e5969);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-aftersales-entry:hover {
  border-color: var(--primary-color, #2f54eb);
  color: var(--primary-color, #2f54eb);
}

.back-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: transparent;
  border: none;
  color: var(--text-regular, #4e5969);
  font-size: 13px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
  transition: all 0.2s ease;
}

.back-btn:hover {
  background: var(--bg-secondary, #f2f3f5);
  color: var(--primary-color, #2f54eb);
}

.nav-divider {
  color: var(--border-line, #c9cdd4);
}

.nav-current {
  color: var(--text-primary, #1f2329);
  font-weight: 500;
}

.status-tabs-card {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 10px;
}

.status-tab {
  padding: 6px 16px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--text-regular, #4e5969);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.status-tab:hover {
  color: var(--primary-color, #2f54eb);
}

.status-tab.active {
  background: rgba(47, 84, 235, 0.08);
  color: var(--primary-color, #2f54eb);
  font-weight: 600;
}

.orders-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.order-card {
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 10px;
  overflow: hidden;
}

.order-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 20px;
  background: var(--bg-secondary, #fafafa);
  border-bottom: 1px solid var(--border-line, #f0f2f5);
  font-size: 13px;
}

.header-meta {
  display: flex;
  align-items: center;
  gap: 20px;
}

.order-time {
  color: var(--text-secondary, #86909c);
}

.order-no {
  color: var(--text-regular, #4e5969);
  font-weight: 500;
}

.status-pill {
  padding: 2px 10px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
}

.status-pill.warning {
  background: #fff7e6;
  color: #fa8c16;
}

.status-pill.primary {
  background: #f0f5ff;
  color: #2f54eb;
}

.status-pill.success {
  background: #f6ffed;
  color: #52c41a;
}

.status-pill.info {
  background: #f2f3f5;
  color: #86909c;
}

.status-pill.danger {
  background: #fff1f0;
  color: #f5222d;
}

.order-body {
  display: flex;
  flex-direction: column;
}

.order-items {
  list-style: none;
  margin: 0;
  padding: 0;
}

.order-item {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border-line, #f5f6f7);
  cursor: pointer;
  transition: background 0.15s ease;
}

.order-item:hover {
  background: #fafafa;
}

.item-cover-box {
  width: 60px;
  height: 60px;
  border-radius: 6px;
  overflow: hidden;
  background: var(--bg-secondary, #f2f3f5);
  flex-shrink: 0;
}

.item-cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.item-cover-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #c0c4cc;
}

.item-info {
  flex: 1;
  min-width: 0;
}

.item-name {
  margin: 0 0 4px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-sku {
  font-size: 12px;
  color: var(--text-secondary, #86909c);
}

.item-price-col {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.unit-price {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.quantity {
  font-size: 12px;
  color: var(--text-secondary, #86909c);
}

.order-footer-col {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 20px;
  background: #ffffff;
  flex-wrap: wrap;
  gap: 12px;
}

.amount-summary {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 13px;
  color: var(--text-secondary, #86909c);
}

.payable-val {
  font-size: 17px;
  font-weight: 700;
  color: #f5222d;
}

.discount-hint {
  font-size: 12px;
  color: #52c41a;
}

.order-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* 截止提示与按钮同排，避免用户只看到按钮变灰却不知道原因 */
.pay-closed-tip {
  font-size: 12px;
  color: #8c8c8c;
}

.order-actions button:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.btn-pay-balance {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 14px;
  border-radius: 6px;
  border: 1px solid #fa8c16;
  background: #fff7e6;
  color: #fa8c16;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.btn-pay-sim {
  padding: 6px 14px;
  border-radius: 6px;
  border: 1px solid var(--primary-color, #2f54eb);
  background: rgba(47, 84, 235, 0.08);
  color: var(--primary-color, #2f54eb);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.btn-complete {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 14px;
  border-radius: 6px;
  border: 1px solid #52c41a;
  background: #f6ffed;
  color: #52c41a;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.btn-cancel,
.btn-detail {
  padding: 6px 14px;
  border-radius: 6px;
  border: 1px solid var(--border-line, #dcdfe6);
  background: transparent;
  color: var(--text-regular, #4e5969);
  font-size: 13px;
  cursor: pointer;
}

.btn-cancel:hover,
.btn-detail:hover {
  background: var(--bg-secondary, #f2f3f5);
}

.pagination-bar {
  display: flex;
  justify-content: center;
  padding: 16px 0;
}

.order-detail-dialog {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.detail-status-banner {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 14px 18px;
  background: #f0f5ff;
  border-radius: 8px;
}

.big-status {
  font-size: 18px;
  font-weight: 700;
  color: var(--primary-color, #2f54eb);
}

.status-main {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
}

.pay-deadline {
  font-size: 12px;
  color: #fa8c16;
}

.order-sn {
  font-size: 12px;
  color: var(--text-secondary, #86909c);
}

.detail-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.section-content {
  padding: 12px 16px;
  background: var(--bg-secondary, #fafafa);
  border-radius: 6px;
  font-size: 13px;
  color: var(--text-regular, #4e5969);
  line-height: 1.6;
}

.section-content p {
  margin: 0;
}

.track-link {
  color: var(--el-color-primary, #1677ff);
}

.fee-table {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 16px;
  background: var(--bg-secondary, #fafafa);
  border-radius: 6px;
  font-size: 13px;
}

.fee-row {
  display: flex;
  justify-content: space-between;
}

.fee-row.discount {
  color: #52c41a;
}

.fee-row.total {
  border-top: 1px dashed var(--border-line, #e5e6eb);
  padding-top: 6px;
  font-weight: 700;
}

.payable {
  color: #f5222d;
  font-size: 16px;
}

.btn-aftersale {
  padding: 6px 14px;
  border-radius: 6px;
  border: 1px solid #ff7875;
  background: #fff1f0;
  color: #f5222d;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-aftersale:hover {
  background: #ffccc7;
}

.aftersale-dialog-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.dialog-notice-box {
  padding: 12px 16px;
  background: var(--bg-secondary, #fafafa);
  border: 1px solid var(--border-line, #f0f0f0);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13px;
}

.notice-line {
  display: flex;
  align-items: center;
  gap: 8px;
}

.notice-k {
  color: var(--text-secondary, #86909c);
}

.notice-v {
  color: var(--text-primary, #1f2329);
}

.price-highlight {
  color: #f5222d;
  font-size: 15px;
}

.as-form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.as-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.as-label.required::after {
  content: ' *';
  color: #f5222d;
}

.w-full {
  width: 100%;
}

.aftersales-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.as-card {
  padding: 16px;
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.as-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border-line, #f0f0f0);
}

.as-no {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.as-card-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
}

.as-row {
  display: flex;
  gap: 6px;
}

.as-k {
  color: var(--text-secondary, #86909c);
  flex-shrink: 0;
}

.as-v {
  color: var(--text-primary, #1f2329);
}

.as-amount {
  color: #f5222d;
  font-weight: 600;
}

.remark-row {
  background: #fffbe6;
  border: 1px solid #ffe58f;
  padding: 6px 10px;
  border-radius: 4px;
}

.time-row {
  font-size: 12px;
  color: var(--text-secondary, #86909c);
  margin-top: 4px;
}

.as-card-foot {
  display: flex;
  justify-content: flex-end;
  padding-top: 8px;
  border-top: 1px solid var(--border-line, #f0f0f0);
}

.as-cancel-btn {
  padding: 4px 12px;
  border: 1px solid var(--border-line, #d9d9d9);
  background: transparent;
  color: var(--text-secondary, #86909c);
  font-size: 12px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.15s;
}

.as-cancel-btn:hover {
  border-color: #f5222d;
  color: #f5222d;
}
</style>
