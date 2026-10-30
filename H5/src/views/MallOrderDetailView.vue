<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showConfirmDialog, showToast } from 'vant';

import * as mallApi from '@/api/modules/mall';
import * as memberApi from '@/api/modules/member';
import MallPrice from '@/components/MallPrice.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useCountdown } from '@/composables/useCountdown';
import { useNavBack } from '@/composables/useNavBack';
import type { MallAfterSaleStatus, MallDeliveryCompanyDto, MallOrderDetailDto } from '@/types/shop';
import { formatDateTime, formatMoney } from '@/utils/format';
import {
  orderPayActionText,
  orderPayDeadline,
  orderStatusText,
  parseSpec,
  resolveOrderPayWindow,
} from '@/utils/mall';
import { buildTrackingUrl } from '@/utils/mallTracking';
import {
  AFTER_SALE_REASON_MAX,
  activeAfterSaleStatus,
  afterSaleStatusClass,
  afterSaleStatusText,
  afterSaleTypeText,
  canApplyAfterSale,
  deriveAfterSaleType,
  refundableAmount,
  validateAfterSaleReason,
} from '@/utils/mallAfterSale';

const route = useRoute();
const router = useRouter();
const goBack = useNavBack();

const orderId = String(route.params.id);
const order = ref<MallOrderDetailDto | null>(null);
const companies = ref<MallDeliveryCompanyDto[]>([]);
const companiesFailed = ref(false);
const loading = ref(false);
const error = ref(false);
const acting = ref(false);

const trackingUrl = computed(() => {
  const delivery = order.value?.delivery;
  if (!delivery?.deliveryCompanyId) {
    return null;
  }
  const company = companies.value.find((item) => item.id === delivery.deliveryCompanyId);
  return buildTrackingUrl(company?.trackingUrlTemplate, delivery.trackingNo);
});

