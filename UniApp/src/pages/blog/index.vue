<template>
  <view class="blog">
    <view class="blog__header">
      <view class="search">
        <input
          v-model="keywordInput"
          class="search__input"
          type="text"
          placeholder="搜索标题或摘要"
          placeholder-class="search__placeholder"
          confirm-type="search"
          @confirm="applySearch"
        />
        <text v-if="keywordInput" class="search__clear" @tap="clearSearch">×</text>
        <text class="search__action" @tap="applySearch">搜索</text>
      </view>

      <scroll-view class="tag-bar" scroll-x :show-scrollbar="false">
        <view class="tag-bar__inner">
          <text
            class="tag-bar__item"
            :class="{ 'tag-bar__item--active': activeTagId === '' }"
            @tap="selectTag('')"
          >
            全部
          </text>
          <text
            v-for="tag in tags"
            :key="tag.id"
            class="tag-bar__item"
            :class="{ 'tag-bar__item--active': activeTagId === tag.id }"
            @tap="selectTag(tag.id)"
          >
            {{ tag.name }}
          </text>
        </view>
      </scroll-view>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="还没有发布的博客"
      @retry="reload"
    >
      <view class="list">
        <post-card v-for="post in items" :key="post.id" :post="post" @open="openPost" />
        <view v-if="loadingMore" class="list__hint">加载中...</view>
        <view v-else-if="finished && items.length" class="list__hint">没有更多了</view>
      </view>
    </state-block>

    <view class="fab" @tap="toEditor">+</view>
  </view>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { listPosts, listTags, type BlogTag } from '@/api/blog';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { navigateTo } from '@/utils/navigate';
import { requireLogin } from '@/utils/auth-guard';
import { toastError } from '@/utils/ui';

const tagsLoaded = ref(false);

const tags = ref<BlogTag[]>([]);
const keywordInput = ref('');
const keyword = ref('');
const activeTagId = ref('');

const users = useUsersStore();

const { items, state, errorText, loadingMore, finished, load, loadMore } = usePagedList((pageIndex, pageSize) =>
  listPosts({
    pageIndex,
    pageSize,
    keyword: keyword.value || undefined,
    tagId: activeTagId.value || undefined,
  })
);

// 整页作者 ID 合并成一次批量查询，卡片只负责展示。
watch(items, (list) => users.ensure(list.map((post) => post.authorId)), { immediate: true });

async function reload(): Promise<void> {
  await load(true).catch(() => undefined);
}

function applySearch(): void {
  keyword.value = keywordInput.value.trim();
  void reload();
}

function clearSearch(): void {
  keywordInput.value = '';
  applySearch();
}

function selectTag(tagId: string): void {
  if (activeTagId.value === tagId) {
    return;
  }

  activeTagId.value = tagId;
  void reload();
}

function openPost(id: string): void {
  navigateTo(`/pages/blog/detail?id=${id}`);
}

function toEditor(): void {
  if (requireLogin()) {
    navigateTo('/pages/blog/editor');
  }
}

/** 每次显示都重新拉第一页：发布、编辑、点赞之后回到列表要能看到最新状态。 */
onShow(async () => {
  void reload();

  if (!tagsLoaded.value) {
    tagsLoaded.value = true;
    listTags()
      .then((list) => {
        tags.value = list;
      })
      .catch(() => {
        /* 标签只是筛选辅助，失败时不阻塞列表 */
      });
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
.blog {
  min-height: 100vh;
  background: $hui-bg-color-page;

  &__header {
    position: sticky;
    top: 0;
    z-index: 10;
    padding: $hui-spacing-sm 0;
    background: $hui-bg-color;
    border-bottom: 2rpx solid $hui-border-color;
  }
}

.search {
  display: flex;
  align-items: center;
  height: 72rpx;
  margin: 0 $hui-spacing-base;
  padding: 0 $hui-spacing-sm;
  background: $hui-bg-color-page;
  border-radius: $hui-radius-sm;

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
    padding-left: $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary;
  }
}

.tag-bar {
  margin-top: $hui-spacing-sm;
  white-space: nowrap;

  &__inner {
    display: inline-flex;
    padding: 0 $hui-spacing-base;
  }

  &__item {
    flex-shrink: 0;
    margin-right: $hui-spacing-sm;
    padding: 8rpx 24rpx;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-sm;

    &--active {
      color: $hui-color-primary;
      background: $hui-color-primary-light;
    }
  }
}

.list {
  display: flex;
  flex-direction: column;
  padding: $hui-spacing-sm $hui-spacing-base 180rpx;
  gap: $hui-spacing-sm;

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-sm;
    text-align: center;
    color: $hui-text-color-placeholder;
  }
}

.fab {
  position: fixed;
  right: $hui-spacing-base;
  bottom: calc(160rpx + env(safe-area-inset-bottom));
  display: flex;
  align-items: center;
  justify-content: center;
  width: 104rpx;
  height: 104rpx;
  font-size: 56rpx;
  font-weight: 300;
  line-height: 1;
  color: $hui-text-color-inverse;
  background: $hui-color-primary;
  border-radius: 50%;
  box-shadow: 0 8rpx 24rpx rgba(22, 119, 255, 0.28);
}
</style>
