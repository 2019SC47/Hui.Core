<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import {
  ArrowLeft,
  CircleCheck,
  Goods,
  Lock,
  ShoppingCart,
  Star,
  StarFilled,
  Van,
} from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import {
  getCart,
  getProduct,
  saveCart,
  toggleFavorite,
} from '@/api/modules/mall';
import { useAuthStore } from '@/stores/auth';
import type { MallProductDetailDto, MallSkuDto } from '@/types/mall';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const productId = computed(() => route.params.id as string);
const product = ref<MallProductDetailDto | null>(null);
const selectedSku = ref<MallSkuDto | null>(null);
const quantity = ref(1);

const loading = ref(false);
const error = ref<string | null>(null);
const addingCart = ref(false);
const favLoading = ref(false);
const coverFailed = ref(false);

const displayPrice = computed(() => {
  if (selectedSku.value) return selectedSku.value.price;
  return product.value?.minPrice || 0;
});

const displayMemberPrice = computed(() => {
  if (selectedSku.value) return selectedSku.value.memberPrice;
  return product.value?.minMemberPrice || product.value?.minPrice || 0;
});

const maxStock = computed(() => {
  if (selectedSku.value) return selectedSku.value.availableStock;
  return 999;
});

async function loadDetail() {
  if (!productId.value) return;
  loading.value = true;
  error.value = null;
  try {
    const res = await getProduct(productId.value);
    product.value = res;
    if (res.skus?.length) {
      selectedSku.value = res.skus[0];
    }
  } catch (err: unknown) {
    error.value = (err as Error)?.message || '获取商品详情失败';
  } finally {
    loading.value = false;
  }
}

function selectSku(sku: MallSkuDto) {
  selectedSku.value = sku;
  if (quantity.value > sku.availableStock) {
    quantity.value = Math.max(1, sku.availableStock);
  }
}

async function handleAddToCart() {
  if (!auth.isLogin) {
    ElMessage.info('请先登录后再加入购物车');
    return;
  }
  if (!selectedSku.value) {
    ElMessage.warning('请选择商品规格');
    return;
  }
  if (selectedSku.value.availableStock <= 0) {
    ElMessage.warning('该规格当前库存不足');
    return;
  }

  addingCart.value = true;
  try {
    const next = await mergedCartQuantity(
      selectedSku.value.id,
      quantity.value,
      selectedSku.value.availableStock,
    );
    if (next < 1) {
      ElMessage.warning('该规格当前库存不足');
      return;
    }
    await saveCart(selectedSku.value.id, next);
    ElMessage.success('已成功加入购物车');
  } catch {
    ElMessage.error('加入购物车失败');
  } finally {
    addingCart.value = false;
  }
}

/** POST /v1/mall/cart 按绝对数量覆盖。读车失败必须中止，不能按空车把已有数量写掉。 */
async function mergedCartQuantity(skuId: string, add: number, stock: number): Promise<number> {
  const cart = await getCart();
  const current = cart.find((row) => row.skuId === skuId)?.quantity ?? 0;
  return Math.min(current + add, Math.max(stock, 0));
}

async function handleBuyNow() {
  if (!auth.isLogin) {
    ElMessage.info('请先登录后购买');
    return;
  }
  if (!selectedSku.value) {
    ElMessage.warning('请选择商品规格');
    return;
  }
  if (selectedSku.value.availableStock <= 0) {
    ElMessage.warning('该规格当前库存不足');
    return;
  }

  // 立即购买同样走绝对数量覆盖，先累加再进入购物车；读车失败不跳转
  try {
    const next = await mergedCartQuantity(
      selectedSku.value.id,
      quantity.value,
      selectedSku.value.availableStock,
    );
    if (next < 1) {
      ElMessage.warning('该规格当前库存不足');
      return;
    }
    await saveCart(selectedSku.value.id, next);
    await router.push('/mall/cart');
  } catch {
    ElMessage.error('加入购物车失败');
  }
}

