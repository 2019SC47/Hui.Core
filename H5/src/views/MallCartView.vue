<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { showToast } from 'vant';

import * as mallApi from '@/api/modules/mall';
import MallCartItem from '@/components/MallCartItem.vue';
import MallPrice from '@/components/MallPrice.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { useCheckoutStore, type CheckoutItem } from '@/stores/checkout';
import type { MallCartItemDto } from '@/types/shop';

const router = useRouter();
const goBack = useNavBack();
const checkout = useCheckoutStore();

const loading = ref(false);
const error = ref(false);
const rows = ref<MallCartItemDto[]>([]);
const selected = ref<Set<string>>(new Set());
const submitting = ref(false);
/** 同一 SKU 连续加减时只认最后一次提交，避免旧响应把数量改回去 */
const quantityTicket = new Map<string, number>();
const savingQuantity = ref(new Set<string>());
const removingId = ref('');

let loadTicket = 0;

async function load(silent = false) {
  const ticket = ++loadTicket;
  if (!silent) {
    loading.value = true;
    error.value = false;
  }
  try {
    const next = await mallApi.getCart();
    if (ticket !== loadTicket) return;
    rows.value = next;
    // 数量变化后重置选择：只保留仍在车里的行
    const valid = new Set(rows.value.map((row) => row.skuId));
    selected.value = new Set([...selected.value].filter((id) => valid.has(id)));
    error.value = false;
  } catch {
    if (ticket === loadTicket && !silent) error.value = true;
  } finally {
    if (ticket === loadTicket && !silent) loading.value = false;
  }
}

onMounted(load);

const selectedRows = computed(() => rows.value.filter((row) => selected.value.has(row.skuId)));
const normalSelected = computed(() => selectedRows.value.filter((row) => row.saleType !== 1));
const presaleSelected = computed(() => selectedRows.value.filter((row) => row.saleType === 1));
const mixed = computed(() => normalSelected.value.length > 0 && presaleSelected.value.length > 0);

const normalTotal = computed(() =>
  normalSelected.value.reduce((sum, row) => sum + row.memberPrice * row.quantity, 0),
);
const presaleTotal = computed(() =>
  presaleSelected.value.reduce((sum, row) => sum + (row.depositAmount ?? row.memberPrice) * row.quantity, 0),
);
const selectedCount = computed(() => selectedRows.value.length);

const allSelected = computed(() => rows.value.length > 0 && selectedCount.value === rows.value.length);

function toggle(skuId: string) {
  const row = rows.value.find((item) => item.skuId === skuId);
  if (!row || row.availableStock <= 0) {
    showToast('该规格暂时缺货');
    return;
  }
  const next = new Set(selected.value);
  if (next.has(skuId)) {
    next.delete(skuId);
  } else {
    next.add(skuId);
  }
  selected.value = next;
}

function toggleAll() {
  // 缺货行无法结算，全选只勾有货的
  selected.value = allSelected.value
    ? new Set()
    : new Set(rows.value.filter((row) => row.availableStock > 0).map((row) => row.skuId));
}

async function changeQuantity(item: MallCartItemDto, quantity: number) {
  if (!quantity || quantity === item.quantity) {
    return;
  }
  const previous = item.quantity;
  const ticket = (quantityTicket.get(item.skuId) ?? 0) + 1;
  quantityTicket.set(item.skuId, ticket);
  // 先写回本地，失败时再按服务端回读纠正步进器
  item.quantity = quantity;
  savingQuantity.value.add(item.skuId);
  try {
    // POST cart 为 (user,sku) upsert、quantity 绝对值；成功后本地覆盖，Core 校验库存
    await mallApi.addToCart({ skuId: item.skuId, quantity });
  } catch {
    if (quantityTicket.get(item.skuId) === ticket) {
      item.quantity = previous;
      // 库存不足等拒绝：拦截器已提示，静默回读购物车纠正数量
      await load(true);
    }
  } finally {
    if (quantityTicket.get(item.skuId) === ticket) {
      savingQuantity.value.delete(item.skuId);
    }
  }
}

async function removeRow(item: MallCartItemDto) {
  if (removingId.value) {
    return;
  }
  removingId.value = item.skuId;
  try {
    await mallApi.removeFromCart(item.skuId);
    rows.value = rows.value.filter((row) => row.skuId !== item.skuId);
    toggleRemove(item.skuId);
    showToast('已移除');
  } catch {
    // 失败提示由请求层统一给出，这里保留该行
  } finally {
    removingId.value = '';
  }
}

