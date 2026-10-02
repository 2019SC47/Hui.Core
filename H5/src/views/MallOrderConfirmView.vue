<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { showToast } from 'vant';

import * as mallApi from '@/api/modules/mall';
import AddressEditorPopup from '@/components/AddressEditorPopup.vue';
import MallPrice from '@/components/MallPrice.vue';
import { useNavBack } from '@/composables/useNavBack';
import { useCheckoutStore } from '@/stores/checkout';
import type { MallAddressDto, MallOrderPreviewDto } from '@/types/shop';
import { formatMoney } from '@/utils/format';
import { saleTypeText } from '@/utils/mall';
import {
  buildPreviewItems,
  createPreviewScheduler,
  previewAmountRows,
  previewFinalWindowText,
  previewLines,
  previewMemberLevelText,
  previewPayableLabel,
  previewSignature,
  previewSubmittable,
} from '@/utils/mallCheckout';

const router = useRouter();
const goBack = useNavBack();
const checkout = useCheckoutStore();

const addresses = ref<MallAddressDto[]>([]);
const selectedId = ref('');
const pickerOpen = ref(false);
const editorOpen = ref(false);
const remark = ref('');
const submitting = ref(false);

/** 金额、行集合与尾款窗口的唯一来源；null 表示当前没有可用的试算结果 */
const preview = ref<MallOrderPreviewDto | null>(null);
// 进页即开始试算，避免首帧闪出「重新试算」而不是加载态
const previewLoading = ref(true);
const previewFailed = ref(false);

const isPresale = computed(() => preview.value?.saleType === 1);
const lines = computed(() => (preview.value ? previewLines(preview.value) : []));
const amountRows = computed(() => (preview.value ? previewAmountRows(preview.value) : []));
const finalWindowText = computed(() => (preview.value ? previewFinalWindowText(preview.value) : ''));
const payableLabel = computed(() => (preview.value ? previewPayableLabel(preview.value) : '应付'));
const payableAmount = computed(() => preview.value?.payableAmount ?? null);
const memberLevelText = computed(() => (preview.value ? previewMemberLevelText(preview.value) : ''));
const groupSaleTypeText = computed(() => (preview.value ? saleTypeText(preview.value.saleType) : ''));

/** 没算过、正在重算、试算失败都等于金额不可知，金额不可知就不允许提交 */
const canSubmit = computed(() => previewSubmittable(preview.value, previewLoading.value, previewFailed.value));

const scheduler = createPreviewScheduler<MallOrderPreviewDto>({
  load: () => {
    const items = buildPreviewItems(checkout.items);
    if (!items) {
      return Promise.reject(new Error('没有可试算的商品。'));
    }
    return mallApi.previewOrder(items);
  },
  applied: (value) => {
    preview.value = value;
    previewLoading.value = false;
    previewFailed.value = false;
  },
  failed: () => {
    // 服务端业务文案已由请求层逐字提示，这里只负责把金额区切到失败态
    preview.value = null;
    previewLoading.value = false;
    previewFailed.value = true;
  },
});

function requestPreview(immediate = false) {
  // 商品集合变了，旧金额既不能继续显示，更不能被当成新的一组提交
  preview.value = null;
  previewFailed.value = false;
  previewLoading.value = true;
  if (immediate) {
    scheduler.refresh();
    return;
  }
  scheduler.schedule();
}

/** 混单、库存不足这类拒绝要在购物车里改，留在本页重试只会再失败一次 */
function backToCart() {
  void router.replace({ name: 'mall-cart' });
}

watch(
  () => previewSignature(checkout.items),
  (signature) => {
    if (!signature) {
      // 结算快照被清空：不再发请求，交给 isEmpty 分支导回购物车
      preview.value = null;
      previewLoading.value = false;
      return;
    }
    requestPreview();
  },
);

onBeforeUnmount(() => {
  scheduler.dispose();
});

async function loadAddresses(preferId?: string) {
  const list = await mallApi.getAddresses().catch(() => [] as MallAddressDto[]);
  addresses.value = list;
  if (preferId && list.some((item) => item.id === preferId)) {
    selectedId.value = preferId;
    return;
  }
  if (!list.some((item) => item.id === selectedId.value)) {
    selectedId.value = (list.find((item) => item.isDefault) ?? list[0])?.id ?? '';
  }
}

