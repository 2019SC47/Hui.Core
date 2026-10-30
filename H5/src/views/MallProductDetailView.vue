<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showToast } from 'vant';

import * as mallApi from '@/api/modules/mall';
import MallPrice from '@/components/MallPrice.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { useRequireLogin } from '@/composables/useRequireLogin';
import { useCheckoutStore, type CheckoutItem } from '@/stores/checkout';
import type { MallProductDetailDto, MallSkuDto } from '@/types/shop';
import { formatCount, formatDateTime, formatDiscount } from '@/utils/format';
import { saleTypeText, skuSpecText } from '@/utils/mall';

const route = useRoute();
const router = useRouter();
const goBack = useNavBack();
const requireLogin = useRequireLogin();
const checkout = useCheckoutStore();

const productId = String(route.params.id);
const product = ref<MallProductDetailDto | null>(null);
const loading = ref(false);
const error = ref(false);
const skuOpen = ref(false);
const quantity = ref(1);
const selectedSkuId = ref('');
const favoriting = ref(false);
const adding = ref(false);

async function load() {
  loading.value = true;
  error.value = false;
  try {
    product.value = await mallApi.getProduct(productId);
    selectedSkuId.value = product.value.skus[0]?.id ?? '';
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

const selectedSku = computed<MallSkuDto | null>(
  () => product.value?.skus.find((sku) => sku.id === selectedSkuId.value) ?? null,
);

const isPresale = computed(() => product.value?.saleType === 1);
const soldOut = computed(() => !selectedSku.value || selectedSku.value.availableStock <= 0);

/** 划线价优先用 Core 给的 originalPrice，没有再退回原价 */
const linePrice = computed(() => {
  const sku = selectedSku.value;
  if (!sku) {
    return null;
  }
  return sku.originalPrice ?? (sku.price > sku.memberPrice ? sku.price : null);
});

const discountText = computed(() => formatDiscount(selectedSku.value?.memberDiscountRate ?? 1));
const specText = computed(() => (selectedSku.value ? skuSpecText(selectedSku.value) : '选择规格'));

async function toggleFavorite() {
  if (!product.value || favoriting.value || !requireLogin()) {
    return;
  }
  favoriting.value = true;
  try {
    const result = await mallApi.toggleFavorite(product.value.id);
    product.value.favorited = result.active;
    showToast(result.active ? '已收藏' : '已取消收藏');
  } catch {
    // 收藏态以服务端返回为准，失败维持原状态；文案已由拦截器提示
  } finally {
    favoriting.value = false;
  }
}

function buildCheckoutItem(qty: number): CheckoutItem | null {
  const sku = selectedSku.value;
  if (!product.value || !sku) {
    return null;
  }
  return {
    productId: product.value.id,
    skuId: sku.id,
    productName: product.value.name,
    skuName: skuSpecText(sku),
    cover: product.value.cover,
    saleType: product.value.saleType,
    price: sku.price,
    memberPrice: sku.memberPrice,
    depositAmount: sku.depositAmount,
    quantity: qty,
  };
}

/** 加购成功返回 true，供弹层决定是否收起 */
async function addToCart(): Promise<boolean> {
  const sku = selectedSku.value;
  if (!sku || soldOut.value || adding.value || !requireLogin()) {
    return false;
  }
  adding.value = true;
  try {
    // POST cart 是 (user,sku) upsert、quantity 为绝对值：必须先读到现有数量才能累加
    const cart = await mallApi.getCart();
    const current = cart.find((row) => row.skuId === sku.id)?.quantity ?? 0;
    const next = Math.min(current + quantity.value, sku.availableStock);
    await mallApi.addToCart({ skuId: sku.id, quantity: next });
    showToast('已加入购物车');
    return true;
  } catch {
    // 读车失败不能按空车累加，否则绝对值 upsert 会把购物车已有数量覆盖掉；文案已由拦截器提示
    return false;
  } finally {
    adding.value = false;
  }
}

/** 弹层内的加购：成功才收起，失败留在规格上下文里重试 */
async function addToCartFromSheet() {
  if (await addToCart()) {
    skuOpen.value = false;
  }
}

function buyNow() {
  const sku = selectedSku.value;
  if (!sku || soldOut.value || !requireLogin()) {
    return;
  }
  const item = buildCheckoutItem(Math.min(quantity.value, sku.availableStock));
  if (!item) {
    return;
  }
  checkout.start([item]);
  void router.push({ name: 'mall-confirm' });
}

function goCart() {
  void router.push({ name: 'mall-cart' });
}
</script>

<template>
  <div class="pd-page">
    <van-nav-bar title="商品详情" left-arrow fixed placeholder @click-left="goBack">
      <template #right>
        <span class="nav-action" @click="goCart"><van-icon name="cart-o" size="20" /></span>
      </template>
    </van-nav-bar>

    <StateBlock :loading="loading" :error="error" :empty="!product" empty-text="商品已下架" @retry="load">
      <div v-if="product" class="pd-body">
        <div class="pd-cover">
          <van-image v-if="product.cover" :src="product.cover" fit="cover" width="100%" height="100%" />
          <span v-else class="pd-cover-empty"><i class="iconfont icon-shangcheng" /></span>
        </div>

        <!-- 价格 + 会员/预售信息 -->
        <section class="card pd-price-card">
          <div v-if="!isPresale" class="pd-price-row">
            <MallPrice :value="selectedSku?.memberPrice ?? 0" />
            <span v-if="linePrice !== null" class="price__old num">¥{{ linePrice.toFixed(2) }}</span>
            <span v-if="discountText" class="badge badge--member pd-tag">会员{{ discountText }}</span>
          </div>
          <div v-else class="pd-price-row">
            <span class="pd-deposit-label">定金</span>
            <MallPrice :value="selectedSku?.depositAmount ?? 0" />
            <span v-if="linePrice !== null" class="price__old num">¥{{ linePrice.toFixed(2) }}</span>
            <span class="badge badge--sale pd-tag">预售</span>
          </div>
          <div v-if="isPresale && selectedSku" class="pd-preorder">
            <span class="num">总价 ¥{{ (selectedSku.memberPrice).toFixed(2) }}</span>
            <span v-if="selectedSku.finalAmount !== null" class="num">
              尾款 ¥{{ selectedSku.finalAmount.toFixed(2) }}
            </span>
            <span v-if="selectedSku.finalPayStart" class="pd-preorder-time">
              尾款时间 {{ formatDateTime(selectedSku.finalPayStart) }}
              <template v-if="selectedSku.finalPayEnd"> 起</template>
            </span>
          </div>
          <p class="pd-name">{{ product.name }}</p>
          <p v-if="product.subtitle" class="pd-sub">{{ product.subtitle }}</p>
          <div class="pd-meta">
            <span class="num">{{ saleTypeText(product.saleType) }}</span>
            <span class="num">已售 {{ formatCount(product.soldCount) }}</span>
            <span v-if="product.ipName" class="chip pd-ip">{{ product.ipName }}</span>
          </div>
        </section>

        <!-- 规格选择 -->
        <section class="card pd-sku" @click="skuOpen = true">
          <span class="pd-sku-label">规格</span>
          <span class="pd-sku-value">{{ specText }}</span>
          <span class="pd-sku-stock num">
            库存 {{ selectedSku ? Math.min(selectedSku.availableStock, 999) : 0 }}
          </span>
          <van-icon name="arrow" class="pd-sku-arrow" />
        </section>

        <!-- 数量 -->
        <section class="card pd-qty">
          <span class="pd-sku-label">数量</span>
          <div class="pd-qty-right">
            <span v-if="soldOut" class="pd-soldout">已售罄</span>
            <van-stepper v-else v-model="quantity" min="1" :max="selectedSku?.availableStock ?? 1" integer />
          </div>
        </section>

        <!-- 详情：Core 存原始文本，按纯文本换行呈现，与文章详情一致，不做 HTML 注入 -->
        <section v-if="product.detailContent" class="card pd-detail">
          <h2 class="section-head pd-detail-head">商品详情</h2>
          <div class="pd-detail-text">{{ product.detailContent }}</div>
        </section>
      </div>
    </StateBlock>

    <!-- 底部操作条 -->
    <div v-if="product" class="pd-bar">
      <button
        type="button"
        class="pd-bar-icon"
        :class="{ 'pd-bar-icon--on': product.favorited }"
        :disabled="favoriting"
        @click="toggleFavorite"
      >
        <van-icon :name="product.favorited ? 'star' : 'star-o'" size="20" />
        <span>{{ product.favorited ? '已收藏' : '收藏' }}</span>
      </button>
      <button type="button" class="pd-bar-icon" :disabled="adding" @click="addToCart">
        <van-icon name="add-o" size="20" />
        <span>{{ adding ? '加入中…' : '加入购物车' }}</span>
      </button>
      <van-button
        class="pd-bar-buy"
        round
        type="primary"
        :disabled="soldOut"
        @click="buyNow"
      >
        {{ isPresale ? '付定金' : '立即购买' }}
      </van-button>
    </div>

    <!-- 规格弹层：选规格后价格 / 库存 / 定金联动 -->
    <van-popup v-model:show="skuOpen" position="bottom" round :style="{ padding: '0' }">
      <div v-if="product" class="pd-sheet">
        <div class="pd-sheet-price">
          <span class="pd-sheet-price-label">{{ isPresale ? '定金' : '会员价' }}</span>
          <MallPrice :value="isPresale ? (selectedSku?.depositAmount ?? 0) : (selectedSku?.memberPrice ?? 0)" />
        </div>
        <p class="pd-sheet-selected num">{{ specText }} · 库存 {{ selectedSku?.availableStock ?? 0 }}</p>
        <div class="pd-sheet-skus">
          <button
            v-for="sku in product.skus"
            :key="sku.id"
            type="button"
            class="chip pd-sku-chip"
            :class="{ 'chip--accent': selectedSkuId === sku.id, 'pd-sku-chip--off': sku.availableStock <= 0 }"
            @click="selectedSkuId = sku.id"
          >
            {{ skuSpecText(sku) }}
          </button>
        </div>
        <div class="pd-sheet-actions">
          <van-button block round :disabled="soldOut || adding" @click="addToCartFromSheet">
            {{ adding ? '加入中…' : '加入购物车' }}
          </van-button>
          <van-button block round type="primary" :disabled="soldOut" @click="skuOpen = false; buyNow()">
            {{ isPresale ? '付定金' : '立即购买' }}
          </van-button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<style scoped>
.pd-page {
  min-height: 100%;
  padding-bottom: calc(64px + env(safe-area-inset-bottom));
  background: var(--h5-bg);
}

.pd-body {
  padding: var(--h5-gap-md) var(--h5-gap-lg) 0;
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-md);
}

.pd-cover {
  aspect-ratio: 1 / 1;
  overflow: hidden;
  border-radius: var(--h5-radius-card);
  background: var(--h5-card);
}

.pd-cover :deep(.van-image) {
  display: block;
  width: 100%;
  height: 100%;
}

.pd-cover-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  color: var(--h5-text-tertiary);
  font-size: 40px;
}