async function load() {
  loading.value = true;
  error.value = false;
  companiesFailed.value = false;
  try {
    const detail = await mallApi.getOrder(orderId);
    order.value = detail;
    const companyId = detail.delivery?.deliveryCompanyId;
    if (!companyId) {
      companies.value = [];
      return;
    }
    try {
      companies.value = await mallApi.getDeliveryCompanies();
    } catch {
      companies.value = [];
      companiesFailed.value = true;
    }
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

const isPresale = computed(() => (order.value?.preorderStatus ?? 0) > 0);
const unpaid = computed(() => order.value?.orderStatus === 0);
const waitFinal = computed(() => order.value?.orderStatus === 1);
const waitShip = computed(() => order.value?.orderStatus === 2);
const shipped = computed(() => order.value?.orderStatus === 3);
const cancellable = computed(() => unpaid.value);
const completable = computed(() => shipped.value);

/** 到期只触发刷新：超时取消由服务端 Job 完成，前端绝不本地改状态；尾款阶段的 expireAt 即尾款截止 */
const { remaining, now } = useCountdown(
  () => (order.value ? orderPayDeadline(order.value) : null),
  () => void load(),
);

/** 尾款窗口按订单级快照判定，now 由倒计时推进，跨过开放/截止点时按钮与提示自动切换 */
const payWindow = computed(() =>
  order.value ? resolveOrderPayWindow(order.value, now.value) : { closed: false, notStarted: false },
);
const finalWindowDisabled = computed(() => payWindow.value.notStarted || payWindow.value.closed);
const payActionText = computed(() => orderPayActionText(order.value?.orderStatus ?? 0, payWindow.value));

const finalWindowText = computed(() => {
  const data = order.value;
  if (!data?.finalPayEndAt && !data?.finalPayStartAt) {
    return '';
  }
  const start = data.finalPayStartAt ? formatDateTime(data.finalPayStartAt) : '';
  const end = data.finalPayEndAt ? formatDateTime(data.finalPayEndAt) : '';
  if (start && end) {
    return `${start} 至 ${end}`;
  }
  return end ? `截止 ${end}` : `${start} 起开放`;
});

const payableLabel = computed(() => {
  if (waitFinal.value || (unpaid.value && isPresale.value)) {
    return isPresale.value && waitFinal.value ? '待付尾款' : '应付定金';
  }
  if (unpaid.value) {
    return '应付金额';
  }
  return '实付金额';
});

const payableValue = computed(() => {
  if (!order.value) {
    return 0;
  }
  return unpaid.value || waitFinal.value ? order.value.payableAmount : order.value.paidAmount;
});

interface Step {
  label: string;
  done: boolean;
  active: boolean;
}

/** 预售订单状态步骤条：定金 → 尾款 → 发货 → 完成；普通：付款 → 发货 → 完成；已取消与已退款没有推进链路 */
const steps = computed<Step[]>(() => {
  const current = order.value?.orderStatus ?? 0;
  if (current === 5 || current === 6) {
    return [];
  }
  const reached = isPresale.value
    ? Math.min(4, current)
    : current === 0
      ? 0
      : current === 2
        ? 1
        : current === 3
          ? 2
          : current === 4
            ? 3
            : 0;
  const labels = isPresale.value ? ['付定金', '付尾款', '发货', '完成'] : ['付款', '发货', '完成'];
  const last = labels.length - 1;
  return labels.map((label, index) => ({
    label,
    done: index < reached,
    active: index === reached && reached <= last,
  }));
});

const receiverText = computed(() => {
  const data = order.value;
  if (!data) {
    return '';
  }
  return `${data.receiverName}　${data.receiverPhone}`;
});

function itemSpec(item: MallOrderDetailDto['items'][number]): string {
  if (item.skuName) {
    return item.skuName;
  }
  const spec = parseSpec(item.specJson);
  const parts = Object.entries(spec).map(([key, value]) => `${key} ${value}`);
  return parts.length ? parts.join(' / ') : '默认规格';
}

// ===== 支付：余额扣账户钱，模拟支付只记流水，两者的状态校验都以服务端返回为准 =====
type PayMethod = 'balance' | 'simulated';

const payOpen = ref(false);
const payLoading = ref(false);
const payMethod = ref<PayMethod>('balance');
const balance = ref(0);
const balanceLoaded = ref(false);
const balanceFailed = ref(false);

async function openPay() {
  if (!order.value || finalWindowDisabled.value) {
    return;
  }
  payOpen.value = true;
  payLoading.value = true;
  payMethod.value = 'balance';
  balanceLoaded.value = false;
  balanceFailed.value = false;
  try {
    const account = await memberApi.getAccount();
    balance.value = account.balance;
    balanceLoaded.value = true;
  } catch {
    // 读余额失败不能按 0 元继续，否则会误报「余额不足」，让用户以为账户没钱
    balanceFailed.value = true;
  } finally {
    payLoading.value = false;
  }
}

const insufficient = computed(() => balanceLoaded.value && balance.value < (order.value?.payableAmount ?? 0));
const shortfall = computed(() => Math.max(0, (order.value?.payableAmount ?? 0) - balance.value));
const payDisabled = computed(
  () =>
    payLoading.value ||
    finalWindowDisabled.value ||
    (payMethod.value === 'balance' && (!balanceLoaded.value || insufficient.value)),
);

async function confirmPay() {
  if (!order.value || acting.value || payDisabled.value) {
    return;
  }
  acting.value = true;
  try {
    if (payMethod.value === 'balance') {
      await mallApi.payWithBalance(order.value.id);
    } else {
      await mallApi.paySimulated(order.value.id);
    }
    payOpen.value = false;
    showToast('支付成功');
    await load();
  } catch {
    // 「账户余额不足。」「订单已超时」「当前订单状态不能支付。」等文案已由拦截器 toast
    await load();
  } finally {
    acting.value = false;
  }
}

async function cancelOrder() {
  const target = order.value;
  if (!target || acting.value) {
    return;
  }
  // 确认框期间先占位，避免连点弹出两个对话框、提交两次取消
  acting.value = true;
  try {
    await showConfirmDialog({ title: '取消订单', message: '取消后库存将释放，不可恢复。' });
  } catch {
    acting.value = false;
    return;
  }
  try {
    await mallApi.cancelOrder(target.id);
    showToast('订单已取消');
    await load();
  } catch {
    // 「当前订单状态不能取消。」等拒绝已由拦截器 toast；回读服务端状态，避免页面停在旧状态
    await load();
  } finally {
    acting.value = false;
  }
}

async function completeOrder() {
  const target = order.value;
  if (!target || acting.value) {
    return;
  }
  acting.value = true;
  try {
    await showConfirmDialog({ title: '确认收货', message: '请收到商品并核对无误后再确认。' });
  } catch {
    acting.value = false;
    return;
  }
  try {
    await mallApi.completeOrder(target.id);
    showToast('已确认收货');
    await load();
  } catch {
    await load();
  } finally {
    acting.value = false;
  }
}

// ===== 售后：可申请状态、金额与类型判定全部走 utils，页面只做交互与展示 =====
const afterSaleProcessing = computed(() => !!order.value && activeAfterSaleStatus(order.value.afterSaleStatus));
const afterSaleApplicable = computed(() => !!order.value && canApplyAfterSale(order.value));
const refundPreview = computed(() => (order.value ? refundableAmount(order.value) : 0));
const afterSaleTypePreview = computed(() =>
  afterSaleTypeText(deriveAfterSaleType(order.value?.orderStatus ?? 0)),
);

const afterSaleOpen = ref(false);
const afterSaleReason = ref('');
const afterSaleReasonError = ref('');

/** 订单行内联的是「最新一条售后」的状态；已退款/已拒绝/已取消都不再是处理中，但详情仍需可查 */
const afterSaleInfo = computed(() =>
  order.value?.afterSaleStatus === null || order.value?.afterSaleStatus === undefined
    ? null
    : {
        text: afterSaleStatusText(order.value.afterSaleStatus),
        className: afterSaleStatusClass(order.value.afterSaleStatus),
      },
);

function openAfterSale() {
  afterSaleReason.value = '';
  afterSaleReasonError.value = '';
  afterSaleOpen.value = true;
}

async function submitAfterSale() {
  const target = order.value;
  if (!target || acting.value) {
    return;
  }
  const invalid = validateAfterSaleReason(afterSaleReason.value);
  if (invalid) {
    afterSaleReasonError.value = invalid;
    return;
  }
  acting.value = true;
  try {
    const id = await mallApi.createAfterSale(target.id, { reason: afterSaleReason.value.trim() });
    afterSaleOpen.value = false;
    showToast('售后申请已提交');
    await load();
    void router.push({ name: 'mall-after-sale-detail', params: { id } });
  } catch {
    // 「当前订单状态不能申请售后。」「当前订单没有可退款金额。」「该订单已有处理中的售后申请。」已由拦截器 toast
    await load();
  } finally {
    acting.value = false;
  }
}

/** 订单 DTO 内联最新售后的 id（Core 022000 回复）：有 id 直接进详情，没有才落到过滤后的售后列表 */
function goAfterSale(status: MallAfterSaleStatus | null) {
  const target = order.value;

  if (!target) {
    return;
  }

  if (target.afterSaleId) {
    void router.push({ name: 'mall-after-sale-detail', params: { id: target.afterSaleId } });
    return;
  }

  void router.push({ name: 'mall-after-sales', query: status === null ? {} : { status } });
}

function goMall() {
  void router.replace({ name: 'mall' });
}
</script>

<template>
  <div class="od-page">
    <van-nav-bar title="订单详情" left-arrow fixed placeholder @click-left="goBack" />

    <StateBlock :loading="loading" :error="error" :empty="!order" empty-text="订单不存在" @retry="load">
      <div v-if="order" class="od-body">
        <!-- 状态头 + 待付款倒计时 -->
        <section class="od-status" :class="{ 'od-status--paid': order.orderStatus >= 2 && order.orderStatus !== 5 }">
          <div class="od-status-top">
            <span class="od-status-text">{{ orderStatusText(order.orderStatus) }}</span>
            <span v-if="remaining" class="od-count num">剩 {{ remaining }} {{ waitFinal ? '后尾款截止' : '后关闭' }}</span>
          </div>
          <p v-if="unpaid" class="od-status-sub">
            <template v-if="payWindow.closed">支付时间已截止，订单正在等待系统关闭；可手动取消订单，或刷新查看最新状态。</template>
            <template v-else>请在倒计时结束前完成支付，超时订单将自动关闭</template>
          </p>
          <p v-else-if="waitFinal && isPresale" class="od-status-sub">
            <template v-if="payWindow.closed">尾款支付时间已结束，订单正在等待系统关闭，请刷新查看最新状态。</template>
            <template v-else-if="payWindow.notStarted">尚未到尾款支付时间（{{ finalWindowText }}），请到时再来</template>
            <template v-else-if="finalWindowText">定金已支付，尾款支付时间 {{ finalWindowText }}</template>
            <template v-else>定金已支付，尾款将在约定时间窗内开放，请留意发货通知</template>
          </p>
          <p v-else-if="waitShip" class="od-status-sub">商家备货中，请耐心等待发货</p>
          <button v-if="payWindow.closed" type="button" class="od-status-action" :disabled="loading" @click="load">
            {{ loading ? '刷新中…' : '刷新订单状态' }}
          </button>
        </section>

        <!-- 预售 / 普通状态步骤条 -->
        <section v-if="steps.length" class="card od-steps">
          <div class="od-step-track">
            <template v-for="(step, index) in steps" :key="step.label">
              <span v-if="index" class="od-step-line" :class="{ 'od-step-line--on': step.done || step.active }" />
              <div class="od-step">
                <span class="od-step-dot" :class="{ 'od-step-dot--on': step.done || step.active }">
                  <van-icon v-if="step.done" name="success" />
                </span>
                <span class="od-step-label" :class="{ 'od-step-label--on': step.active }">{{ step.label }}</span>
              </div>
            </template>
          </div>
        </section>

        <!-- 收货信息 -->
        <section class="card od-receiver">
          <van-icon name="location-o" class="od-receiver-icon" />
          <div class="od-receiver-main">
            <p class="od-receiver-name">{{ receiverText }}</p>
            <p class="od-receiver-addr">{{ order.receiverAddress }}</p>
          </div>
        </section>

        <!-- 商品行快照 -->
        <section class="card od-items">
          <div v-for="item in order.items" :key="item.skuId" class="od-line">
            <van-image v-if="item.cover" class="od-thumb" :src="item.cover" fit="cover" />
            <span v-else class="od-thumb od-thumb--empty"><i class="iconfont icon-shangcheng" /></span>
            <div class="od-line-main">
              <p class="od-line-name">{{ item.productName }}</p>
              <p class="od-line-sku">{{ itemSpec(item) }}</p>
              <div v-if="item.discountAmount > 0" class="od-line-tags">
                <span class="badge badge--member">已优惠 ¥{{ formatMoney(item.discountAmount) }}</span>
              </div>
            </div>
            <div class="od-line-right">
              <span class="od-line-unit num">¥{{ formatMoney(item.payUnitPrice) }}</span>
              <span v-if="item.originalUnitPrice > item.payUnitPrice" class="od-line-old num">
                ¥{{ formatMoney(item.originalUnitPrice) }}
              </span>
              <span class="od-line-qty num">×{{ item.quantity }}</span>
            </div>
          </div>
        </section>

        <!-- 物流 -->
        <section v-if="order.delivery" class="card od-delivery">
          <div class="od-delivery-row">
            <span class="od-delivery-label">物流公司</span>
            <span>{{ order.delivery.company }}</span>
          </div>
          <div class="od-delivery-row">
            <span class="od-delivery-label">运单号</span>
            <span class="num">{{ order.delivery.trackingNo }}</span>
          </div>
          <div class="od-delivery-row">
            <span class="od-delivery-label">发货时间</span>
            <span class="num">{{ formatDateTime(order.delivery.shippedAt) }}</span>
          </div>
          <div v-if="trackingUrl" class="od-delivery-row">
            <span class="od-delivery-label">物流跟踪</span>
            <a class="od-track" :href="trackingUrl" target="_blank" rel="noopener noreferrer">查看物流轨迹</a>
          </div>
          <p v-else-if="companiesFailed && order.delivery.deliveryCompanyId" class="od-track-hint">
            物流跟踪地址没有加载成功，运单号仍可交给承运商查询。
          </p>
        </section>

        <!-- 金额明细 -->
        <section class="card od-amount">
          <div class="od-amount-row">
            <span>商品原价</span>
            <span class="num">¥{{ formatMoney(order.originalAmount) }}</span>
          </div>
          <div v-if="order.memberDiscountAmount > 0" class="od-amount-row">
            <span>会员优惠</span>
            <span class="num od-cut">-¥{{ formatMoney(order.memberDiscountAmount) }}</span>
          </div>
          <div class="od-amount-row">
            <span>订单合计</span>
            <span class="num">¥{{ formatMoney(order.totalAmount) }}</span>
          </div>
          <div v-if="isPresale" class="od-amount-row">
            <span>已付</span>
            <span class="num">¥{{ formatMoney(order.paidAmount) }}</span>
          </div>
          <div class="od-amount-row od-amount-total">
            <span>{{ payableLabel }}</span>
            <MallPrice :value="payableValue" />
          </div>
          <p v-if="isPresale && finalWindowText" class="od-amount-note">尾款支付时间 {{ finalWindowText }}</p>
          <p v-else-if="isPresale" class="od-amount-note">预售尾款开放时间以商家最终确认为准</p>
        </section>

        <!-- 订单信息 -->
        <section class="card od-info">
          <div class="od-info-row"><span>订单编号</span><span class="num">{{ order.orderNo }}</span></div>
          <div class="od-info-row"><span>下单时间</span><span class="num">{{ formatDateTime(order.createdAt) }}</span></div>
          <div v-if="afterSaleInfo" class="od-info-row">
            <span>售后状态</span>
            <button type="button" class="od-as-link" @click="goAfterSale(order.afterSaleStatus)">
              <span class="badge" :class="afterSaleInfo.className">{{ afterSaleInfo.text }}</span>
              <van-icon name="arrow" />
            </button>
          </div>
          <div v-if="order.remark" class="od-info-row"><span>备注</span><span>{{ order.remark }}</span></div>
        </section>
      </div>
    </StateBlock>

    <!-- 操作条 -->
    <div v-if="order && (cancellable || unpaid || waitFinal || completable || afterSaleProcessing || afterSaleApplicable)" class="od-bar">
      <van-button v-if="cancellable" class="od-bar-btn" round @click="cancelOrder">取消订单</van-button>
      <van-button
        v-if="afterSaleProcessing"
        class="od-bar-btn"
        round
        @click="goAfterSale(order.afterSaleStatus)"
      >
        售后处理中
      </van-button>
      <van-button v-else-if="afterSaleApplicable" class="od-bar-btn" round @click="openAfterSale">申请售后</van-button>
      <van-button
        v-if="unpaid || waitFinal"
        class="od-bar-btn od-bar-btn--primary"
        round
        type="primary"
        :disabled="finalWindowDisabled"
        @click="openPay"
      >
        {{ payActionText }}
      </van-button>
      <van-button v-if="completable" class="od-bar-btn od-bar-btn--primary" round type="primary" @click="completeOrder">
        确认收货
      </van-button>
      <van-button v-if="order.orderStatus === 4" class="od-bar-btn" round @click="goMall">继续逛逛</van-button>
    </div>

    <!-- 支付方式二选一：余额走账户扣款，模拟只记流水，都交给服务端做状态校验 -->
    <van-popup v-model:show="payOpen" position="bottom" round safe-area-inset-bottom>
      <div v-if="order" class="od-pay">
        <div class="od-pay-head">{{ waitFinal ? '支付尾款' : '订单支付' }}</div>
        <div class="od-pay-row"><span>{{ waitFinal ? '应付尾款' : '应付金额' }}</span><MallPrice :value="order.payableAmount" /></div>
        <div class="od-pay-methods">
          <button
            type="button"
            class="od-pay-method"
            :class="{ 'od-pay-method--on': payMethod === 'balance' }"
            @click="payMethod = 'balance'"
          >
            <span class="od-pay-method__name">余额支付</span>
            <span class="od-pay-method__desc">
              {{ payLoading ? '正在读取余额…' : balanceFailed ? '余额读取失败' : `当前余额 ¥${formatMoney(balance)}` }}
            </span>
          </button>
          <button
            type="button"
            class="od-pay-method"
            :class="{ 'od-pay-method--on': payMethod === 'simulated' }"
            @click="payMethod = 'simulated'"
          >
            <span class="od-pay-method__name">模拟支付</span>
            <span class="od-pay-method__desc">不经过真实支付渠道</span>
          </button>
        </div>
        <p v-if="payMethod === 'balance' && balanceFailed" class="od-pay-warn">
          余额读取失败，请关闭后重新打开支付，或改用模拟支付；模拟支付不扣余额。
        </p>
        <p v-else-if="payMethod === 'balance' && insufficient" class="od-pay-warn">
          余额不足，还差 ¥{{ formatMoney(shortfall) }}，可改用模拟支付，或联系管理员增加余额后再支付。
        </p>
        <p v-else-if="payMethod === 'simulated'" class="od-pay-hint">
          只把订单标记为已支付并留下一笔支付记录，不扣余额也不发起真实扣款。
        </p>
        <van-button
          class="od-pay-btn"
          block
          round
          type="primary"
          :loading="acting"
          :disabled="payDisabled"
          @click="confirmPay"
        >
          确认支付
        </van-button>
      </div>
    </van-popup>

    <!-- 申请售后：类型与金额都是服务端口径，只读展示 -->
    <van-popup v-model:show="afterSaleOpen" position="bottom" round safe-area-inset-bottom>
      <div v-if="order" class="od-as">
        <div class="od-as-head">申请售后</div>
        <div class="od-as-row">
          <span>订单编号</span>
          <span class="num">{{ order.orderNo }}</span>
        </div>
        <div class="od-as-row">
          <span>售后类型</span>
          <span>{{ afterSaleTypePreview }}</span>
        </div>
        <p class="od-as-note">类型由订单当前状态自动判定，不需要选择。</p>
        <div class="od-as-row">
          <span>退款金额</span>
          <MallPrice :value="refundPreview" />
        </div>
        <p class="od-as-note">按订单已付金额全额退款，金额由服务端计算，不支持自行填写。</p>
        <van-field
          v-model="afterSaleReason"
          label="售后原因"
          type="textarea"
          rows="3"
          autosize
          placeholder="请说明商品问题或退款原因"
          :maxlength="AFTER_SALE_REASON_MAX"
          show-limit-hint
          :error-message="afterSaleReasonError"
        />
        <p class="od-as-tip">提交后申请内容与退款金额都不能修改；待处理期间可在售后详情取消，管理员通过后无法再撤销。</p>
        <van-button class="od-as-btn" block round type="primary" :loading="acting" :disabled="acting" @click="submitAfterSale">
          提交申请
        </van-button>
      </div>
    </van-popup>
  </div>
</template>

<style scoped>
.od-page {
  min-height: 100%;
  padding-bottom: calc(72px + env(safe-area-inset-bottom));
  background: var(--h5-bg);
}

.od-body {
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-md) var(--h5-gap-lg) 0;
}

.od-status {
  padding: var(--h5-gap-lg);
  border-radius: var(--h5-radius-card);
  background: var(--h5-primary);
  color: var(--h5-on-cover);
}

.od-status--paid {
  background: var(--h5-text);
}

.od-status-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}

