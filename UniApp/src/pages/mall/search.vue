<template>
  <view class="page">
    <view class="header">
      <view class="search">
        <view class="hui-icon is-sm search__icon hui-icon--search" />
        <input
          v-model="keywordInput"
          class="search__input"
          type="text"
          placeholder="搜索商品名称或简介"
          placeholder-class="search__placeholder"
          confirm-type="search"
          :focus="true"
          @confirm="applySearch"
        />
        <view v-if="keywordInput" class="search__clear" hover-class="hui-press" @tap="clearKeyword">
          <view class="hui-icon is-sm hui-icon--close" />
        </view>
        <view class="search__action" hover-class="hui-press" @tap="applySearch">搜索</view>
      </view>

      <view v-if="filterChip" class="filters">
        <view class="filters__chip hui-chip is-accent is-pill">
          {{ filterChip }}
          <view class="hui-icon is-xs filters__clear hui-icon--close" @tap.stop="clearFilter" />
        </view>
      </view>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      :empty-text="hasQuery ? '没有找到相关商品' : '输入关键词或选择分类开始搜索'"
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
import { computed, ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app';
import { listCategories, listIps, listProducts } from '@/api/mall';
import { usePagedList } from '@/composables/use-paged-list';
import { toastError } from '@/utils/ui';

const keywordInput = ref('');
const keyword = ref('');
const activeCategoryId = ref('');
const activeIpId = ref('');

/** 名称用于回显当前筛选胶囊，接口不可用时退化为通用文案。 */
const filterName = ref('');

const { items, state, errorText, loadingMore, finished, load, loadMore } = usePagedList((pageIndex, pageSize) =>
  listProducts({
    pageIndex,
    pageSize,
    keyword: keyword.value || undefined,
    categoryId: activeCategoryId.value || undefined,
    ipId: activeIpId.value || undefined,
  })
);

const hasQuery = computed(() => Boolean(keyword.value || activeCategoryId.value || activeIpId.value));

/** 同一查询已在途时不再重复整页重拉；数据正确性由分页 composable 的票号保证。 */
let pendingQuery = '';

function queryKey(): string {
  return [keyword.value, activeCategoryId.value, activeIpId.value].join('|');
}

async function reload(): Promise<void> {
  const nextQuery = queryKey();
  if (state.value === 'loading' && nextQuery === pendingQuery) {
    return;
  }

  pendingQuery = nextQuery;
  await load(true).catch(() => undefined);
}

const filterChip = computed(() => {
  if (activeIpId.value) {
    return `IP：${filterName.value || '系列专区'}`;
  }

  if (activeCategoryId.value) {
    return `分类：${filterName.value || '已选分类'}`;
  }

  return '';
});

function applySearch(): void {
  keyword.value = keywordInput.value.trim();
  void reload();
}

function clearKeyword(): void {
  keywordInput.value = '';
  applySearch();
}

function clearFilter(): void {
  activeCategoryId.value = '';
  activeIpId.value = '';
  filterName.value = '';
  void reload();
}

onLoad((query) => {
  keywordInput.value = query?.keyword ?? '';
  keyword.value = query?.keyword ?? '';
  activeCategoryId.value = query?.categoryId ?? '';
  activeIpId.value = query?.ipId ?? '';

  // 两个筛选名并行写同一个 ref 会互踩；胶囊优先显示 IP，无 ipId 时才需要分类名。
  if (activeIpId.value) {
    listIps()
      .then((list) => {
        filterName.value = list.find((ip) => ip.id === activeIpId.value)?.name ?? '';
      })
      .catch(() => undefined);
  } else if (activeCategoryId.value) {
    listCategories()
      .then((list) => {
        filterName.value = list.find((cat) => cat.id === activeCategoryId.value)?.name ?? '';
      })
      .catch(() => undefined);
  }

  void reload();
});

onPullDownRefresh(async () => {
  if (hasQuery.value) {
    await reload();
  }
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

.header {
  position: sticky;
  top: 0;
  z-index: 10;
  padding: $hui-spacing-sm 0;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;
}

.search {
  display: flex;
  align-items: center;
  height: $hui-tap-height;
  margin: 0 $hui-gap-page-x;
  padding: 0 $hui-spacing-base;
  background: $hui-bg-color-page;
  border-radius: $hui-radius-pill;

  &__icon {
    margin-right: $hui-spacing-sm;
  }

  &__input {
    flex: 1;
    height: 100%;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__placeholder {
    color: $hui-text-color-placeholder;
  }

  &__action,
  &__clear {
    display: flex;
    align-items: center;
    height: 100%;
    padding: 0 $hui-spacing-xs 0 $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary-text;
    border-radius: $hui-radius-pill;
  }

  &__clear {
    color: $hui-text-color-placeholder;
  }
}

.filters {
  display: flex;
  padding: $hui-spacing-sm $hui-gap-page-x 0;

  &__chip {
    height: 64rpx;
  }

  &__clear {
    margin-left: $hui-spacing-xs;
  }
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
