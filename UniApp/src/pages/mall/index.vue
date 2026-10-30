<template>
  <view class="page">
    <view class="header">
      <view class="search" hover-class="hui-press" @tap="goSearch">
        <view class="hui-icon is-sm search__icon hui-icon--search" />
        <text class="search__text">搜索周边 / 手办 / 谷子</text>
      </view>
      <view class="header__cart" hover-class="hui-press" @tap="goCart">
        <view class="hui-icon header__cart-icon hui-icon--cart" />
        <text class="header__cart-text">购物车</text>
      </view>
    </view>

    <state-block :state="state" :error-text="errorText" empty-text="商城还没有上架商品" @retry="loadHome">
      <view class="cats">
        <view class="cats__item" hover-class="hui-press" @tap="goCategory('')">
          <view class="cats__bubble cats__bubble--all">
            <view class="hui-icon is-sm hui-icon--more" />
          </view>
          <text class="cats__name">全部</text>
        </view>
        <view
          v-for="cat in topCategories"
          :key="cat.id"
          class="cats__item"
          hover-class="hui-press"
          @tap="goCategory(cat.id)"
        >
          <view class="cats__bubble">
            <image v-if="cat.icon" class="cats__img" :src="toFileUrl(cat.icon)" mode="aspectFill" />
            <text v-else class="cats__glyph">{{ cat.name.slice(0, 1) }}</text>
          </view>
          <text class="cats__name hui-ellipsis">{{ cat.name }}</text>
        </view>
      </view>

      <template v-if="ips.length">
        <view class="section">
          <view class="section__head">
            <text class="section__title">IP / 系列专区</text>
            <text class="section__sub">按系列逛</text>
          </view>
          <scroll-view class="rail" scroll-x :show-scrollbar="false">
            <view class="rail__inner">
              <view
                v-for="ip in ips"
                :key="ip.id"
                class="ip-card"
                hover-class="hui-press"
                @tap="goIp(ip.id)"
              >
                <image v-if="ip.cover" class="ip-card__cover" :src="toFileUrl(ip.cover)" mode="aspectFill" />
                <view v-else class="ip-card__cover ip-card__cover--empty">
                  <text class="ip-card__mark">{{ ip.name.slice(0, 1) }}</text>
                </view>
                <text class="ip-card__name hui-ellipsis">{{ ip.name }}</text>
                <text v-if="ip.description" class="ip-card__desc hui-ellipsis">{{ ip.description }}</text>
              </view>
            </view>
          </scroll-view>
        </view>
      </template>

      <view v-if="recommended.length" class="section">
        <view class="section__head">
          <text class="section__title">编辑推荐</text>
          <text class="section__sub">官方精选周边</text>
        </view>
        <view class="grid">
          <mall-product-card v-for="product in recommended" :key="product.id" class="grid__item" :product="product" />
        </view>
      </view>

      <view v-if="newArrivals.length" class="section">
        <view class="section__head">
          <text class="section__title">新品首发</text>
        </view>
        <scroll-view class="rail" scroll-x :show-scrollbar="false">
          <view class="rail__inner">
            <mall-product-card
              v-for="product in newArrivals"
              :key="product.id"
              class="rail__item"
              :product="product"
            />
          </view>
        </scroll-view>
      </view>

      <view v-if="preorders.length" class="section">
        <view class="section__head">
          <text class="section__title">预售抢购</text>
          <text class="section__sub">定金锁定名额</text>
        </view>
        <scroll-view class="rail" scroll-x :show-scrollbar="false">
          <view class="rail__inner">
            <mall-product-card
              v-for="product in preorders"
              :key="product.id"
              class="rail__item"
              :product="product"
            />
          </view>
        </scroll-view>
      </view>

      <view class="bottom-entry" hover-class="hui-press" @tap="goCategory('')">
        逛逛全部商品
        <view class="hui-icon is-sm bottom-entry__arrow hui-icon--chevron-right" />
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app';
import { listCategories, listIps, listProducts, SALE_TYPE, type MallCategory, type MallIp, type MallProduct } from '@/api/mall';
import { toFileUrl } from '@/utils/format';
import { navigateTo } from '@/utils/navigate';
import { requireLogin } from '@/utils/auth-guard';
import type { ListState } from '@/composables/use-paged-list';

const categories = ref<MallCategory[]>([]);
const ips = ref<MallIp[]>([]);
const recommended = ref<MallProduct[]>([]);
/** 新品 / 预售区候选：商品端点没有对应筛选参数，先取最新一页再按标记归位。 */
const latest = ref<MallProduct[]>([]);
const state = ref<ListState>('loading');
const errorText = ref('加载失败');

const topCategories = computed(() => categories.value.filter((cat) => !cat.parentId).slice(0, 9));
const newArrivals = computed(() => latest.value.filter((product) => product.isNew).slice(0, 10));
const preorders = computed(() =>
  latest.value.filter((product) => product.saleType === SALE_TYPE.preorder).slice(0, 10)
);