onMounted(() => {
  if (checkout.isEmpty) {
    void router.replace({ name: 'mall-cart' });
    return;
  }
  void loadAddresses();
  requestPreview(true);
});

const selectedAddress = computed(() => addresses.value.find((item) => item.id === selectedId.value) ?? null);

function fullAddress(address: MallAddressDto): string {
  return [address.country, address.province, address.city, address.district, address.detail]
    .filter(Boolean)
    .join(' ');
}

async function submit() {
  const confirmed = preview.value;
  if (submitting.value || !confirmed || !canSubmit.value) {
    return;
  }
  if (!selectedId.value) {
    showToast('请选择收货地址');
    pickerOpen.value = true;
    return;
  }
  submitting.value = true;
  try {
    const orderId = await mallApi.createOrder({
      addressId: selectedId.value,
      remark: remark.value.trim() || null,
      // 提交服务端试算出来的行集合（重复 skuId 已被 Core 合并），所见金额即所提交商品
      items: confirmed.items.map((row) => ({ skuId: row.skuId, quantity: row.quantity })),
    });
    checkout.clear();
    await router.replace({ name: 'mall-order-detail', params: { id: orderId } });
  } catch {
    // 地址、库存、预售配置等拒绝都是 Core 的业务文案，已由请求层逐字提示
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="cf-page">
    <van-nav-bar title="确认订单" left-arrow fixed placeholder @click-left="goBack" />

    <template v-if="!checkout.isEmpty">
      <!-- 收货地址 -->
      <section class="card cf-addr" @click="pickerOpen = true">
        <template v-if="selectedAddress">
          <div class="cf-addr-head">
            <span class="cf-addr-name">{{ selectedAddress.receiverName }}</span>
            <span class="cf-addr-phone num">{{ selectedAddress.phone }}</span>
            <span v-if="selectedAddress.isDefault" class="badge badge--member">默认</span>
          </div>
          <p class="cf-addr-detail">{{ fullAddress(selectedAddress) }}</p>
        </template>
        <div v-else class="cf-addr-empty">
          <van-icon name="location-o" size="18" />
          <span>请选择收货地址</span>
        </div>
        <van-icon name="arrow" class="cf-addr-arrow" />
      </section>

      <!-- 备注：不参与试算，金额失败态下也能填写 -->
      <section class="card cf-remark">
        <van-field
          v-model="remark"
          label="备注"
          type="textarea"
          rows="1"
          autosize
          maxlength="200"
          placeholder="选填，给卖家留言"
        />
      </section>

      <!-- 试算进行中 -->
      <section v-if="previewLoading" class="card cf-state">
        <van-loading size="22" vertical text="正在试算金额" />
      </section>

      <!-- 试算失败：没有金额就不给提交 -->
      <section v-else-if="previewFailed || !preview" class="card cf-state">
        <p class="cf-state-text">金额试算失败，暂时无法提交订单。<br />可重新试算，或回购物车调整商品。</p>
        <div class="cf-state-actions">
          <van-button round size="small" class="cf-state-btn" @click="backToCart">返回购物车</van-button>
          <van-button round type="primary" size="small" class="cf-state-btn" @click="requestPreview(true)">
            重新试算
          </van-button>
        </div>
      </section>

      <template v-else>
        <!-- 商品快照：行集合与顺序按服务端试算结果渲染 -->
        <section class="card cf-items">
          <div class="cf-group-tag">
            <span class="badge" :class="isPresale ? 'badge--sale' : 'badge--state-muted'">
              {{ groupSaleTypeText }}
            </span>
            <span class="badge badge--state-muted">{{ memberLevelText }}</span>
            <span class="cf-group-note">普通与预售商品需分开下单</span>
          </div>

          <div v-for="line in lines" :key="line.skuId" class="cf-line">
            <van-image v-if="line.cover" class="cf-thumb" :src="line.cover" fit="cover" />
            <span v-else class="cf-thumb cf-thumb--empty"><i class="iconfont icon-shangcheng" /></span>
            <div class="cf-line-main">
              <p class="cf-line-name">{{ line.productName }}</p>
              <p class="cf-line-sku">{{ line.specText }}</p>
              <p class="cf-line-stock num">余 {{ line.availableStock }} 件</p>
            </div>
            <div class="cf-line-price">
              <span class="cf-line-unit num">{{ line.unitText }}</span>
              <span v-if="line.finalText" class="cf-line-extra num">{{ line.finalText }}</span>
              <span v-if="line.originalText" class="cf-line-old num">{{ line.originalText }}</span>
              <span class="cf-line-qty num">×{{ line.quantity }}</span>
            </div>
          </div>

          <p class="cf-items-note">库存余量来自试算结果，试算不锁定库存。</p>
        </section>

        <!-- 金额明细：数值全部是服务端试算返回 -->
        <section class="card cf-amount">
          <div
            v-for="row in amountRows"
            :key="row.label"
            class="cf-amount-row"
            :class="{ 'cf-amount-total': row.tone === 'total' }"
          >
            <span>{{ row.label }}</span>
            <MallPrice v-if="row.tone === 'total'" :value="row.amount" />
            <span v-else class="num" :class="{ 'cf-amount-cut': row.tone === 'cut' }">
              {{ row.tone === 'cut' ? '-' : '' }}¥{{ formatMoney(row.amount) }}
            </span>
          </div>
          <p v-if="finalWindowText" class="cf-amount-note">尾款支付时间 {{ finalWindowText }}</p>
          <p class="cf-amount-note">最终金额以下单后的订单为准。</p>
        </section>
      </template>

      <div class="cf-bar">
        <div class="cf-bar-main">
          <span class="cf-bar-label">{{ payableLabel }}</span>
          <MallPrice v-if="payableAmount !== null" :value="payableAmount" />
          <span v-else class="cf-bar-unknown num">--</span>
        </div>
        <van-button
          class="cf-bar-btn"
          round
          type="primary"
          :loading="submitting"
          :disabled="!canSubmit"
          @click="submit"
        >
          提交订单
        </van-button>
      </div>
    </template>

    <!-- 地址选择弹层 -->
    <van-popup v-model:show="pickerOpen" position="bottom" round safe-area-inset-bottom>
      <div class="cf-picker">
        <div class="cf-picker-head">选择收货地址</div>
        <div class="cf-picker-list">
          <button
            v-for="address in addresses"
            :key="address.id"
            type="button"
            class="cf-picker-item"
            :class="{ 'cf-picker-item--on': selectedId === address.id }"
            @click="selectedId = address.id; pickerOpen = false"
          >
            <div class="cf-picker-main">
              <div class="cf-picker-name">
                {{ address.receiverName }}
                <span class="num">{{ address.phone }}</span>
                <span v-if="address.isDefault" class="badge badge--member">默认</span>
              </div>
              <p class="cf-picker-detail">{{ fullAddress(address) }}</p>
            </div>
            <van-icon v-if="selectedId === address.id" name="success" class="cf-picker-check" />
          </button>
          <p v-if="!addresses.length" class="cf-picker-empty">还没有收货地址，请先新增</p>
        </div>
        <div class="cf-picker-foot">
          <van-button block round @click="editorOpen = true">新增收货地址</van-button>
        </div>
      </div>
    </van-popup>

    <AddressEditorPopup v-model:show="editorOpen" :address="null" @saved="(id) => loadAddresses(id)" />
  </div>
</template>

<style scoped>
.cf-page {
  min-height: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg) calc(72px + env(safe-area-inset-bottom));
  background: var(--h5-bg);
}

.cf-page > section {
  margin-bottom: var(--h5-gap-md);
}

.cf-addr {
  position: relative;
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.cf-addr-head {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
}

.cf-addr-name {
  font-size: 15px;
  font-weight: 600;
}

.cf-addr-phone {
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.cf-addr-detail {
  margin: var(--h5-gap-xs) 0 0;
  padding-right: var(--h5-gap-lg);
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
}

.cf-addr-empty {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  color: var(--h5-text-secondary);
  font-size: 14px;
}

.cf-addr-arrow {
  position: absolute;
  top: 50%;
  right: var(--h5-gap-md);
  transform: translateY(-50%);
  color: var(--van-gray-7);
  font-size: 14px;
}

.cf-addr:active,
.cf-picker-item:active {
  background: var(--h5-fill);
}

.cf-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--h5-gap-md);
  min-height: 160px;
  padding: var(--h5-gap-lg);
}

.cf-state-text {
  margin: 0;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
  text-align: center;
}

.cf-state-actions {
  display: flex;
  gap: var(--h5-gap-sm);
}

.cf-state-btn {
  min-width: 104px;
  height: 40px;
}

.cf-items {
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.cf-group-tag {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  padding-bottom: var(--h5-gap-sm);
}

.cf-group-note {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.cf-line {
  display: grid;
  grid-template-columns: 52px 1fr auto;
  gap: var(--h5-gap-sm);
  align-items: center;
  padding: var(--h5-gap-sm) 0;
  border-top: 1px solid var(--h5-hairline);
}

.cf-thumb {
  width: 52px;
  height: 52px;
  overflow: hidden;
  border-radius: var(--h5-radius-chip);
  background: var(--h5-fill);
}

.cf-thumb--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--h5-text-tertiary);
  font-size: 20px;
}

.cf-line-main {
  min-width: 0;
}

.cf-line-name {
  display: -webkit-box;
  overflow: hidden;
  margin: 0;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: 13px;
  line-height: 19px;
}

.cf-line-sku {
  margin: 1px 0 0;
  overflow: hidden;
  color: var(--h5-text-tertiary);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cf-line-stock {
  margin: 1px 0 0;
  color: var(--h5-text-tertiary);
  font-size: 11px;
}

.cf-line-price {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 1px;
  color: var(--h5-text);
  font-size: 13px;
}

.cf-line-unit {
  font-weight: 600;
}

.cf-line-extra,
.cf-line-old {
  color: var(--h5-text-tertiary);
  font-size: 11px;
}

.cf-line-old {
  text-decoration: line-through;
}

.cf-line-qty {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.cf-items-note {
  margin: var(--h5-gap-xs) 0 0;
  padding-top: var(--h5-gap-xs);
  border-top: 1px solid var(--h5-hairline);
  color: var(--h5-text-tertiary);
  font-size: 11px;
  line-height: 17px;
}

.cf-remark {
  padding: 2px 0;
}

.cf-amount {
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.cf-amount-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--h5-gap-xs) 0;
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.cf-amount-cut {
  color: var(--h5-primary);
}

.cf-amount-total {
  padding-top: var(--h5-gap-sm);
  border-top: 1px solid var(--h5-hairline);
  color: var(--h5-text);
  font-size: 14px;
  font-weight: 600;
}

.cf-amount-note {
  margin: var(--h5-gap-xs) 0 0;
  color: var(--h5-text-tertiary);
  font-size: 11px;
  line-height: 17px;
}

.cf-bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-sm) var(--h5-gap-md) calc(var(--h5-gap-sm) + env(safe-area-inset-bottom));
  border-top: 1px solid var(--h5-border);
  background: var(--h5-card);
}

.cf-bar-main {
  display: flex;
  flex: 1;
  align-items: baseline;
  justify-content: flex-end;
  gap: var(--h5-gap-xs);
}

.cf-bar-label {
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.cf-bar-unknown {
  color: var(--h5-text-tertiary);
  font-size: 16px;
  font-weight: 600;
}

.cf-bar-btn {
  flex: none;
  min-width: 116px;
  height: 44px;
}

.cf-picker {
  padding: var(--h5-gap-lg) 0 var(--h5-gap-md);
}

.cf-picker-head {
  padding-bottom: var(--h5-gap-md);
  font-size: 16px;
  font-weight: 600;
  text-align: center;
}

.cf-picker-list {
  max-height: 50vh;
  overflow-y: auto;
  border-top: 1px solid var(--h5-hairline);
}

.cf-picker-item {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 44px;
  padding: var(--h5-gap-md) var(--h5-gap-lg);
  border: 0;
  border-bottom: 1px solid var(--h5-hairline);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
}

.cf-picker-item--on {
  background: var(--h5-primary-soft);
}

.cf-picker-main {
  flex: 1;
  min-width: 0;
}

.cf-picker-name {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  font-size: 14px;
  font-weight: 600;
}

.cf-picker-detail {
  margin: 2px 0 0;
  color: var(--h5-text-secondary);
  font-size: 12px;
  line-height: 18px;
}

.cf-picker-check {
  flex: none;
  color: var(--h5-primary);
  font-size: 18px;
}

.cf-picker-empty {
  padding: var(--h5-gap-xl) 0;
  color: var(--h5-text-tertiary);
  font-size: 13px;
  text-align: center;
}

.cf-picker-foot {
  padding: var(--h5-gap-md) var(--h5-gap-lg) 0;
}
</style>
