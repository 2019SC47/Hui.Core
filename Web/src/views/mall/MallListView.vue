<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import {
  Goods,
  Search,
  ShoppingCart,
  Star,
  StarFilled,
  Tickets,
} from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import {
  getCart,
  getCategories,
  getIps,
  getProducts,
  toggleFavorite,
} from '@/api/modules/mall';
import { useAuthStore } from '@/stores/auth';
import type {
  MallCategoryDto,
  MallIpDto,
  MallProductDto,
} from '@/types/mall';

const router = useRouter();
const auth = useAuthStore();

const products = ref<MallProductDto[]>([]);
const categories = ref<MallCategoryDto[]>([]);
const ips = ref<MallIpDto[]>([]);
const cartCount = ref(0);

const total = ref(0);
const pageIndex = ref(1);
const pageSize = ref(16);
const keyword = ref('');
const activeCategoryId = ref<string>('');
const activeIpId = ref<string>('');
const onlyRecommend = ref(false);

const loading = ref(false);
const error = ref<string | null>(null);
const favLoadingId = ref<string | null>(null);
const failedCovers = ref<Set<string>>(new Set());

async function loadInitData() {
  try {
    const [catsRes, ipsRes] = await Promise.all([
      getCategories(),
      getIps(),
    ]);
    categories.value = catsRes || [];
    ips.value = ipsRes || [];
  } catch {
    // Non-fatal, filters just stay empty
  }

  if (auth.isLogin) {
    try {
      const cart = await getCart();
      cartCount.value = cart?.reduce((sum, item) => sum + item.quantity, 0) || 0;
    } catch {
      cartCount.value = 0;
    }
  }
}

