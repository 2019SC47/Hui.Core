<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ShoppingCart } from '@element-plus/icons-vue';

import * as mallApi from '@/api/modules/mall';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import type { MallCategoryDto, MallProductDto } from '@/types/mall';

/** 商城列表：分类侧栏 + 商品网格，数据走 Core /v1/mall */

const PAGE_SIZE = 24;

const router = useRouter();

const categories = ref<MallCategoryDto[]>([]);
const products = ref<MallProductDto[]>([]);
const total = ref(0);
const pageIndex = ref(1);
const activeCategory = ref('');
const keywordInput = ref('');
const keyword = ref('');
const recommendOnly = ref(false);
const loading = ref(false);
const loadingMore = ref(false);
const failed = ref(false);

const hasMore = computed(() => products.value.length < total.value);

async function loadCategories() {
  try {
    categories.value = await mallApi.getCategories();
  } catch {
    categories.value = [];
  }
}

async function load(reset = false) {
  if (reset) {
    pageIndex.value = 1;
    loading.value = true;
  } else {
    loadingMore.value = true;
  }
  failed.value = false;
  try {
    const page = await mallApi.getProducts({
      pageIndex: pageIndex.value,
      pageSize: PAGE_SIZE,
      categoryId: activeCategory.value || undefined,
      keyword: keyword.value || undefined,
      recommend: recommendOnly.value || undefined,
    });
    products.value = pageIndex.value === 1 ? [...page.items] : [...products.value, ...page.items];
    total.value = page.totalCount;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
    loadingMore.value = false;
  }
}

function selectCategory(id: string) {
  activeCategory.value = activeCategory.value === id ? '' : id;
  void load(true);
}

function search() {
  keyword.value = keywordInput.value.trim();
  void load(true);
}

function formatPrice(value: number): string {
  return `¥${value.toFixed(2)}`;
}

onMounted(async () => {
  await loadCategories();
  await load(true);
});
</script>

<template>
  <div class="mall-page">
    <div class="inner">
      <header class="head">
        <div class="head-titles">
          <h2 class="page-title">商城</h2>
          <p class="page-subtitle">周边商品与预售新品</p>
        </div>
        <div class="head-actions">
          <el-input
            v-model="keywordInput"
            class="search"
            size="small"
            clearable
            placeholder="搜索商品..."
            @keyup.enter="search"
            @clear="search"
          />
          <el-button size="small" @click="router.push({ name: 'mall-cart' })">
            <el-icon><ShoppingCart /></el-icon>
            <span>购物车</span>
          </el-button>
          <el-button size="small" @click="router.push({ name: 'mall-orders' })">我的订单</el-button>
          <el-button size="small" @click="router.push({ name: 'mall-address' })">地址管理</el-button>
        </div>
      </header>

      <div class="mall-layout">
        <aside class="category-panel">
          <button
            type="button"
            class="category-item"
            :class="{ active: activeCategory === '' && !recommendOnly }"
            @click="selectCategory('')"
          >
            全部商品
          </button>
          <button
            type="button"
            class="category-item"
            :class="{ active: recommendOnly }"
            @click="recommendOnly = !recommendOnly; void load(true)"
          >
            推荐好物
          </button>
          <button
            v-for="category in categories"
            :key="category.id"
            type="button"
            class="category-item"
            :class="{ active: activeCategory === category.id }"
            @click="selectCategory(category.id)"
          >
            {{ category.name }}
          </button>
        </aside>

        <div class="content-panel">
          <StateLoading v-if="loading" :rows="6" />
          <StateError v-else-if="failed" description="商品加载失败" @retry="load(true)" />
          <StateEmpty v-else-if="!products.length" description="暂无商品" />
          <template v-else>
            <div class="product-grid">
              <article
                v-for="product in products"
                :key="product.id"
                class="product-card"
                @click="router.push({ name: 'mall-detail', params: { id: product.id } })"
              >
                <div class="cover-wrap">
                  <img v-if="product.cover" :src="product.cover" :alt="product.name" class="cover" loading="lazy" />
                  <span v-else class="cover cover-placeholder">无图</span>
                  <span v-if="product.saleType === 1" class="flag preorder">预售</span>
                  <span v-else-if="product.isNew" class="flag new">新品</span>
                  <span v-else-if="product.isRecommend" class="flag recommend">推荐</span>
                </div>
                <div class="product-main">
                  <h3 class="product-name ellipsis-1">{{ product.name }}</h3>
                  <p v-if="product.subtitle" class="product-subtitle ellipsis-1">{{ product.subtitle }}</p>
                  <div class="price-row">
                    <span class="price">{{ formatPrice(product.minPrice) }}</span>
                    <span v-if="product.minMemberPrice < product.minPrice" class="member-price">
                      会员 {{ formatPrice(product.minMemberPrice) }}
                    </span>
                    <span class="sold">{{ product.soldCount }} 件已售</span>
                  </div>
                  <div class="meta-row">
                    <span class="category-tag">{{ product.ipName ?? product.categoryName }}</span>
                  </div>
                </div>
              </article>
            </div>
            <div v-if="hasMore" class="load-more">
              <el-button :loading="loadingMore" @click="pageIndex += 1; load(false)">加载更多</el-button>
            </div>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mall-page {
  height: 100%;
  overflow: auto;
  background: var(--bg-app);
}

.inner {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 1100px;
  margin: 0 auto;
  padding: 20px 24px 32px;
}

.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.search {
  width: 220px;
}

.mall-layout {
  display: flex;
  gap: 14px;
  align-items: flex-start;
}

.category-panel {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 140px;
  flex: none;
  padding: 10px 8px;
  border: 1px solid var(--border-line);
  border-radius: 10px;
  background: var(--bg-panel);
  position: sticky;
  top: 0;
}

.category-item {
  padding: 8px 10px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--text-secondary);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition: all 0.15s;
}

.category-item:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.category-item.active {
  background: var(--el-color-primary);
  color: #fff;
}

.content-panel {
  flex: 1;
  min-width: 0;
}

.product-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 12px;
}

.product-card {
  border: 1px solid var(--border-line);
  border-radius: 10px;
  background: var(--bg-panel);
  overflow: hidden;
  cursor: pointer;
  transition: all 0.18s ease;
}

.product-card:hover {
  transform: translateY(-2px);
  border-color: var(--el-color-primary);
  box-shadow: var(--shadow-lg, 0 6px 18px rgba(0, 0, 0, 0.08));
}

.cover-wrap {
  position: relative;
  aspect-ratio: 1;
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
  font-size: 13px;
}

.flag {
  position: absolute;
  top: 8px;
  left: 8px;
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 11px;
  color: #fff;
}

.flag.preorder {
  background: var(--el-color-warning);
}

.flag.new {
  background: var(--el-color-success);
}

.flag.recommend {
  background: var(--el-color-danger);
}

.product-main {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px 12px;
}

.product-name {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.product-subtitle {
  margin: 0;
  font-size: 11px;
  color: var(--text-secondary);
}

.price-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.price {
  font-size: 16px;
  font-weight: 700;
  color: var(--el-color-danger);
}

.member-price {
  font-size: 11px;
  color: var(--el-color-warning);
}

.sold {
  margin-left: auto;
  font-size: 11px;
  color: var(--text-placeholder);
}

.meta-row {
  display: flex;
  align-items: center;
}

.category-tag {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--bg-hover);
  color: var(--text-secondary);
}
</style>
