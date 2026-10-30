<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showConfirmDialog, showToast } from 'vant';

import * as mallApi from '@/api/modules/mall';
import MallPrice from '@/components/MallPrice.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import type { MallAfterSaleDetailDto } from '@/types/shop';
import { formatDateTime, formatMoney } from '@/utils/format';
import {
  activeAfterSaleStatus,
  afterSaleItemSummary,
  afterSaleOrderStatusText,
  afterSaleStatusHint,
  afterSaleStatusText,
  afterSaleTimelineNodes,
  afterSaleTypeText,
  canCancelAfterSale,
  refundProviderText,
} from '@/utils/mallAfterSale';

const route = useRoute();
const router = useRouter();
const goBack = useNavBack();

const afterSaleId = String(route.params.id);
const afterSale = ref<MallAfterSaleDetailDto | null>(null);
const loading = ref(false);
const error = ref(false);
const canceling = ref(false);

async function load() {
  loading.value = true;
  error.value = false;
  try {
    afterSale.value = await mallApi.getAfterSale(afterSaleId);
  } catch {
    // 404（不存在或非本人）与其它失败都走错误态，Core 的业务文案已由拦截器 toast
    error.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

const timeline = computed(() => (afterSale.value ? afterSaleTimelineNodes(afterSale.value) : []));
const cancellable = computed(() => !!afterSale.value && canCancelAfterSale(afterSale.value.status));

/** 服务端没有修改售后单的接口，金额与类型也由订单快照推导，因此明确告知不可改 */
const immutableHint = computed(() =>
  afterSale.value && canCancelAfterSale(afterSale.value.status)
    ? '申请内容与退款金额提交后不可修改，如需变更请取消后重新申请。'
    : '申请已进入当前状态，退款金额由服务端按订单已付金额计算，不再支持修改。',
);

function goOrder() {
  if (afterSale.value) {
    void router.push({ name: 'mall-order-detail', params: { id: afterSale.value.orderId } });
  }
}

async function cancelAfterSale() {
  const target = afterSale.value;
  if (!target || canceling.value) {
    return;
  }
  // 确认框期间先占位，连点不会再弹第二个对话框或重复提交
  canceling.value = true;
  try {
    await showConfirmDialog({
      title: '取消售后申请',
      message:
        `确定取消售后单 ${target.afterSaleNo} 吗？\n只有待处理的申请可以取消，管理员审核通过后就再也无法撤销。`,
      confirmButtonText: '确定取消',
      confirmButtonColor: '#ee0a24',
    });
  } catch {
    canceling.value = false;
    return;
  }
  try {
    await mallApi.cancelAfterSale(target.id);
    showToast('售后申请已取消');
    await load();
  } catch {
    // 「当前售后状态不能取消。」等拒绝已由拦截器 toast；回读状态，避免页面仍显示可取消
    await load();
  } finally {
    canceling.value = false;
  }
}
</script>

<template>
  <div class="asd-page">
    <van-nav-bar title="售后详情" left-arrow fixed placeholder @click-left="goBack" />

    <StateBlock
      :loading="loading"
      :error="error"
      :empty="!afterSale"
      empty-text="售后单不存在"
      @retry="load"
    >
      <div v-if="afterSale" class="asd-body">
        <!-- 状态头 -->
        <section class="asd-status" :class="{ 'asd-status--settled': !activeAfterSaleStatus(afterSale.status) }">
          <div class="asd-status-top">
            <span class="asd-status-text">{{ afterSaleStatusText(afterSale.status) }}</span>
            <span class="badge asd-status-type">{{ afterSaleTypeText(afterSale.type) }}</span>
          </div>
          <p v-if="afterSaleStatusHint(afterSale.status)" class="asd-status-sub">
            {{ afterSaleStatusHint(afterSale.status) }}
          </p>
        </section>

        <!-- 退款金额：由服务端按订单已付金额计算，客户端不可改 -->
        <section class="card asd-amount">
          <div class="asd-amount-row">
            <span>退款金额</span>
            <MallPrice :value="afterSale.refundAmount" />
          </div>
          <p class="asd-amount-note">按订单已付金额全额退款，金额由服务端计算，客户端不能修改。</p>
        </section>

        <!-- 处理进度：只渲染服务端写入的时间节点 -->
        <section class="card asd-timeline">
          <h2 class="section-head asd-title">处理进度</h2>
          <div class="asd-track">
            <div v-for="(node, index) in timeline" :key="node.key" class="asd-node">
              <span class="asd-node-line" :class="{ 'asd-node-line--last': index === timeline.length - 1 }" />
              <span class="asd-node-dot" :class="{ 'asd-node-dot--on': index < timeline.length - 1 }" />
              <div class="asd-node-main">
                <p class="asd-node-label">{{ node.label }}</p>
                <p class="asd-node-time num">{{ formatDateTime(node.time) }}</p>
              </div>
            </div>
          </div>
          <p class="asd-tip">{{ immutableHint }}</p>
        </section>

        <!-- 管理员结论：没有值就不占版面 -->
        <section v-if="afterSale.adminRemark" class="card asd-admin">
          <h2 class="section-head asd-title">管理员说明</h2>
          <p class="asd-admin-text">{{ afterSale.adminRemark }}</p>
        </section>

        <!-- 退款流水：一笔支付一条 -->
        <section v-if="afterSale.refunds.length" class="card asd-refunds">
          <h2 class="section-head asd-title">退款流水</h2>
          <div v-for="refund in afterSale.refunds" :key="refund.id" class="asd-refund">
            <div class="asd-refund-main">
              <p class="asd-refund-title">{{ refundProviderText(refund.provider) }} 退款</p>
              <p class="asd-refund-sub num">{{ formatDateTime(refund.refundedAt) }}</p>
              <p v-if="refund.transactionNo" class="asd-refund-sub num">流水号 {{ refund.transactionNo }}</p>
            </div>
            <span class="asd-refund-amount num">¥{{ formatMoney(refund.amount) }}</span>
          </div>
        </section>

        <!-- 售后信息 -->
        <section class="card asd-info">
          <div class="asd-info-row">
            <span>售后单号</span>
            <span class="num">{{ afterSale.afterSaleNo }}</span>
          </div>
          <div class="asd-info-row">
            <span>关联订单</span>
            <span class="asd-order">
              <em v-if="afterSaleOrderStatusText(afterSale.orderStatus)" class="asd-order-flag">
                {{ afterSaleOrderStatusText(afterSale.orderStatus) }}
              </em>
              <button type="button" class="asd-link num" @click="goOrder">{{ afterSale.orderNo }} ›</button>
            </span>
          </div>
          <!-- 商品摘要由服务端从订单项内联；订单项缺失时整行不渲染，不写「未知商品」 -->
          <div v-if="afterSale.firstItemName" class="asd-info-row asd-info-row--goods">
            <span>退款商品</span>
            <span class="asd-goods">
              <van-image
                v-if="afterSale.firstItemCover"
                class="asd-thumb"
                :src="afterSale.firstItemCover"
                fit="cover"
              />
              <span v-else class="asd-thumb asd-thumb--empty"><i class="iconfont icon-shangcheng" /></span>
              <p class="asd-goods-name">{{ afterSale.firstItemName }}</p>
              <span v-if="afterSaleItemSummary(afterSale)" class="asd-goods-count num">
                {{ afterSaleItemSummary(afterSale) }}
              </span>
            </span>
          </div>
          <div class="asd-info-row">
            <span>申请时间</span>
            <span class="num">{{ formatDateTime(afterSale.createdAt) }}</span>
          </div>
          <div class="asd-reason">
            <span class="asd-reason-label">售后原因</span>
            <p class="asd-reason-text">{{ afterSale.reason }}</p>
          </div>
        </section>
      </div>
    </StateBlock>

    <div v-if="afterSale" class="asd-bar">
      <van-button class="asd-bar-btn" round @click="goOrder">查看订单</van-button>
      <van-button v-if="cancellable" class="asd-bar-btn" round :loading="canceling" :disabled="canceling" @click="cancelAfterSale">
        取消售后申请
      </van-button>
    </div>
  </div>
</template>

<style scoped>
.asd-page {
  min-height: 100%;
  padding-bottom: calc(72px + env(safe-area-inset-bottom));
  background: var(--h5-bg);
}

.asd-body {
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-md) var(--h5-gap-lg) 0;
}

.asd-status {
  padding: var(--h5-gap-lg);
  border-radius: var(--h5-radius-card);
  background: var(--h5-primary);
  color: var(--h5-on-cover);
}

.asd-status--settled {
  background: var(--h5-text);
}

.asd-status-top {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
}

.asd-status-text {
  font-size: 18px;
  font-weight: 600;
}

.asd-status-type {
  background: rgb(255 255 255 / 22%);
  color: var(--h5-on-cover);
}

.asd-status-sub {
  margin: var(--h5-gap-xs) 0 0;
  font-size: 12px;
  line-height: 18px;
  opacity: 0.92;
}

.asd-amount {
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.asd-amount-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  font-weight: 600;
}

.asd-amount-note {
  margin: var(--h5-gap-xs) 0 0;
  color: var(--h5-text-tertiary);
  font-size: 11px;
  line-height: 17px;
}

.asd-timeline {
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.asd-title {
  margin-bottom: var(--h5-gap-sm);
  font-size: 15px;
}

.asd-node {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-xs) 0 var(--h5-gap-xs) 22px;
}

.asd-node-dot {
  position: absolute;
  top: 8px;
  left: 0;
  width: 10px;
  height: 10px;
  border: 1px solid var(--h5-border);
  border-radius: 50%;
  background: var(--h5-card);
}

.asd-node-dot--on {
  border-color: var(--h5-primary);
  background: var(--h5-primary);
}

.asd-node-line {
  position: absolute;
  top: 18px;
  bottom: -6px;
  left: 5px;
  width: 1px;
  background: var(--h5-border);
}

.asd-node-line--last {
  display: none;
}

.asd-node-main {
  min-width: 0;
}

.asd-node-label {
  margin: 0;
  font-size: 13px;
  line-height: 20px;
}

.asd-node-time {
  margin: 1px 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 17px;
}

.asd-tip {
  margin: var(--h5-gap-sm) 0 0;
  padding-top: var(--h5-gap-sm);
  border-top: 1px solid var(--h5-hairline);
  color: var(--h5-text-tertiary);
  font-size: 11px;
  line-height: 17px;
}

.asd-admin {
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.asd-admin-text {
  margin: 0;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
}

.asd-refunds {
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.asd-refund {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-sm) 0;
  border-top: 1px solid var(--h5-hairline);
}

.asd-refund-main {
  min-width: 0;
}

.asd-refund-title {
  margin: 0;
  font-size: 13px;
  line-height: 19px;
}

.asd-refund-sub {
  margin: 2px 0 0;
  overflow: hidden;
  color: var(--h5-text-tertiary);
  font-size: 11px;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.asd-refund-amount {
  flex: none;
  color: var(--h5-success);
  font-size: 14px;
  font-weight: 600;
}

.asd-info {
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.asd-info-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--h5-gap-xs) 0;
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.asd-link {
  padding: 0;
  border: 0;
  background: none;
  color: var(--h5-primary);
  font-size: 13px;
}

.asd-order {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-xs);
  min-width: 0;
}

.asd-order-flag {
  font-style: normal;
  color: var(--h5-text-tertiary);
  font-size: 11px;
}

.asd-info-row--goods {
  align-items: flex-start;
}

.asd-goods {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: flex-end;
  gap: var(--h5-gap-sm);
  min-width: 0;
}

.asd-thumb {
  flex: none;
  width: 32px;
  height: 32px;
  overflow: hidden;
  border-radius: var(--h5-radius-chip);
  background: var(--h5-fill);
}

.asd-thumb--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--h5-text-tertiary);
  font-size: 14px;
}

.asd-goods-name {
  min-width: 0;
  overflow: hidden;
  margin: 0;
  color: var(--h5-text);
  font-size: 13px;
  line-height: 19px;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.asd-goods-count {
  flex: none;
  color: var(--h5-text-tertiary);
  font-size: 11px;
}

.asd-reason {
  padding-top: var(--h5-gap-sm);
  border-top: 1px solid var(--h5-hairline);
}

.asd-reason-label {
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.asd-reason-text {
  margin: var(--h5-gap-xs) 0 0;
  color: var(--h5-text);
  font-size: 13px;
  line-height: 20px;
}

.asd-bar {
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

.asd-bar-btn {
  min-width: 104px;
  height: 40px;
}
</style>
