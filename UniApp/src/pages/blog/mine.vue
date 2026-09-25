<template>
  <view class="mine">
    <state-block :state="state" :error-text="errorText" empty-text="还没有发布过博客" @retry="reload">
      <view class="mine__list">
        <view v-for="post in items" :key="post.id" class="mine__row">
          <post-card :post="post" @open="openPost" />
          <view class="mine__actions">
            <text class="mine__action" @tap="editPost(post.id)">编辑</text>
            <text class="mine__action mine__action--danger" @tap="removePost(post.id)">删除</text>
          </view>
        </view>
        <view v-if="loadingMore" class="mine__hint">加载中...</view>
        <view v-else-if="finished && items.length" class="mine__hint">没有更多了</view>
      </view>
    </state-block>

    <view class="fab" @tap="toEditor">+</view>
  </view>
</template>

<script setup lang="ts">
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { ref, watch } from 'vue';
import { deletePost, listPosts } from '@/api/blog';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { showConfirm, toastError, showToast } from '@/utils/ui';

const users = useUsersStore();

const { items, state, errorText, loadingMore, finished, load, loadMore, replaceItems } = usePagedList(
  (pageIndex, pageSize) => listPosts({ pageIndex, pageSize, authorId: currentUserId() })
);

watch(items, (list) => users.ensure(list.map((post) => post.authorId)), { immediate: true });

async function reload(): Promise<void> {
  await load(true).catch(() => undefined);
}

function openPost(id: string): void {
  navigateTo(`/pages/blog/detail?id=${id}`);
}

function editPost(id: string): void {
  navigateTo(`/pages/blog/editor?id=${id}`);
}

function toEditor(): void {
  if (requireLogin()) {
    navigateTo('/pages/blog/editor');
  }
}

async function removePost(id: string): Promise<void> {
  if (!(await showConfirm('删除后该博客的评论、点赞和收藏关系会一并清除。', '删除博客'))) {
    return;
  }

  try {
    await deletePost(id);
    replaceItems(items.value.filter((post) => post.id !== id));
    showToast('已删除', 'success');
  } catch (error) {
    toastError(error, '删除失败');
  }
}

/** 只在首次进入时做登录跳转，之后每次显示刷新数据；编辑或删除返回本页都能看到最新状态。 */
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
.mine {
  min-height: 100vh;
  background: $hui-bg-color-page;

  &__list {
    display: flex;
    flex-direction: column;
    padding: $hui-spacing-sm $hui-spacing-base 180rpx;
    gap: $hui-spacing-sm;
  }

  &__row {
    display: flex;
    flex-direction: column;
  }

  &__actions {
    display: flex;
    justify-content: flex-end;
    padding: 8rpx $hui-spacing-sm 0;
  }

  &__action {
    margin-left: $hui-spacing-base;
    padding: 8rpx 24rpx;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
    border: 2rpx solid $hui-border-color;
    border-radius: $hui-radius-sm;

    &--danger {
      color: $hui-color-danger;
      border-color: rgba(239, 68, 68, 0.4);
    }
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
  bottom: calc(80rpx + env(safe-area-inset-bottom));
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