.od-status-text {
  font-size: 18px;
  font-weight: 600;
}

.od-count {
  font-size: 13px;
  opacity: 0.95;
}

.od-status-sub {
  margin: var(--h5-gap-xs) 0 0;
  font-size: 12px;
  opacity: 0.9;
}

.od-status-action {
  margin-top: var(--h5-gap-sm);
  padding: 0;
  border: 0;
  background: none;
  color: var(--h5-on-cover);
  font: inherit;
  font-size: 12px;
  text-decoration: underline;
  opacity: 0.95;
}

.od-status-action:disabled {
  opacity: 0.6;
}

.od-steps {
  padding: var(--h5-gap-lg) var(--h5-gap-md);
}

.od-step-track {
  display: flex;
  align-items: flex-start;
}

.od-step {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: center;
  gap: var(--h5-gap-xs);
  width: 56px;
}

.od-step-line {
  flex: 1;
  height: 2px;
  margin-top: 8px;
  background: var(--h5-border);
}

.od-step-line--on {
  background: var(--h5-primary);
}

.od-step-dot {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border: 1px solid var(--h5-border);
  border-radius: 50%;
  background: var(--h5-card);
  color: var(--h5-card);
  font-size: 11px;
}

.od-step-dot--on {
  border-color: var(--h5-primary);
  background: var(--h5-primary);
}

