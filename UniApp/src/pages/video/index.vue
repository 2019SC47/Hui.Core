<template>
  <view class="page">
    <view class="head">
      <view class="search">
        <view class="hui-icon is-sm search__icon hui-icon--search" />
        <input
          v-model="keywordInput"
          class="search__input"
          type="text"
          placeholder="搜索视频标题或简介"
          placeholder-class="search__placeholder"
          confirm-type="search"
          @confirm="applySearch"
        />
        <view v-if="keywordInput" class="search__clear" hover-class="hui-press" @tap="clearKeyword">
          <view class="hui-icon is-xs hui-icon--close" />
        </view>
        <view class="search__action" hover-class="hui-press" @tap="applySearch">搜索</view>
      </view>

      <scroll-view v-if="categories.length" class="cats" scroll-x :show-scrollbar="false">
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
          v-for="tab in sorts"
          :key="tab.key"
          class="seg__item"
          :class="{ 'seg__item--on': sort === tab.key }"
          hover-class="hui-press"
          @tap="selectSort(tab.key)"
        >
          <text class="seg__text">{{ tab.name }}</text>
        </view>
      </view>
    </view>

    <view class="filter">
      <text class="filter__label">{{ listLabel }}</text>
      <text v-if="state !== 'loading'" class="filter__count">{{ totalCount }} 个</text>
    </view>

    <state-block :state="state" :error-text="errorText" :empty-text="emptyText" @retry="reload">
      <view class="list">
        <video-card v-for="video in items" :key="video.id" :video="video" />
        <view v-if="loadingMore" class="list__hint">加载中…</view>
        <view v-else-if="finished && items.length" class="list__hint">没有更多了</view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app';
import { listVideoCategories, listVideos, type VideoCategory, type VideoSort } from '@/api/video';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { toastError } from '@/utils/ui';

type SortKey = 'latest' | VideoSort;

const sorts: Array<{ key: SortKey; name: string }> = [
  { key: 'latest', name: '最新' },
  { key: 'popular', name: '最热' },
  { key: 'liked', name: '点赞' },
];

const users = useUsersStore();
const keywordInput = ref('');
const keyword = ref('');
const categories = ref<VideoCategory[]>([]);
const categoryId = ref('');
const sort = ref<SortKey>('latest');
/** 他人主页「他的视频」场景由入口带 authorId 进来；无入口时也保留该查询参数能力。 */
const authorId = ref('');

const { items, state, errorText, loadingMore, finished, totalCount, load, loadMore } = usePagedList(
  (pageIndex, pageSize) =>
    listVideos({
      pageIndex,
      pageSize,
      keyword: keyword.value || undefined,
      categoryId: categoryId.value || undefined,
      authorId: authorId.value || undefined,
      // Core 的 sort 缺省即最新，不把 'latest' 发给服务端。
      sort: sort.value === 'latest' ? undefined : sort.value,
    })
);

watch(items, (list) => users.seedAuthors(list), { immediate: true });

const categoryName = computed(
  () => categories.value.find((cat) => cat.id === categoryId.value)?.name ?? ''
);
const listLabel = computed(() => {
  if (authorId.value) {
    return categoryName.value || 'TA 的视频';
  }

  return categoryName.value || '全部视频';
});
const emptyText = computed(() => (authorId.value ? 'TA 还没有发布视频' : '还没有可用的视频'));

async function reload(): Promise<void> {
  await load(true).catch(() => undefined);
}

function selectSort(next: SortKey): void {
  if (sort.value === next) {
    return;
  }

  sort.value = next;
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
  authorId.value = query?.authorId ?? '';

  listVideoCategories()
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

/* 分类横滚胶囊：再点一次取消筛选，与播客列表页同一形态 */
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

/* 排序页签：Core 只认缺省 / popular / liked 三种，切换即重新拉第一页 */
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
  display: flex;
  flex-direction: column;
  gap: $hui-spacing-sm;
  margin: 0 $hui-gap-page-x;

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}
</style>