async function handleToggleFav() {
  if (!product.value) return;
  if (!auth.isLogin) {
    ElMessage.info('请先登录后再收藏商品');
    return;
  }
  if (favLoading.value) return;

  favLoading.value = true;
  const previousState = product.value.favorited;
  product.value.favorited = !previousState;

  try {
    const res = await toggleFavorite(product.value.id);
    product.value.favorited = res.favorited;
    ElMessage.success(res.favorited ? '已加入商品收藏' : '已取消商品收藏');
  } catch {
    product.value.favorited = previousState;
    ElMessage.error('收藏操作失败');
  } finally {
    favLoading.value = false;
  }
}

function goBack() {
  router.push('/mall');
}

function goCart() {
  if (!auth.isLogin) {
    ElMessage.info('请先登录后查看购物车');
    return;
  }
  router.push('/mall/cart');
}

function formatPrice(price: number): string {
  return Number(price || 0).toFixed(2);
}

onMounted(() => {
  void loadDetail();
});
</script>

<template>
  <PageContainer>
    <div class="product-detail-page">
      <!-- 顶部面包屑与快捷导航 -->
      <nav class="detail-nav" aria-label="页面导航">
        <button type="button" class="back-btn" @click="goBack">
          <el-icon><ArrowLeft /></el-icon>
          <span>返回周边商城</span>
        </button>
        <span class="nav-divider">/</span>
        <span class="nav-current">{{ product?.name || '商品详情' }}</span>

        <button type="button" class="nav-cart-btn" @click="goCart">
          <el-icon><ShoppingCart /></el-icon>
          <span>我的购物车</span>
        </button>
      </nav>

      <StateLoading v-if="loading" :rows="8" />

      <StateError
        v-else-if="error"
        :description="error"
        @retry="loadDetail"
      />

      <StateEmpty
        v-else-if="!product"
        description="未找到该商品信息"
      />

      <div v-else class="detail-body">
        <!-- 头部主展示卡片 -->
        <div class="product-main-card">
          <!-- 左侧大图展示 -->
          <div class="gallery-col">
            <div class="main-image-wrap">
              <img
                v-if="product.cover && !coverFailed"
                :src="product.cover"
                :alt="product.name"
                class="main-image"
                @error="coverFailed = true"
              />
              <div v-else class="main-image-fallback">
                <el-icon :size="64"><Goods /></el-icon>
                <span>{{ product.name }}</span>
              </div>

              <div v-if="product.saleType === 1" class="sale-badge">
                预售专区
              </div>
            </div>
          </div>

          <!-- 右侧购买属性面板 -->
          <div class="action-col">
            <div class="header-tags">
              <span v-if="product.ipName" class="ip-chip">{{ product.ipName }}</span>
              <span class="cat-chip">{{ product.categoryName }}</span>
            </div>

            <h1 class="product-title">{{ product.name }}</h1>
            <p v-if="product.subtitle" class="product-subtitle">{{ product.subtitle }}</p>

            <!-- 价格面板 -->
            <div class="price-banner">
              <div class="price-left">
                <div class="member-price-row">
                  <span class="price-label">会员专享价</span>
                  <span class="currency">¥</span>
                  <span class="price-val">{{ formatPrice(displayMemberPrice) }}</span>
                </div>
                <div v-if="displayMemberPrice < displayPrice" class="regular-price-row">
                  <span class="reg-label">官方售价</span>
                  <span class="reg-val">¥{{ formatPrice(displayPrice) }}</span>
                </div>
              </div>

              <div class="sales-stats">
                <span class="stat-text">累计已售 {{ product.soldCount }} 件</span>
              </div>
            </div>

            <!-- SKU 规格选择 -->
            <div v-if="product.skus?.length" class="sku-section">
              <span class="section-label">规格款式：</span>
              <div class="sku-chips">
                <button
                  v-for="sku in product.skus"
                  :key="sku.id"
                  type="button"
                  class="sku-chip"
                  :class="{
                    active: selectedSku?.id === sku.id,
                    disabled: sku.availableStock <= 0,
                  }"
                  :disabled="sku.availableStock <= 0"
                  @click="selectSku(sku)"
                >
                  <span class="sku-title">{{ sku.skuName }}</span>
                  <span class="sku-stock">(余 {{ sku.availableStock }})</span>
                </button>
              </div>
            </div>

            <!-- 购买数量 -->
            <div class="quantity-section">
              <span class="section-label">购买数量：</span>
              <div class="quantity-control">
                <el-input-number
                  v-model="quantity"
                  :min="1"
                  :max="maxStock || 1"
                  size="default"
                />
                <span class="stock-tip">
                  {{ selectedSku && selectedSku.availableStock > 0 ? `库存 ${selectedSku.availableStock} 件` : '已售罄' }}
                </span>
              </div>
            </div>

            <!-- 预售规则提示 -->
            <div v-if="product.saleType === 1" class="preorder-notice">
              <el-icon class="notice-icon"><Lock /></el-icon>
              <div class="notice-text">
                <span>预售商品：下单需支付定金 ¥{{ formatPrice(product.minDepositAmount || 0) }}，到货后按通知补齐尾款。</span>
              </div>
            </div>

            <!-- 购买按钮组 -->
            <div class="action-buttons">
              <button
                type="button"
                class="btn-cart"
                :disabled="addingCart || !selectedSku || selectedSku.availableStock <= 0"
                @click="handleAddToCart"
              >
                <el-icon><ShoppingCart /></el-icon>
                <span>加入购物车</span>
              </button>

              <button
                type="button"
                class="btn-buy"
                :disabled="!selectedSku || selectedSku.availableStock <= 0"
                @click="handleBuyNow"
              >
                <span>立即购买</span>
              </button>

              <button
                type="button"
                class="btn-fav"
                :class="{ active: product.favorited }"
                :disabled="favLoading"
                @click="handleToggleFav"
              >
                <el-icon :size="18">
                  <StarFilled v-if="product.favorited" />
                  <Star v-else />
                </el-icon>
                <span>{{ product.favorited ? '已收藏' : '收藏' }}</span>
              </button>
            </div>

            <!-- 服务保障 -->
            <div class="service-guarantees">
              <div class="guarantee-item">
                <el-icon><CircleCheck /></el-icon>
                <span>官方正品</span>
              </div>
              <div class="guarantee-item">
                <el-icon><Van /></el-icon>
                <span>专属极速发货</span>
              </div>
              <div class="guarantee-item">
                <el-icon><CircleCheck /></el-icon>
                <span>售后无忧保障</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 下方图文详情与购买说明 -->
        <div class="product-desc-card">
          <h2 class="card-title">商品图文详情</h2>
          <div v-if="product.detailContent" class="detail-html" v-html="product.detailContent" />
          <div v-else class="desc-empty">
            <el-icon :size="32" class="empty-icon"><Goods /></el-icon>
            <p>官方标准包装，包装内含商品主体、防伪标签及说明卡。</p>
          </div>
        </div>
      </div>
    </div>
  </PageContainer>