.od-step-label {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.od-step-label--on {
  color: var(--h5-primary);
  font-weight: 600;
}

.od-receiver {
  display: flex;
  align-items: flex-start;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.od-receiver-icon {
  flex: none;
  margin-top: 2px;
  color: var(--h5-primary);
  font-size: 18px;
}

.od-receiver-main {
  min-width: 0;
}

.od-receiver-name {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}

.od-receiver-addr {
  margin: 2px 0 0;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 19px;
}

.od-items {
  padding: var(--h5-gap-sm) var(--h5-gap-lg);
}

.od-line {
  display: grid;
  grid-template-columns: 56px 1fr auto;
  gap: var(--h5-gap-sm);
  align-items: center;
  padding: var(--h5-gap-sm) 0;
}

.od-line + .od-line {
  border-top: 1px solid var(--h5-hairline);
}

.od-thumb {
  width: 56px;
  height: 56px;
  overflow: hidden;
  border-radius: var(--h5-radius-chip);
  background: var(--h5-fill);
}

.od-thumb--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--h5-text-tertiary);
  font-size: 20px;
}

.od-line-main {
  min-width: 0;
}

.od-line-name {
  display: -webkit-box;
  overflow: hidden;
  margin: 0;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: 13px;
  line-height: 19px;
}