async function loadProducts() {
  loading.value = true;
  error.value = null;
  try {
    const res = await getProducts({
      pageIndex: pageIndex.value,
      pageSize: pageSize.value,
      categoryId: activeCategoryId.value || undefined,
      ipId: activeIpId.value || undefined,
      keyword: keyword.value.trim() || undefined,
      recommend: onlyRecommend.value ? true : undefined,
    });
    products.value = res.items || [];
    total.value = res.totalCount || 0;
  } catch (err: unknown) {
    error.value = (err as Error)?.message || '加载商品列表失败';
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  pageIndex.value = 1;
  void loadProducts();
}

function handleCategorySelect(catId: string) {
  activeCategoryId.value = catId;
  pageIndex.value = 1;
  void loadProducts();
}

function handleIpChange(val: string) {
  activeIpId.value = val;
  pageIndex.value = 1;
  void loadProducts();
}

function handleRecommendChange() {
  pageIndex.value = 1;
  void loadProducts();
}

function handlePageChange(page: number) {
  pageIndex.value = page;
  void loadProducts();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function handleImageError(id: string) {
  failedCovers.value.add(id);
}

function goProduct(id: string) {
  router.push(`/mall/product/${id}`);
}

function goCart() {
  if (!auth.isLogin) {
    ElMessage.info('请先登录后查看购物车');
    return;
  }
  router.push('/mall/cart');
}

async function handleToggleFavorite(product: MallProductDto, e: Event) {
  e.stopPropagation();
  if (!auth.isLogin) {
    ElMessage.info('请先登录后再收藏商品');
    return;
  }
  if (favLoadingId.value) return;

  favLoadingId.value = product.id;
  const previousState = product.favorited;
  product.favorited = !previousState;

  try {
    const res = await toggleFavorite(product.id);
    product.favorited = res.favorited;
    ElMessage.success(res.favorited ? '已加入商品收藏' : '已移出商品收藏');
  } catch {
    product.favorited = previousState;
    ElMessage.error('收藏操作失败');
  } finally {
    favLoadingId.value = null;
  }
}

function formatPrice(price: number): string {
  return Number(price || 0).toFixed(2);
}

onMounted(() => {
  void loadInitData();
  void loadProducts();
});
</script>

<template>
  <PageContainer>
    <div class="mall-channel">
      <!-- 商城顶部栏 -->
      <header class="channel-header">
        <div class="header-left">
          <div class="title-row">
            <el-icon class="title-icon"><Goods /></el-icon>
            <h1 class="channel-title">会员周边商城</h1>
          </div>
          <p class="channel-desc">官方正品周边、限量潮玩手办与会员专享特惠</p>
        </div>

        <div class="header-actions">
          <el-input
            v-model="keyword"
            placeholder="搜索商品名称、周边分类..."
            clearable
            :prefix-icon="Search"
            class="search-input"
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          >
            <template #append>
              <el-button @click="handleSearch">搜索</el-button>
            </template>
          </el-input>

          <button type="button" class="cart-btn" @click="goCart">
            <el-badge :value="cartCount" :hidden="cartCount === 0" class="cart-badge">
              <el-icon :size="18"><ShoppingCart /></el-icon>
            </el-badge>
            <span>购物车</span>
          </button>

          <button v-if="auth.isLogin" type="button" class="orders-btn" @click="router.push('/mall/orders')">
            <el-icon :size="16"><Tickets /></el-icon>
            <span>我的订单</span>
          </button>
        </div>
      </header>

      <!-- 分类与 IP 筛选栏 -->
      <div class="filter-card">
        <!-- 分类 Chips -->
        <div class="filter-row">
          <span class="filter-label">分类：</span>
          <div class="chip-list">
            <button
              type="button"
              class="filter-chip"
              :class="{ active: activeCategoryId === '' }"
              @click="handleCategorySelect('')"
            >
              全部
            </button>
            <button
              v-for="cat in categories"
              :key="cat.id"
              type="button"
              class="filter-chip"
              :class="{ active: activeCategoryId === cat.id }"
              @click="handleCategorySelect(cat.id)"
            >
              {{ cat.name }}
            </button>
          </div>
        </div>

        <!-- IP 与选项筛选 -->
        <div class="filter-row secondary-row">
          <div v-if="ips.length" class="ip-filter">
            <span class="filter-label">作品 IP：</span>
            <el-select
              v-model="activeIpId"
              placeholder="全部 IP"
              clearable
              size="small"
              class="ip-select"
              @change="handleIpChange"
            >
              <el-option label="全部 IP" value="" />
              <el-option
                v-for="ip in ips"
                :key="ip.id"
                :label="ip.name"
                :value="ip.id"
              />
            </el-select>
          </div>

          <div class="extra-toggles">
            <el-checkbox
              v-model="onlyRecommend"
              label="精选推荐"
              @change="handleRecommendChange"
            />
          </div>
        </div>
      </div>

      <!-- 商品展示区 -->
      <StateLoading v-if="loading && !products.length" :rows="6" />

      <StateError
        v-else-if="error"
        :description="error"
        @retry="loadProducts"
      />

      <StateEmpty
        v-else-if="!products.length"
        :description="keyword ? '未找到匹配的商品' : '商城暂无商品上架'"
      />

      <div v-else class="products-grid">
        <article
          v-for="item in products"
          :key="item.id"
          class="product-card"
          tabindex="0"
          role="button"
          :aria-label="`查看商品：${item.name}`"
          @click="goProduct(item.id)"
          @keydown.enter.prevent="goProduct(item.id)"
          @keydown.space.prevent="goProduct(item.id)"
        >
          <!-- 商品封面图 -->
          <div class="product-cover-wrap">
            <img
              v-if="item.cover && !failedCovers.has(item.id)"
              :src="item.cover"
              :alt="item.name"
              class="product-cover"
              loading="lazy"
              @error="handleImageError(item.id)"
            />
            <div v-else class="product-cover-fallback">
              <el-icon :size="40" class="fallback-icon"><Goods /></el-icon>
              <span>{{ item.name }}</span>
            </div>

            <!-- 状态标签 -->
            <div class="badge-group">
              <span v-if="item.saleType === 1" class="status-badge preorder">预售</span>
              <span v-if="item.isNew" class="status-badge new">新品</span>
              <span v-if="item.isRecommend" class="status-badge recommend">推荐</span>
            </div>

            <!-- 收藏按钮 -->
            <button
              type="button"
              class="fav-btn"
              :class="{ active: item.favorited }"
              :disabled="favLoadingId === item.id"
              :aria-label="item.favorited ? '取消收藏' : '收藏商品'"
              @click="handleToggleFavorite(item, $event)"
            >
              <el-icon :size="16">
                <StarFilled v-if="item.favorited" />
                <Star v-else />
              </el-icon>
            </button>
          </div>

          <!-- 商品信息 -->
          <div class="product-info">
            <div v-if="item.ipName || item.categoryName" class="tag-row">
              <span v-if="item.ipName" class="ip-tag">{{ item.ipName }}</span>
              <span class="cat-tag">{{ item.categoryName }}</span>
            </div>

            <h2 class="product-name" :title="item.name">{{ item.name }}</h2>
            <div v-if="item.subtitle" class="product-sub" :title="item.subtitle">
              {{ item.subtitle }}
            </div>

            <!-- 价格栏 -->
            <div class="price-row">
              <div class="price-main">
                <span class="currency">¥</span>
                <span class="member-price">{{ formatPrice(item.minMemberPrice || item.minPrice) }}</span>
                <span v-if="item.minMemberPrice && item.minMemberPrice < item.minPrice" class="vip-tag">
                  会员价
                </span>
              </div>
              <span
                v-if="item.minMemberPrice && item.minMemberPrice < item.minPrice"
                class="origin-price"
              >
                ¥{{ formatPrice(item.minPrice) }}
              </span>
            </div>

            <div class="product-footer">
              <span class="sold-count">已售 {{ item.soldCount }}</span>
              <span v-if="item.saleType === 1 && item.minDepositAmount" class="deposit-hint">
                定金 ¥{{ formatPrice(item.minDepositAmount) }}
              </span>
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
    </div>
  </PageContainer>
</template>

<style scoped>
.mall-channel {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.channel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 24px;
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 12px;
}

.header-left {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.title-icon {
  font-size: 26px;
  color: #fa8c16;
}

.channel-title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary, #1f2329);
}

.channel-desc {
  margin: 0;
  font-size: 13px;
  color: var(--text-secondary, #86909c);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 16px;
}

.search-input {
  width: 280px;
}

.cart-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 18px;
  border-radius: 8px;
  border: 1px solid var(--primary-color, #2f54eb);
  background: rgba(47, 84, 235, 0.08);
  color: var(--primary-color, #2f54eb);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
}

.cart-btn:hover {
  background: var(--primary-color, #2f54eb);
  color: #ffffff;
}

.orders-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 8px;
  border: 1px solid var(--border-line, #dcdfe6);
  background: transparent;
  color: var(--text-regular, #4e5969);
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.orders-btn:hover {
  border-color: var(--primary-color, #2f54eb);
  color: var(--primary-color, #2f54eb);
}

.filter-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 20px;
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 10px;
}

.filter-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.secondary-row {
  justify-content: space-between;
  border-top: 1px dashed var(--border-line, #f0f2f5);
  padding-top: 12px;
}

.filter-label {
  font-size: 13px;
  color: var(--text-secondary, #86909c);
  flex-shrink: 0;
}

.chip-list {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.filter-chip {
  padding: 4px 14px;
  border-radius: 16px;
  border: 1px solid var(--border-line, #e5e6eb);
  background: var(--bg-card, #ffffff);
  color: var(--text-regular, #4e5969);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.filter-chip:hover {
  color: var(--primary-color, #2f54eb);
  border-color: var(--primary-color, #2f54eb);
}

.filter-chip.active {
  background: var(--primary-color, #2f54eb);
  border-color: var(--primary-color, #2f54eb);
  color: #ffffff;
}

.ip-filter {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ip-select {
  width: 180px;
}

.extra-toggles {
  display: flex;
  align-items: center;
}

.products-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 20px;
}

.product-card {
  display: flex;
  flex-direction: column;
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 10px;
  overflow: hidden;
  cursor: pointer;
  outline: none;
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
}

.product-card:hover,
.product-card:focus-visible {
  transform: translateY(-3px);
  border-color: var(--primary-color, #2f54eb);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.08);
}

.product-cover-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1;
  background: var(--bg-secondary, #f2f3f5);
  overflow: hidden;
}

.product-cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.3s ease;
}

.product-card:hover .product-cover {
  transform: scale(1.05);
}

.product-cover-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 16px;
  color: var(--text-secondary, #909399);
  text-align: center;
  font-size: 13px;
}

.fallback-icon {
  color: #c0c4cc;
}

.badge-group {
  position: absolute;
  top: 8px;
  left: 8px;
  display: flex;
  gap: 4px;
}

.status-badge {
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
  color: #fff;
}

.status-badge.preorder {
  background: #fa8c16;
}

.status-badge.new {
  background: #52c41a;
}

.status-badge.recommend {
  background: #2f54eb;
}

.fav-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: none;
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #86909c;
  cursor: pointer;
  transition: all 0.2s ease;
}

.fav-btn:hover {
  background: #ffffff;
  color: #ff4d4f;
}

.fav-btn.active {
  color: #ff4d4f;
}

.product-info {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: 14px;
  gap: 6px;
}

.tag-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.ip-tag {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(47, 84, 235, 0.08);
  color: var(--primary-color, #2f54eb);
}

.cat-tag {
  font-size: 11px;
  color: var(--text-secondary, #86909c);
}

.product-name {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.product-sub {
  font-size: 12px;
  color: var(--text-secondary, #86909c);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.price-row {
  margin-top: 4px;
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.price-main {
  display: flex;
  align-items: baseline;
  color: #f5222d;
}

.currency {
  font-size: 12px;
  font-weight: 600;
}

.member-price {
  font-size: 18px;
  font-weight: 700;
}

.vip-tag {
  margin-left: 4px;
  font-size: 10px;
  padding: 1px 4px;
  border-radius: 3px;
  background: #fff1f0;
  color: #f5222d;
  font-weight: 600;
}

.origin-price {
  font-size: 12px;
  color: var(--text-secondary, #bfbfbf);
  text-decoration: line-through;
}

.product-footer {
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px solid var(--border-line, #f0f2f5);
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
  color: var(--text-secondary, #86909c);
}

.deposit-hint {
  color: #fa8c16;
  font-weight: 500;
}

.pagination-bar {
  display: flex;
  justify-content: center;
  padding: 16px 0;
}

@media (max-width: 768px) {
  .channel-header {
    flex-direction: column;
    align-items: flex-start;
  }
  .header-actions {
    width: 100%;
    justify-content: space-between;
  }
  .search-input {
    flex: 1;
  }
}
</style>