</template>

<style scoped>
.product-detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.detail-nav {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: var(--text-secondary, #86909c);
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
  max-width: 400px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.nav-cart-btn {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: transparent;
  border: 1px solid var(--border-line, #e5e6eb);
  padding: 4px 12px;
  border-radius: 6px;
  color: var(--text-regular, #4e5969);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.nav-cart-btn:hover {
  border-color: var(--primary-color, #2f54eb);
  color: var(--primary-color, #2f54eb);
}

.detail-body {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.product-main-card {
  display: grid;
  grid-template-columns: 440px 1fr;
  gap: 40px;
  padding: 32px;
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 12px;
}

.gallery-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.main-image-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1;
  background: var(--bg-secondary, #f7f8fa);
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid var(--border-line, #f0f2f5);
}

.main-image {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.main-image-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: var(--text-secondary, #909399);
  text-align: center;
  padding: 20px;
}

.sale-badge {
  position: absolute;
  top: 12px;
  left: 12px;
  padding: 4px 10px;
  border-radius: 4px;
  background: #fa8c16;
  color: #ffffff;
  font-size: 12px;
  font-weight: 600;
}

.action-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.header-tags {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ip-chip {
  padding: 2px 10px;
  border-radius: 4px;
  background: rgba(47, 84, 235, 0.08);
  color: var(--primary-color, #2f54eb);
  font-size: 12px;
  font-weight: 500;
}

.cat-chip {
  padding: 2px 10px;
  border-radius: 4px;
  background: var(--bg-secondary, #f2f3f5);
  color: var(--text-secondary, #86909c);
  font-size: 12px;
}

.product-title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary, #1f2329);
  line-height: 1.4;
}

.product-subtitle {
  margin: 0;
  font-size: 13px;
  color: var(--text-secondary, #86909c);
  line-height: 1.5;
}

.price-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  background: linear-gradient(135deg, #fff7e6 0%, #fff1f0 100%);
  border-radius: 8px;
  border: 1px solid #ffd591;
}

.price-left {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.member-price-row {
  display: flex;
  align-items: baseline;
  gap: 4px;
  color: #f5222d;
}

.price-label {
  font-size: 12px;
  font-weight: 600;
  margin-right: 4px;
}

.currency {
  font-size: 16px;
  font-weight: 700;
}

.price-val {
  font-size: 28px;
  font-weight: 800;
  line-height: 1;
}

.regular-price-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-secondary, #86909c);
}

.reg-val {
  text-decoration: line-through;
}

.sales-stats {
  font-size: 12px;
  color: #8c8c8c;
}

.sku-section,
.quantity-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.section-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-regular, #4e5969);
}

.sku-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.sku-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 6px;
  border: 1px solid var(--border-line, #dcdfe6);
  background: var(--bg-card, #ffffff);
  color: var(--text-primary, #1f2329);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.sku-chip:hover:not(.disabled) {
  border-color: var(--primary-color, #2f54eb);
  color: var(--primary-color, #2f54eb);
}

.sku-chip.active {
  border-color: var(--primary-color, #2f54eb);
  background: rgba(47, 84, 235, 0.06);
  color: var(--primary-color, #2f54eb);
  font-weight: 600;
}

.sku-chip.disabled {
  opacity: 0.45;
  cursor: not-allowed;
  background: var(--bg-secondary, #f5f7fa);
}

.sku-stock {
  font-size: 11px;
  color: var(--text-secondary, #86909c);
}

.quantity-control {
  display: flex;
  align-items: center;
  gap: 12px;
}

.stock-tip {
  font-size: 12px;
  color: var(--text-secondary, #86909c);
}

.preorder-notice {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 14px;
  background: #fffbe6;
  border: 1px solid #ffe58f;
  border-radius: 6px;
  font-size: 12px;
  color: #d48806;
}

.notice-icon {
  font-size: 15px;
  margin-top: 2px;
}

.action-buttons {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 8px;
}

.btn-cart {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex: 1;
  height: 44px;
  border-radius: 8px;
  border: 1px solid var(--primary-color, #2f54eb);
  background: rgba(47, 84, 235, 0.08);
  color: var(--primary-color, #2f54eb);
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-cart:hover:enabled {
  background: rgba(47, 84, 235, 0.16);
}

.btn-cart:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-buy {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 1;
  height: 44px;
  border-radius: 8px;
  border: none;
  background: linear-gradient(135deg, #f5222d 0%, #cf1322 100%);
  color: #ffffff;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-buy:hover:enabled {
  opacity: 0.92;
  box-shadow: 0 4px 12px rgba(245, 34, 45, 0.3);
}

.btn-buy:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-fav {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 56px;
  height: 44px;
  border-radius: 8px;
  border: 1px solid var(--border-line, #dcdfe6);
  background: transparent;
  color: var(--text-secondary, #86909c);
  font-size: 11px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-fav:hover {
  border-color: #ff4d4f;
  color: #ff4d4f;
}

.btn-fav.active {
  border-color: #ff4d4f;
  color: #ff4d4f;
}

.service-guarantees {
  display: flex;
  align-items: center;
  gap: 24px;
  padding-top: 14px;
  border-top: 1px solid var(--border-line, #f0f2f5);
  font-size: 12px;
  color: var(--text-secondary, #86909c);
}

.guarantee-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.guarantee-item .el-icon {
  color: #52c41a;
}

.product-desc-card {
  padding: 32px;
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 12px;
}

.card-title {
  margin: 0 0 20px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
  border-bottom: 1px solid var(--border-line, #f0f2f5);
  padding-bottom: 12px;
}

.detail-html {
  font-size: 14px;
  line-height: 1.8;
  color: var(--text-regular, #4e5969);
}

.desc-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 40px;
  color: var(--text-secondary, #86909c);
  font-size: 13px;
}

.empty-icon {
  color: #dcdfe6;
}

@media (max-width: 900px) {
  .product-main-card {
    grid-template-columns: 1fr;
  }
}
</style>
