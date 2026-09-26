<template>
  <view class="page">
    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="还没有收藏任何视频"
      empty-hint="在视频详情点收藏图标即可收藏"
      @retry="reload"
    >
      <view class="list">
        <video-card v-for="video in items" :key="video.id" :video="video" :collected-at="video.favoriteAt" />
        <view v-if="loadingMore" class="list__hint">加载中…</view>
        <view v-else-if="finished && items.length" class="list__hint">没有更多了</view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { watch } from 'vue';
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { listVideoFavorites } from '@/api/video';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { toastError } from '@/utils/ui';

const users = useUsersStore();

/** 收藏列表只出已发布视频，按收藏时间倒序，行内 favoriteAt 交给卡片显示。 */
const { items, state, errorText, loadingMore, finished, load, loadMore } = usePagedList(
  (pageIndex, pageSize) => listVideoFavorites(pageIndex, pageSize)
);

watch(items, (list) => users.seedAuthors(list), { immediate: true });

async function reload(): Promise<void> {
  await load(true).catch(() => undefined);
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
.page {
  min-height: 100vh;
  background: $hui-bg-color-page;
}

.list {
  display: flex;
  flex-direction: column;
  gap: $hui-spacing-sm;
  padding: $hui-spacing-sm $hui-gap-page-x $hui-spacing-xl;

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}
</style>
