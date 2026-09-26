<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { showToast } from 'vant';

import * as mallApi from '@/api/modules/mall';
import AddressEditorPopup from '@/components/AddressEditorPopup.vue';
import MallPrice from '@/components/MallPrice.vue';
import { useNavBack } from '@/composables/useNavBack';
import { useCheckoutStore, type CheckoutItem } from '@/stores/checkout';
import type { MallAddressDto } from '@/types/shop';
import { saleTypeText } from '@/utils/mall';

const router = useRouter();
const goBack = useNavBack();
const checkout = useCheckoutStore();

const addresses = ref<MallAddressDto[]>([]);
const selectedId = ref('');
const pickerOpen = ref(false);
const editorOpen = ref(false);
const remark = ref('');
const submitting = ref(false);

const items = computed(() => checkout.items);
const isPresale = computed(() => checkout.saleType === 1);

const originalTotal = computed(() => items.value.reduce((sum, row) => sum + row.price * row.quantity, 0));
const memberDiscount = computed(() =>
  items.value.reduce((sum, row) => sum + (row.price - row.memberPrice) * row.quantity, 0),
);
/** 预估应付：普通按会员价合计，预售按定金合计（尾款另计）；真实金额以订单详情为准 */
const payableEstimate = computed(() =>
  isPresale.value
    ? items.value.reduce((sum, row) => sum + (row.depositAmount ?? row.memberPrice) * row.quantity, 0)
    : items.value.reduce((sum, row) => sum + row.memberPrice * row.quantity, 0),
);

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
});

const selectedAddress = computed(() => addresses.value.find((item) => item.id === selectedId.value) ?? null);

function fullAddress(address: MallAddressDto): string {
  return [address.province, address.city, address.district, address.detail].filter(Boolean).join(' ');
}

function itemSpec(item: CheckoutItem): string {
  return item.skuName || '默认规格';
}

async function submit() {
  if (submitting.value) {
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
      // 只传 skuId/quantity，价格全部由 Core 结算
      items: items.value.map((row) => ({ skuId: row.skuId, quantity: row.quantity })),
    });
    checkout.clear();
    await router.replace({ name: 'mall-order-detail', params: { id: orderId } });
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

      <!-- 商品快照 -->
      <section class="card cf-items">
        <div class="cf-group-tag">
          <span class="badge" :class="isPresale ? 'badge--sale' : 'badge--state-muted'">
            {{ saleTypeText(checkout.saleType) }}
          </span>
          <span class="cf-group-note">普通与预售商品需分开下单</span>
        </div>
        <div v-for="item in items" :key="item.skuId" class="cf-line">
          <van-image v-if="item.cover" class="cf-thumb" :src="item.cover" fit="cover" />
          <span v-else class="cf-thumb cf-thumb--empty"><i class="iconfont icon-shangcheng" /></span>
          <div class="cf-line-main">
            <p class="cf-line-name">{{ item.productName }}</p>
            <p class="cf-line-sku">{{ itemSpec(item) }}</p>
          </div>
          <div class="cf-line-price">
            <span class="num">{{ isPresale ? `定金 ¥${(item.depositAmount ?? item.memberPrice).toFixed(2)}` : `¥${item.memberPrice.toFixed(2)}` }}</span>
            <span class="cf-line-qty num">×{{ item.quantity }}</span>
          </div>
        </div>
      </section>

      <!-- 备注 -->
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

      <!-- 金额预估（结算口径以 Core 为准） -->
      <section class="card cf-amount">
        <div class="cf-amount-row">
          <span>商品原价合计</span>
          <span class="num">¥{{ originalTotal.toFixed(2) }}</span>
        </div>
        <div v-if="memberDiscount > 0" class="cf-amount-row">
          <span>会员优惠</span>
          <span class="num cf-amount-cut">-¥{{ memberDiscount.toFixed(2) }}</span>
        </div>
        <div class="cf-amount-row cf-amount-total">
          <span>{{ isPresale ? '应付定金' : '应付' }}</span>
          <MallPrice :value="payableEstimate" />
        </div>
        <p v-if="isPresale" class="cf-amount-note">尾款按预售时间窗另计，最终金额以订单详情为准</p>
        <p v-else class="cf-amount-note">最终金额以订单详情为准</p>
      </section>

      <div class="cf-bar">
        <div class="cf-bar-main">
          <span class="cf-bar-label">{{ isPresale ? '定金' : '应付' }}</span>
          <MallPrice :value="payableEstimate" />
        </div>
        <van-button class="cf-bar-btn" round type="primary" :loading="submitting" @click="submit">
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

.cf-line-price {
  text-align: right;
  font-size: 13px;
}

.cf-line-qty {
  display: block;
  color: var(--h5-text-tertiary);
  font-size: 12px;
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