.pd-price-card {
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.pd-price-row {
  display: flex;
  align-items: baseline;
  gap: var(--h5-gap-xs);
}

.pd-price-row .price {
  font-size: 22px;
}

.pd-deposit-label {
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.pd-tag {
  align-self: center;
}

.pd-preorder {
  display: flex;
  flex-wrap: wrap;
  gap: var(--h5-gap-md);
  margin-top: var(--h5-gap-xs);
  color: var(--h5-text-secondary);
  font-size: 12px;
}

.pd-preorder-time {
  color: var(--h5-text-tertiary);
}

.pd-name {
  margin: var(--h5-gap-md) 0 0;
  font-size: 17px;
  font-weight: 600;
  line-height: 25px;
}

.pd-sub {
  margin: 2px 0 0;
  color: var(--h5-text-tertiary);
  font-size: 13px;
  line-height: 20px;
}

.pd-meta {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  margin-top: var(--h5-gap-sm);
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.pd-ip {
  color: var(--h5-primary);
}

.pd-sku,
.pd-qty {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  min-height: 52px;
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.pd-sku {
  cursor: pointer;
}

.pd-sku-label {
  flex: none;
  color: var(--h5-text-secondary);
  font-size: 14px;
}

.pd-sku-value {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--h5-text);
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pd-sku-stock {
  flex: none;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.pd-sku-arrow {
  flex: none;
  color: var(--van-gray-7);
  font-size: 14px;
}

.pd-qty-right {
  display: flex;
  flex: 1;
  justify-content: flex-end;
  align-items: center;
}

.pd-soldout {
  color: var(--h5-text-tertiary);
  font-size: 13px;
}

.pd-detail {
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.pd-detail-head {
  font-size: 15px;
}

.pd-detail-text {
  color: var(--h5-text);
  font-size: 14px;
  line-height: 24px;
  white-space: pre-wrap;
  word-break: break-word;
}

.pd-bar {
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

.pd-bar-icon {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  min-width: 52px;
  border: 0;
  background: none;
  color: var(--h5-text-secondary);
  font-size: 11px;
  line-height: 15px;
}

.pd-bar-icon--on {
  color: var(--h5-primary);
}

.pd-bar-icon:disabled {
  opacity: 0.5;
}

.pd-bar-buy {
  flex: 1;
  height: 44px;
}

.pd-sheet {
  padding: var(--h5-gap-lg);
}

.pd-sheet-price {
  display: flex;
  align-items: baseline;
  gap: var(--h5-gap-sm);
}

.pd-sheet-price-label {
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.pd-sheet-selected {
  margin: var(--h5-gap-xs) 0 var(--h5-gap-md);
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.pd-sheet-skus {
  display: flex;
  flex-wrap: wrap;
  gap: var(--h5-gap-sm);
}

.pd-sku-chip {
  min-height: 34px;
  padding: 6px 14px;
  border: 1px solid var(--h5-border);
  font-size: 13px;
}

.pd-sku-chip--off {
  color: var(--h5-text-tertiary);
  text-decoration: line-through;
}

.pd-sheet-actions {
  display: flex;
  gap: var(--h5-gap-md);
  margin-top: var(--h5-gap-lg);
}
</style>