.od-line-sku {
  margin: 2px 0 0;
  overflow: hidden;
  color: var(--h5-text-tertiary);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.od-line-tags {
  margin-top: 2px;
}

.od-line-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  font-size: 13px;
}

.od-line-old {
  color: var(--h5-text-tertiary);
  font-size: 11px;
  text-decoration: line-through;
}

.od-line-qty {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.od-delivery {
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.od-delivery-row {
  display: flex;
  justify-content: space-between;
  padding: var(--h5-gap-xs) 0;
  font-size: 13px;
}

.od-delivery-label {
  color: var(--h5-text-tertiary);
}

.od-track {
  color: var(--h5-primary);
  font-size: 13px;
}

.od-track-hint {
  margin: var(--h5-gap-xs) 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 1.6;
}

.od-amount {
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.od-amount-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--h5-gap-xs) 0;
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.od-cut {
  color: var(--h5-primary);
}

.od-amount-total {
  padding-top: var(--h5-gap-sm);
  border-top: 1px solid var(--h5-hairline);
  color: var(--h5-text);
  font-size: 14px;
  font-weight: 600;
}

.od-amount-note {
  margin: var(--h5-gap-xs) 0 0;
  color: var(--h5-text-tertiary);
  font-size: 11px;
}

.od-info {
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.od-info-row {
  display: flex;
  justify-content: space-between;
  padding: var(--h5-gap-xs) 0;
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.od-as-link {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--h5-text-tertiary);
  font: inherit;
}

.od-as-link:active {
  color: var(--h5-primary);
}

.od-bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  justify-content: flex-end;
  gap: var(--h5-gap-sm);
  padding: var(--h5-gap-sm) var(--h5-gap-md) calc(var(--h5-gap-sm) + env(safe-area-inset-bottom));
  border-top: 1px solid var(--h5-border);
  background: var(--h5-card);
}

.od-bar-btn {
  min-width: 92px;
  height: 40px;
}

.od-pay {
  padding: var(--h5-gap-lg);
}

.od-pay-head {
  margin-bottom: var(--h5-gap-md);
  font-size: 16px;
  font-weight: 600;
  text-align: center;
}

.od-pay-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--h5-gap-sm) 0;
  font-size: 14px;
}