/** 加载票号：onShow / 下拉 / 重试可能重叠，只让最后一次响应落地。 */
let loadTicket = 0;

async function loadHome(): Promise<void> {
  const ticket = ++loadTicket;
  state.value = 'loading';
  try {
    const [categoryList, ipList, recommendPage, latestPage] = await Promise.all([
      listCategories(),
      listIps(),
      listProducts({ pageIndex: 1, pageSize: 10, recommend: true }),
      listProducts({ pageIndex: 1, pageSize: 20 }),
    ]);

    if (ticket !== loadTicket) {
      return;
    }

    categories.value = categoryList;
    ips.value = ipList;
    recommended.value = recommendPage.items;
    latest.value = latestPage.items;
    state.value = recommendPage.items.length || latestPage.items.length ? 'ready' : 'empty';
  } catch (error) {
    // 迟到的失败不能把已成功加载的首页打成失败页。
    if (ticket !== loadTicket) {
      return;
    }

    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

function goSearch(): void {
  navigateTo('/pages/mall/search');
}

function goCart(): void {
  if (requireLogin()) {
    navigateTo('/pages/mall/cart');
  }
}

function goCategory(categoryId: string): void {
  navigateTo(categoryId ? `/pages/mall/category?categoryId=${categoryId}` : '/pages/mall/category');
}

function goIp(ipId: string): void {
  navigateTo(`/pages/mall/search?ipId=${ipId}`);
}

onShow(() => {
  void loadHome();
});

onPullDownRefresh(async () => {
  await loadHome();
  uni.stopPullDownRefresh();
});
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  padding-bottom: $hui-spacing-xl;
  background: $hui-bg-color-page;
}

.header {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  padding: $hui-spacing-sm $hui-gap-page-x;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;

  &__cart {
    display: flex;
    flex-shrink: 0;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: $hui-tap-height;
    min-height: $hui-tap-height;
    margin-left: $hui-spacing-sm;
    border-radius: $hui-radius-base;
  }

  &__cart-icon {
    width: 40rpx;
    height: 40rpx;
  }

  &__cart-text {
    margin-top: 2rpx;
    font-size: 20rpx;
    color: $hui-text-color-secondary;
  }
}

.search {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
  height: $hui-tap-height;
  padding: 0 $hui-spacing-base;
  background: $hui-bg-color-page;
  border-radius: $hui-radius-pill;

  &__icon {
    margin-right: $hui-spacing-sm;
  }

  &__text {
    font-size: $hui-font-size-sm;
    color: $hui-text-color-placeholder;
  }
}

.cats {
  display: flex;
  flex-wrap: wrap;
  padding: $hui-spacing-base $hui-gap-page-x 0;
  background: $hui-bg-color;

  &__item {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 25%;
    margin-bottom: $hui-spacing-base;
  }

  &__bubble {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 96rpx;
    height: 96rpx;
    overflow: hidden;
    background: $hui-bg-color-page;
    border-radius: 50%;

    &--all {
      background: $hui-color-primary-light;
    }
  }

  &__img {
    width: 96rpx;
    height: 96rpx;
  }

  &__glyph {
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    color: $hui-color-primary-text;
  }

  &__name {
    max-width: 140rpx;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.section {
  margin-top: $hui-spacing-sm;
  padding: $hui-spacing-md $hui-gap-page-x $hui-spacing-base;
  background: $hui-bg-color;

  &__head {
    display: flex;
    align-items: baseline;
    margin-bottom: $hui-spacing-sm;
  }

  &__title {
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__sub {
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.rail {
  width: 100%;

  &__inner {
    display: inline-flex;
  }

  &__item {
    flex-shrink: 0;
    width: 300rpx;
    margin-right: $hui-spacing-sm;
    border: $hui-hairline;
  }
}

.grid {
  display: flex;
  flex-wrap: wrap;
  gap: $hui-spacing-sm;

  &__item {
    width: calc(50% - #{$hui-spacing-sm} / 2);
    border: $hui-hairline;
  }
}

.ip-card {
  flex-shrink: 0;
  width: 280rpx;
  margin-right: $hui-spacing-sm;

  &__cover {
    width: 280rpx;
    height: 180rpx;
    background: $hui-bg-color-subtle;
    border-radius: $hui-radius-base;

    &--empty {
      display: flex;
      align-items: center;
      justify-content: center;
    }
  }

  &__mark {
    font-size: $hui-font-size-title;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color-placeholder;
  }

  &__name {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__desc {
    display: block;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.bottom-entry {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: $hui-tap-height;
  margin: $hui-spacing-sm $hui-gap-page-x 0;
  font-size: $hui-font-size-sm;
  font-weight: $hui-font-weight-medium;
  color: $hui-color-primary-text;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__arrow {
    margin-left: $hui-spacing-xs;
  }
}
</style>
