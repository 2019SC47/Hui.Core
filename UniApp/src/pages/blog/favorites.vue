<template>
  <view class="fav">
    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="还没有收藏的博客"
      empty-hint="在博客详情点底部收藏图标即可收藏"
      @retry="reload"
    >
      <view class="fav__list">
        <view v-for="item in items" :key="item.id" class="fav__row">
          <post-card :post="item" @open="openPost" />
          <view class="fav__meta">
            <view class="hui-icon is-xs fav__meta-icon hui-icon--clock" />
            <text class="fav__at">收藏于 {{ timeAgo(item.favoriteAt) }}</text>
          </view>
        </view>
        <view v-if="loadingMore" class="fav__hint">加载中…</view>
        <view v-else-if="finished && items.length" class="fav__hint">没有更多了</view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { watch } from 'vue';
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { listFavorites } from '@/api/blog';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { timeAgo } from '@/utils/format';
import { toastError } from '@/utils/ui';

const users = useUsersStore();

const { items, state, errorText, loadingMore, finished, load, loadMore } = usePagedList((pageIndex, pageSize) =>
  listFavorites({ pageIndex, pageSize })
);

watch(items, (list) => users.ensure(list.map((post) => post.authorId)), { immediate: true });

async function reload(): Promise<void> {
  await load(true).catch(() => undefined);
}

function openPost(id: string): void {
  navigateTo(`/pages/blog/detail?id=${id}`);
}

let loginChecked = false;

onShow(() => {
  if (!loginChecked) {
    loginChecked = true;

    if (!requireLogin()) {
      return;
    }
  }

  if (currentUserId()) {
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
.fav {
  min-height: 100vh;
  background: $hui-bg-color-page;

  &__list {
    display: flex;
    flex-direction: column;
    padding: $hui-spacing-sm $hui-gap-page-x $hui-spacing-xl;
    gap: $hui-spacing-sm;
  }

  &__row {
    display: flex;
    flex-direction: column;
  }

  &__meta {
    display: flex;
    align-items: center;
    padding: $hui-spacing-xs $hui-spacing-xs 0;
  }

  &__meta-icon {
    margin-right: $hui-spacing-xs;
  }

  &__at {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}
</style>