.od-pay-hint {
  margin: var(--h5-gap-xs) 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.od-pay-methods {
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-sm);
  margin-top: var(--h5-gap-md);
}

.od-pay-method {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: var(--h5-gap-md);
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-card);
  background: var(--h5-card);
  font: inherit;
  text-align: left;
}

.od-pay-method--on {
  border-color: var(--h5-primary);
  background: var(--h5-primary-soft);
}

.od-pay-method__name {
  color: var(--h5-text);
  font-size: 14px;
  font-weight: 600;
}

.od-pay-method__desc {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.od-pay-warn {
  margin: var(--h5-gap-sm) 0 0;
  padding: var(--h5-gap-sm) var(--h5-gap-md);
  border-radius: var(--h5-radius-chip);
  background: var(--h5-warning-soft);
  color: var(--h5-warning);
  font-size: 12px;
}

.od-pay-btn {
  margin-top: var(--h5-gap-lg);
}

.od-as {
  padding: var(--h5-gap-lg) var(--h5-gap-lg) var(--h5-gap-md);
}

.od-as-head {
  margin-bottom: var(--h5-gap-md);
  font-size: 16px;
  font-weight: 600;
  text-align: center;
}

.od-as-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--h5-gap-xs) 0;
  font-size: 14px;
}

.od-as-note {
  margin: 0 0 var(--h5-gap-xs);
  color: var(--h5-text-tertiary);
  font-size: 11px;
  line-height: 17px;
}

.od-as :deep(.van-field) {
  margin-top: var(--h5-gap-sm);
  padding-left: 0;
  padding-right: 0;
  border-top: 1px solid var(--h5-hairline);
}

.od-as-tip {
  margin: var(--h5-gap-sm) 0 0;
  color: var(--h5-text-tertiary);
  font-size: 11px;
  line-height: 17px;
}

.od-as-btn {
  margin-top: var(--h5-gap-md);
}
</style>
