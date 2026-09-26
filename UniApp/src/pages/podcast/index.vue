<template>
  <view class="page">
    <view class="head">
      <view class="search">
        <view class="hui-icon is-sm search__icon hui-icon--search" />
        <input
          v-model="keywordInput"
          class="search__input"
          type="text"
          placeholder="搜索专辑标题或简介"
          placeholder-class="search__placeholder"
          confirm-type="search"
          @confirm="applySearch"
        />
        <view v-if="keywordInput" class="search__clear" hover-class="hui-press" @tap="clearKeyword">
          <view class="hui-icon is-xs hui-icon--close" />
        </view>
        <view class="search__action" hover-class="hui-press" @tap="applySearch">搜索</view>
      </view>

      <scroll-view v-if="scope === 'all' && categories.length" class="cats" scroll-x :show-scrollbar="false">
        <view class="cats__inner">
          <view
            v-for="cat in categories"
            :key="cat.id"
            class="hui-chip is-pill cats__item"
            :class="{ 'is-accent': categoryId === cat.id }"
            hover-class="hui-press"
            @tap="selectCategory(cat.id)"
          >
            {{ cat.name }}
          </view>
        </view>
      </scroll-view>

      <view class="seg">
        <view
          v-for="tab in tabs"
          :key="tab.key"
          class="seg__item"
          :class="{ 'seg__item--on': scope === tab.key }"
          hover-class="hui-press"
          @tap="selectScope(tab.key)"
        >
          <text class="seg__text">{{ tab.name }}</text>
        </view>
      </view>
    </view>

    <view class="filter">
      <text class="filter__label">{{ listLabel }}</text>
      <text v-if="state !== 'loading'" class="filter__count">{{ totalCount }} 张专辑</text>
    </view>

    <state-block :state="state" :error-text="errorText" :empty-text="emptyText" @retry="reload">
      <view class="list">
        <podcast-card v-for="podcast in items" :key="podcast.id" :podcast="podcast" />
        <view v-if="loadingMore" class="list__hint">加载中…</view>
        <view v-else-if="finished && items.length" class="list__hint">没有更多了</view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app';
import {
  listPodcastCategories,
  listPodcasts,
  listSubscriptions,
  type Podcast,
  type PodcastCategory,
} from '@/api/podcast';
import { usePagedList } from '@/composables/use-paged-list';
import { useAuthStore } from '@/stores/auth';
import { requireLogin } from '@/utils/auth-guard';
import { toastError } from '@/utils/ui';

type Scope = 'all' | 'subscriptions';

const tabs: Array<{ key: Scope; name: string }> = [
  { key: 'all', name: '全部' },
  { key: 'subscriptions', name: '我的订阅' },
];

const auth = useAuthStore();
const scope = ref<Scope>('all');
const keywordInput = ref('');
const keyword = ref('');
const categories = ref<PodcastCategory[]>([]);
const categoryId = ref('');

/** subscriptions 端点没有 keyword / categoryId，切页签后筛选一律不带。 */
const { items, state, errorText, loadingMore, finished, totalCount, load, loadMore } = usePagedList(
  (pageIndex, pageSize) =>
    scope.value === 'subscriptions'
      ? listSubscriptions(pageIndex, pageSize)
      : listPodcasts({
          pageIndex,
          pageSize,
          keyword: keyword.value || undefined,
          categoryId: categoryId.value || undefined,
        })
);

const categoryName = computed(
  () => categories.value.find((cat) => cat.id === categoryId.value)?.name ?? ''
);
const listLabel = computed(() =>
  scope.value === 'subscriptions' ? '我的订阅' : categoryName.value || '全部播客'
);
const emptyText = computed(() =>
  scope.value === 'subscriptions' ? '还没有订阅任何播客' : '还没有上架的播客'
);

async function reload(): Promise<void> {
  await load(true).catch(() => undefined);
}

/** 「我的订阅」要登录：未登录点它回落到「全部」，不发必然 401 的请求。 */
function selectScope(next: Scope): void {
  if (next === scope.value) {
    return;
  }

  if (next === 'subscriptions' && !requireLogin()) {
    return;
  }

  categoryId.value = '';
  scope.value = next;
  void reload();
}

function selectCategory(id: string): void {
  categoryId.value = categoryId.value === id ? '' : id;
  void reload();
}

function applySearch(): void {
  keyword.value = keywordInput.value.trim();
  void reload();
}

function clearKeyword(): void {
  keywordInput.value = '';
  applySearch();
}

onLoad((query) => {
  if (query?.scope === 'subscriptions' && auth.isLogin) {
    scope.value = 'subscriptions';
  }

  listPodcastCategories()
    .then((list) => {
      categories.value = list;
    })
    .catch(() => undefined);

  void reload();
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
  padding-bottom: $hui-spacing-xl;
  background: $hui-bg-color-page;
}

.head {
  padding: $hui-spacing-sm 0 $hui-spacing-md;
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

/* 分类横滚胶囊：只在「全部」页签出现，与 H5 端同一形态 */
.cats {
  width: 100%;
  margin-top: $hui-spacing-sm;
  white-space: nowrap;

  &__inner {
    display: inline-flex;
    padding: $hui-spacing-xs $hui-gap-page-x;
  }

  &__item {
    flex-shrink: 0;
    height: 64rpx;
    margin-right: $hui-spacing-sm;
    padding: 0 $hui-spacing-base;
  }
}

.seg {
  display: flex;
  margin: $hui-spacing-sm $hui-gap-page-x 0;
  padding: $hui-spacing-xs;
  background: $hui-bg-color-page;
  border-radius: $hui-radius-pill;

  &__item {
    flex: 1;
    text-align: center;
    line-height: 64rpx;
    border-radius: $hui-radius-pill;

    &--on {
      background: $hui-bg-color;
    }
  }

  &__text {
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__item--on &__text {
    color: $hui-color-primary-text;
    font-weight: $hui-font-weight-medium;
  }
}

.filter {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: $hui-spacing-base $hui-spacing-xs $hui-spacing-sm;

  &__label {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__count {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }
}

.list {
  margin: 0 $hui-gap-page-x;
  overflow: hidden;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}
</style>
