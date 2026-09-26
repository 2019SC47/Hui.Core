<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import * as mallApi from '@/api/modules/mall';
import MallProductCard from '@/components/MallProductCard.vue';
import StateBlock from '@/components/StateBlock.vue';
import type { MallCategoryDto, MallIpDto, MallProductDto } from '@/types/shop';

const router = useRouter();

const loading = ref(false);
const error = ref(false);
const categories = ref<MallCategoryDto[]>([]);
const ips = ref<MallIpDto[]>([]);
const recommended = ref<MallProductDto[]>([]);
const pool = ref<MallProductDto[]>([]);

const news = computed(() => pool.value.filter((item) => item.isNew).slice(0, 6));
const presales = computed(() => pool.value.filter((item) => item.saleType === 1).slice(0, 6));

async function load() {
  loading.value = true;
  error.value = false;
  try {
    const [cats, ipList, rec, list] = await Promise.all([
      mallApi.getCategories().catch(() => [] as MallCategoryDto[]),
      mallApi.getIps().catch(() => [] as MallIpDto[]),
      mallApi.getProducts({ pageIndex: 1, pageSize: 6, recommend: true }),
      mallApi.getProducts({ pageIndex: 1, pageSize: 12 }),
    ]);
    categories.value = cats.filter((item) => !item.parentId).concat(cats.filter((item) => item.parentId));
    ips.value = ipList;
    recommended.value = rec.items;
    pool.value = list.items;
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

const isEmpty = computed(
  () => !recommended.value.length && !news.value.length && !presales.value.length,
);

function toProducts(query: Record<string, string | undefined>) {
  void router.push({ name: 'mall-products', query });
}
</script>

<template>
  <div class="mh-page">
    <van-nav-bar title="会员商城" left-arrow fixed placeholder @click-left="router.back()">
      <template #right>
        <span class="nav-action" @click="router.push({ name: 'mall-cart' })">
          <van-icon name="cart-o" size="20" />
        </span>
      </template>
    </van-nav-bar>

    <div class="mh-search">
      <van-search
        readonly
        shape="round"
        placeholder="搜索商品名称、简介或 IP"
        background="transparent"
        @click="toProducts({})"
      />
    </div>

    <StateBlock :loading="loading" :error="error" :empty="!loading && !error && isEmpty" empty-text="商城还没有上架商品" @retry="load">
      <div class="mh-body">
        <!-- 分类横滑 -->
        <section v-if="categories.length" class="mh-cats">
          <button
            v-for="cat in categories"
            :key="cat.id"
            type="button"
            class="chip mh-cat"
            @click="toProducts({ categoryId: cat.id })"
          >
            {{ cat.name }}
          </button>
        </section>

        <!-- IP / 系列专区横向卡组 -->
        <section v-if="ips.length" class="mh-block">
          <h2 class="section-head mh-head">
            IP 专区
            <small class="mh-more" @click="toProducts({})">全部 ›</small>
          </h2>
          <div class="mh-ips">
            <button
              v-for="ip in ips"
              :key="ip.id"
              type="button"
              class="mh-ip"
              @click="toProducts({ ipId: ip.id })"
            >
              <span class="mh-ip-cover">
                <van-image v-if="ip.cover" :src="ip.cover" fit="cover" width="100%" height="100%" />
                <span v-else class="mh-ip-cover-empty"><i class="iconfont icon-IPshudi" /></span>
              </span>
              <span class="mh-ip-name">{{ ip.name }}</span>
            </button>
          </div>
        </section>

        <!-- 推荐 -->
        <section v-if="recommended.length" class="mh-block">
          <h2 class="section-head mh-head">
            为你推荐
            <small class="mh-more" @click="toProducts({})">更多 ›</small>
          </h2>
          <div class="mh-grid">
            <MallProductCard v-for="item in recommended" :key="item.id" :product="item" />
          </div>
        </section>

        <!-- 新品 -->
        <section v-if="news.length" class="mh-block">
          <h2 class="section-head mh-head">新品首发</h2>
          <div class="mh-grid">
            <MallProductCard v-for="item in news" :key="item.id" :product="item" />
          </div>
        </section>

        <!-- 预售 -->
        <section v-if="presales.length" class="mh-block">
          <h2 class="section-head mh-head">预售定金</h2>
          <div class="mh-grid">
            <MallProductCard v-for="item in presales" :key="item.id" :product="item" />
          </div>
        </section>
      </div>
    </StateBlock>
  </div>
</template>

<style scoped>
.mh-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

.mh-search {
  padding: var(--h5-gap-sm) var(--h5-gap-lg) 0;
}

.mh-search :deep(.van-search) {
  padding-left: 0;
  padding-right: 0;
}

.mh-body {
  padding: 0 var(--h5-gap-lg);
}

.mh-cats {
  display: flex;
  gap: var(--h5-gap-sm);
  overflow-x: auto;
  padding: var(--h5-gap-md) 0 var(--h5-gap-xs);
}

.mh-cat {
  flex: none;
  padding: 5px 14px;
  border: 0;
  background: var(--h5-card);
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 18px;
}

.mh-cat:active {
  color: var(--h5-primary);
}

.mh-block {
  margin-top: var(--h5-gap-lg);
}

.mh-head {
  margin-bottom: var(--h5-gap-md);
}

.mh-more {
  color: var(--h5-text-tertiary);
  font-size: 12px;
  font-weight: 400;
}

.mh-ips {
  display: flex;
  gap: var(--h5-gap-md);
  overflow-x: auto;
  padding-bottom: var(--h5-gap-xs);
}

.mh-ip {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: var(--h5-gap-xs);
  width: 96px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: center;
}

.mh-ip-cover {
  overflow: hidden;
  width: 96px;
  aspect-ratio: 3 / 4;
  border-radius: var(--h5-radius-card);
  background: var(--h5-fill);
}

.mh-ip-cover :deep(.van-image) {
  display: block;
  width: 100%;
  height: 100%;
}

.mh-ip-cover-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  color: var(--h5-text-tertiary);
  font-size: 26px;
}

.mh-ip-name {
  overflow: hidden;
  font-size: 13px;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mh-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--h5-gap-md);
}
</style>
