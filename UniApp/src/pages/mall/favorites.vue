<template>
  <view class="page">
    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="还没有收藏的商品"
      empty-hint="在商品详情页点收藏即可加入这里"
      @retry="reload"
    >
      <view class="grid">
        <mall-product-card v-for="product in items" :key="product.id" class="grid__item" :product="product" />
        <view v-if="loadingMore" class="grid__hint">加载中...</view>
        <view v-else-if="finished && items.length" class="grid__hint">没有更多了</view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { listFavorites } from '@/api/mall';
import { usePagedList } from '@/composables/use-paged-list';
import { requireLogin } from '@/utils/auth-guard';
import { toastError } from '@/utils/ui';

const { items, state, errorText, loadingMore, finished, load, loadMore } = usePagedList((pageIndex, pageSize) =>
  listFavorites({ pageIndex, pageSize })
);

async function reload(): Promise<void> {
  await load(true).catch(() => undefined);
}

/** 下架商品会被服务端从收藏列表剔除，返回后重拉一次即可反映。 */
onShow(() => {
  if (requireLogin()) {
    void reload();
  }
});

onPullDownRefresh(async () => {
  await reload();
  uni.stopPullDownRefresh();
});

onReachBottom(() => {
  void loadMore().catch(toastError);
});
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: $hui-bg-color-page;
}

.grid {
  display: flex;
  flex-wrap: wrap;
  padding: $hui-spacing-sm $hui-gap-page-x $hui-spacing-xl;
  gap: $hui-spacing-sm;

  &__item {
    width: calc(50% - #{$hui-spacing-sm} / 2);
    background: $hui-bg-color;
  }

  &__hint {
    width: 100%;
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}
</style>
