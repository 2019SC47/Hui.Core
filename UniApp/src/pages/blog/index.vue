<template>
  <view class="blog">
    <view class="blog__header">
      <view class="search">
        <view class="hui-icon is-sm search__icon hui-icon--search" />
        <input
          v-model="keywordInput"
          class="search__input"
          type="text"
          placeholder="搜索标题或摘要"
          placeholder-class="search__placeholder"
          confirm-type="search"
          @confirm="applySearch"
        />
        <view v-if="keywordInput" class="search__clear" hover-class="hui-press" @tap="clearSearch">
          <view class="hui-icon is-sm hui-icon--close" />
        </view>
        <view class="search__action" hover-class="hui-press" @tap="applySearch">搜索</view>
      </view>

      <scroll-view class="tag-bar" scroll-x :show-scrollbar="false">
        <view class="tag-bar__inner">
          <view
            class="tag-bar__item hui-chip is-pill"
            :class="{ 'is-on': activeTagId === '' }"
            hover-class="hui-press"
            @tap="selectTag('')"
          >
            全部
          </view>
          <view
            v-for="tag in tags"
            :key="tag.id"
            class="tag-bar__item hui-chip is-pill"
            :class="{ 'is-on': activeTagId === tag.id }"
            hover-class="hui-press"
            @tap="selectTag(tag.id)"
          >
            {{ tag.name }}
          </view>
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

    <view class="fab" hover-class="hui-press-dark" @tap="toEditor">
      <view class="hui-icon is-md hui-icon--plus is-inverse" />
    </view>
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

.tag-bar {
  margin-top: $hui-spacing-sm;
  white-space: nowrap;

  &__inner {
    display: inline-flex;
    align-items: center;
    padding: 0 $hui-gap-page-x;
  }

  &__item {
    flex-shrink: 0;
    height: $hui-tap-height;
    margin-right: $hui-spacing-sm;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
  }
}

.list {
  display: flex;
  flex-direction: column;
  padding: $hui-spacing-sm $hui-gap-page-x 200rpx;
  gap: $hui-spacing-sm;

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}

.fab {
  position: fixed;
  right: $hui-gap-page-x;
  bottom: calc(160rpx + env(safe-area-inset-bottom));
  display: flex;
  align-items: center;
  justify-content: center;
  width: 104rpx;
  height: 104rpx;
  background: $hui-color-primary;
  border-radius: 50%;
  box-shadow: $hui-shadow-fab;
}
</style>
