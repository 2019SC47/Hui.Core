<template>
  <view class="feed">
    <state-block :state="state" :error-text="errorText" empty-text="还没有动态" @retry="reload">
      <view class="feed__list">
        <space-post-card
          v-for="post in items"
          :key="post.id"
          :post="post"
          @open="openPost"
          @author="openAuthor"
        />
        <view v-if="loadingMore" class="feed__hint">加载中...</view>
        <view v-else-if="finished && items.length" class="feed__hint">没有更多了</view>
      </view>
    </state-block>

    <view class="fab" @tap="toPost">+</view>
  </view>
</template>

<script setup lang="ts">
import { watch } from 'vue';
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { listPosts } from '@/api/space';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { navigateTo } from '@/utils/navigate';
import { requireLogin } from '@/utils/auth-guard';
import { toastError } from '@/utils/ui';

const users = useUsersStore();

const { items, state, errorText, loadingMore, finished, load, loadMore } = usePagedList((pageIndex, pageSize) =>
  listPosts({ pageIndex, pageSize })
);

watch(items, (list) => users.ensure(list.map((post) => post.userId)), { immediate: true });

async function reload(): Promise<void> {
  await load(true).catch(() => undefined);
}

function openPost(id: string): void {
  navigateTo(`/pages/space/detail?id=${id}`);
}

function openAuthor(userId: string): void {
  navigateTo(`/pages/space/user?userId=${userId}`);
}

function toPost(): void {
  if (requireLogin()) {
    navigateTo('/pages/space/post');
  }
}

/** 发布、评论、点赞之后回到列表要拿到最新计数，服务端按创建时间倒序。 */
onShow(() => {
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
.feed {
  min-height: 100vh;
  background: $hui-bg-color-page;

  &__list {
    display: flex;
    flex-direction: column;
    padding: $hui-spacing-sm $hui-spacing-base 180rpx;
    gap: $hui-spacing-sm;
  }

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
