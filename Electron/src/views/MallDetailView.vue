<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { ShoppingCart, Star } from '@element-plus/icons-vue';

import * as mallApi from '@/api/modules/mall';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import type { MallProductDetailDto } from '@/types/mall';

/** 商品详情：SKU 选择 + 数量 + 加入购物车 + 收藏，数据对齐 Core /v1/mall/products/{id} */

const router = useRouter();

const productId = computed(() => String(router.currentRoute.value.params.id ?? ''));

const detail = ref<MallProductDetailDto | null>(null);
const loading = ref(true);
const failed = ref(false);
const selectedSkuId = ref('');
const quantity = ref(1);
const adding = ref(false);
const favoriting = ref(false);

const selectedSku = computed(() => detail.value?.skus.find((sku) => sku.id === selectedSkuId.value) ?? null);
const isPreorder = computed(() => detail.value?.saleType === 1);
const unitPrice = computed(() => {
  if (!selectedSku.value) return 0;
  return selectedSku.value.memberPrice > 0 && selectedSku.value.memberPrice < selectedSku.value.price
    ? selectedSku.value.memberPrice
    : selectedSku.value.price;
});
const totalAmount = computed(() => unitPrice.value * quantity.value);

function formatPrice(value: number): string {
  return `¥${value.toFixed(2)}`;
}

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    detail.value = await mallApi.getProduct(productId.value);
    selectedSkuId.value = detail.value.skus[0]?.id ?? '';
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function addToCart() {
  const sku = selectedSku.value;
  if (!sku || adding.value) return;
  if (quantity.value < 1 || quantity.value > 999) {
    ElMessage.warning('购买数量需在 1-999 之间');
    return;
  }
  adding.value = true;
  try {
    // SaveCart 按绝对数量覆盖。读车失败中止，不能按空车把已有数量写掉。
    const cart = await mallApi.getCart();
    const current = cart.find((row) => row.skuId === sku.id)?.quantity ?? 0;
    const next = Math.min(current + quantity.value, Math.max(sku.availableStock, 0));
    if (next < 1) {
      ElMessage.warning('该规格当前库存不足');
      return;
    }
    await mallApi.saveCart(sku.id, next);
    ElMessage.success('已加入购物车');
  } catch {
    // 失败文案由请求层提示
  } finally {
    adding.value = false;
  }
}

async function buyNow() {
  if (!selectedSku.value) return;
  if (quantity.value < 1 || quantity.value > 999) {
    ElMessage.warning('购买数量需在 1-999 之间');
    return;
  }
  await router.push({
    name: 'mall-checkout',
    query: { skuId: selectedSku.value.id, quantity: quantity.value },
  });
}

async function toggleFavorite() {
  if (!detail.value || favoriting.value) return;
  favoriting.value = true;
  try {
    const result = await mallApi.toggleFavorite(detail.value.id);
    detail.value.favorited = result.active;
    ElMessage.success(result.active ? '已收藏' : '已取消收藏');
  } finally {
    favoriting.value = false;
  }
}

onMounted(() => {
  void load();
});
</script>

<template>
  <div class="mall-detail-page">
    <div class="inner">
      <nav class="breadcrumb">
        <a @click="router.push({ name: 'mall' })">商城</a>
        <span class="sep">/</span>
        <span class="current">{{ detail?.name ?? '商品详情' }}</span>
      </nav>

      <StateLoading v-if="loading" :rows="6" />
      <StateError v-else-if="failed" description="商品加载失败" @retry="load" />
      <StateEmpty v-else-if="!detail" description="商品不存在或已下架" />
      <template v-else>
        <section class="detail-card">
          <div class="cover-wrap">
            <img v-if="detail.cover" :src="detail.cover" :alt="detail.name" class="cover" />
            <span v-else class="cover cover-placeholder">无图</span>
          </div>

          <div class="info-main">
            <h1 class="product-name">
              <span v-if="detail.saleType === 1" class="sale-flag">预售</span>
              {{ detail.name }}
            </h1>
            <p v-if="detail.subtitle" class="subtitle">{{ detail.subtitle }}</p>

            <div class="price-block">
              <span class="price">{{ formatPrice(unitPrice) }}</span>
              <span v-if="selectedSku?.originalPrice" class="original-price">
                {{ formatPrice(selectedSku.originalPrice) }}
              </span>
              <span v-if="selectedSku && selectedSku.memberPrice < selectedSku.price" class="member-tip">
                会员价已生效
              </span>
            </div>

            <dl v-if="isPreorder && selectedSku?.depositAmount" class="preorder-info">
              <div>
                <dt>定金</dt>
                <dd>{{ formatPrice(selectedSku.depositAmount) }}</dd>
              </div>
              <div v-if="selectedSku.finalAmount">
                <dt>尾款</dt>
                <dd>{{ formatPrice(selectedSku.finalAmount) }}</dd>
              </div>
              <div v-if="selectedSku.finalPayStart">
                <dt>尾款支付</dt>
                <dd>{{ selectedSku.finalPayStart.slice(0, 16).replace('T', ' ') }} 起</dd>
              </div>
            </dl>

            <div v-if="detail.skus.length" class="sku-block">
              <span class="sku-label">规格</span>
              <div class="sku-list">
                <button
                  v-for="sku in detail.skus"
                  :key="sku.id"
                  type="button"
                  class="sku-item"
                  :class="{ active: sku.id === selectedSkuId, disabled: sku.availableStock <= 0 }"
                  :disabled="sku.availableStock <= 0"
                  @click="selectedSkuId = sku.id"
                >
                  <span class="sku-name">{{ sku.skuName }}</span>
                  <span class="sku-price">{{ formatPrice(sku.price) }}</span>
                  <span v-if="sku.availableStock <= 0" class="sku-stock">缺货</span>
                  <span v-else class="sku-stock">余 {{ sku.availableStock }}</span>
                </button>
              </div>
            </div>

            <div class="quantity-row">
              <span class="sku-label">数量</span>
              <el-input-number v-model="quantity" :min="1" :max="999" size="small" />
              <span class="total">合计 {{ formatPrice(totalAmount) }}</span>
            </div>

            <div class="action-row">
              <el-button
                type="primary"
                :icon="ShoppingCart"
                :loading="adding"
                :disabled="!selectedSku"
                @click="addToCart"
              >
                加入购物车
              </el-button>
              <el-button type="danger" plain :disabled="!selectedSku" @click="buyNow">立即购买</el-button>
              <el-button :icon="Star" :type="detail.favorited ? 'warning' : 'default'" :loading="favoriting" @click="toggleFavorite">
                {{ detail.favorited ? '已收藏' : '收藏' }}
              </el-button>
              <span class="sold-tip">{{ detail.soldCount }} 件已售</span>
            </div>
          </div>
        </section>

        <section v-if="detail.detailContent" class="content-card">
          <h2 class="content-title">商品详情</h2>
          <p class="detail-content">{{ detail.detailContent }}</p>
        </section>
      </template>
    </div>
  </div>