function toggleRemove(skuId: string) {
  const next = new Set(selected.value);
  next.delete(skuId);
  selected.value = next;
}

function toCheckoutItem(row: MallCartItemDto): CheckoutItem {
  return {
    productId: row.productId,
    skuId: row.skuId,
    productName: row.productName,
    skuName: row.skuName,
    cover: row.cover,
    saleType: row.saleType,
    price: row.price,
    memberPrice: row.memberPrice,
    depositAmount: row.depositAmount,
    quantity: row.quantity,
  };
}

function settle(group: MallCartItemDto[]) {
  if (submitting.value || !group.length) {
    return;
  }
  checkout.start(group.map(toCheckoutItem));
  void router.push({ name: 'mall-confirm' });
}
</script>

<template>
  <div class="ct-page">
    <van-nav-bar title="购物车" left-arrow fixed placeholder @click-left="goBack" />

    <StateBlock
      :loading="loading"
      :error="error"
      :empty="!loading && !error && rows.length === 0"
      empty-text="购物车还是空的"
      @retry="load"
    >
      <template v-if="rows.length">
        <div class="ct-list card">
          <MallCartItem
            v-for="row in rows"
            :key="row.skuId"
            :item="row"
            :checked="selected.has(row.skuId)"
            :busy="savingQuantity.has(row.skuId)"
            :removing="removingId === row.skuId"
            @toggle="toggle(row.skuId)"
            @quantity="(value) => changeQuantity(row, value)"
            @remove="removeRow(row)"
          />
        </div>
        <p class="ct-tip">左滑商品可删除；普通商品与预售商品需分开下单</p>
      </template>

      <div v-else-if="!loading && !error" class="ct-empty">
        <van-button round type="primary" @click="router.replace({ name: 'mall' })">去逛逛会员商城</van-button>
      </div>
    </StateBlock>

    <div v-if="rows.length" class="ct-bar">
      <van-checkbox :model-value="allSelected" checked-color="var(--h5-primary)" @click="toggleAll">全选</van-checkbox>
      <div class="ct-bar-main">
        <template v-if="mixed">
          <span class="ct-bar-note">普通与预售需分开结算</span>
        </template>
        <template v-else-if="presaleSelected.length">
          <span class="ct-bar-label">定金合计</span>
          <MallPrice :value="presaleTotal" />
        </template>
        <template v-else>
          <span class="ct-bar-label">合计</span>
          <MallPrice :value="normalTotal" />
        </template>
      </div>
      <template v-if="mixed">
        <van-button class="ct-bar-btn" round type="primary" @click="settle(normalSelected)">
          普通{{ normalSelected.length }}件结算
        </van-button>
        <van-button class="ct-bar-btn" round type="primary" @click="settle(presaleSelected)">
          预售{{ presaleSelected.length }}件结算
        </van-button>
      </template>
      <van-button
        v-else
        class="ct-bar-btn"
        round
        type="primary"
        :disabled="selectedCount === 0"
        @click="settle(selectedRows)"
      >
        结算{{ selectedCount ? `(${selectedCount})` : '' }}
      </van-button>
    </div>
  </div>
</template>

<style scoped>
.ct-page {
  min-height: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg) calc(72px + env(safe-area-inset-bottom));
  background: var(--h5-bg);
}

.ct-list {
  overflow: hidden;
}

.ct-tip {
  margin: var(--h5-gap-sm) var(--h5-gap-xs) 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.ct-empty {
  display: flex;
  justify-content: center;
  padding: var(--h5-gap-xl) 0;
}

.ct-bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  padding: var(--h5-gap-sm) var(--h5-gap-md) calc(var(--h5-gap-sm) + env(safe-area-inset-bottom));
  border-top: 1px solid var(--h5-border);
  background: var(--h5-card);
}

.ct-bar-main {
  display: flex;
  flex: 1;
  align-items: baseline;
  justify-content: flex-end;
  gap: var(--h5-gap-xs);
  min-width: 0;
}

.ct-bar-label {
  color: var(--h5-text-secondary);
  font-size: 12px;
}

.ct-bar-note {
  color: var(--h5-warning);
  font-size: 12px;
}

.ct-bar-btn {
  flex: none;
  height: 40px;
  padding: 0 var(--h5-gap-md);
}
</style>