</template>

<style scoped>
.mall-detail-page {
  height: 100%;
  overflow: auto;
  background: var(--bg-app);
}

.inner {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 960px;
  margin: 0 auto;
  padding: 20px 24px 32px;
}

.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-secondary);
}

.breadcrumb a {
  cursor: pointer;
}

.breadcrumb a:hover {
  color: var(--el-color-primary);
}

.breadcrumb .sep {
  opacity: 0.5;
}

.breadcrumb .current {
  max-width: 420px;
  color: var(--text-primary);
  font-weight: 500;
}

.detail-card {
  display: flex;
  gap: 24px;
  padding: 20px;
  border: 1px solid var(--border-line);
  border-radius: 10px;
  background: var(--bg-panel);
}

.cover-wrap {
  width: 300px;
  flex: none;
  aspect-ratio: 1;
  border-radius: 10px;
  overflow: hidden;
  background: var(--bg-panel-subtle);
}

.cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.cover-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-placeholder);
}

.info-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.product-name {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1.4;
}

.sale-flag {
  display: inline-block;
  padding: 1px 8px;
  margin-right: 6px;
  border-radius: 4px;
  background: var(--el-color-warning);
  color: #fff;
  font-size: 12px;
  font-weight: 500;
  vertical-align: 2px;
}

.subtitle {
  margin: 0;
  font-size: 13px;
  color: var(--text-secondary);
}

.price-block {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 8px;
  background: var(--bg-panel-subtle);
}

.price {
  font-size: 24px;
  font-weight: 700;
  color: var(--el-color-danger);
}

.original-price {
  font-size: 13px;
  color: var(--text-placeholder);
  text-decoration: line-through;
}

.member-tip {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(250, 173, 20, 0.14);
  color: var(--el-color-warning);
}

.preorder-info {
  display: flex;
  gap: 20px;
  margin: 0;
  padding: 10px 14px;
  border: 1px dashed var(--el-color-warning);
  border-radius: 8px;
}

.preorder-info div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.preorder-info dt {
  font-size: 11px;
  color: var(--text-secondary);
}

.preorder-info dd {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.sku-block {
  display: flex;
  gap: 12px;
}

.sku-label {
  flex: none;
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 34px;
}

.sku-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.sku-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 90px;
  padding: 7px 12px;
  border: 1px solid var(--border-line);
  border-radius: 8px;
  background: var(--bg-panel);
  cursor: pointer;
  transition: all 0.15s;
}

.sku-item:hover:not(:disabled) {
  border-color: var(--el-color-primary);
}

.sku-item.active {
  border-color: var(--el-color-primary);
  background: var(--el-color-primary-light-9, rgba(251, 114, 153, 0.08));
}

.sku-item.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.sku-name {
  font-size: 12px;
  color: var(--text-primary);
}

.sku-price {
  font-size: 13px;
  font-weight: 600;
  color: var(--el-color-danger);
}

.sku-stock {
  font-size: 10px;
  color: var(--text-placeholder);
}

.quantity-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.quantity-row .sku-label {
  line-height: 24px;
}

.total {
  font-size: 14px;
  font-weight: 600;
  color: var(--el-color-danger);
}

.action-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-top: 4px;
}

.sold-tip {
  margin-left: auto;
  font-size: 12px;
  color: var(--text-placeholder);
}

.content-card {
  padding: 20px;
  border: 1px solid var(--border-line);
  border-radius: 10px;
  background: var(--bg-panel);
}

.content-title {
  margin: 0 0 12px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.detail-content {
  margin: 0;
  font-size: 13px;
  line-height: 1.8;
  color: var(--text-regular);
  white-space: pre-wrap;
}
</style>
