<template>
  <view class="drafts">
    <view v-if="state === 'empty'" class="empty">
      <view class="empty__icon hui-icon hui-icon--edit" />
      <text class="empty__title">草稿箱还是空的</text>
      <text class="empty__hint">写了一半的文章可以随时存草稿，回来接着写。</text>
      <view class="empty__action" hover-class="hui-press" @tap="toEditor">去写第一篇</view>
    </view>

    <state-block v-else :state="state" :error-text="errorText" @retry="reload">
      <view class="drafts__list">
        <view v-for="post in items" :key="post.id" class="drafts__row">
          <post-card :post="post" @open="openPost" />
          <view class="drafts__meta">
            <text class="drafts__chip hui-chip is-warn">草稿</text>
            <text class="drafts__updated">最后更新 {{ timeAgo(post.updatedAt ?? post.createdAt) }}</text>
            <view class="drafts__ops">
              <view class="drafts__action" hover-class="hui-press" @tap="editPost(post.id)">
                <view class="hui-icon is-xs drafts__action-icon hui-icon--edit" />
                <text>继续编辑</text>
              </view>
              <view class="drafts__action drafts__action--danger" hover-class="hui-press" @tap="removePost(post.id)">删除</view>
            </view>
          </view>
        </view>
        <view v-if="loadingMore" class="drafts__hint">加载中…</view>
        <view v-else-if="finished && items.length" class="drafts__hint">没有更多了</view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { watch } from 'vue';
import { BLOG_STATUS, deletePost, listMine } from '@/api/blog';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { timeAgo } from '@/utils/format';
import { showConfirm, toastError, showToast } from '@/utils/ui';

const users = useUsersStore();

const { items, state, errorText, loadingMore, finished, load, loadMore, replaceItems } = usePagedList(
  (pageIndex, pageSize) => listMine({ pageIndex, pageSize, status: BLOG_STATUS.draft })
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
  if (!(await showConfirm('草稿删除后无法恢复。', '删除草稿'))) {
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

/** 只在首次进入时做登录跳转，之后每次显示刷新数据；编辑返回本页能看到最新草稿。 */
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
.drafts {
  min-height: 100vh;
  background: $hui-bg-color-page;

  &__list {
    display: flex;
    flex-direction: column;
    padding: $hui-spacing-sm $hui-gap-page-x $hui-spacing-lg;
    gap: $hui-spacing-sm;
  }

  &__row {
    display: flex;
    flex-direction: column;
  }

  &__meta {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    margin-top: $hui-spacing-xs;
    padding: 0 $hui-spacing-xs;
  }

  &__chip {
    flex-shrink: 0;
  }

  &__updated {
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__ops {
    display: flex;
    align-items: center;
    margin-left: auto;
  }

  &__action {
    display: flex;
    align-items: center;
    height: $hui-tap-height;
    margin-left: $hui-spacing-sm;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
    background: $hui-bg-color;
    border: $hui-hairline;
    border-radius: $hui-radius-pill;

    &--danger {
      color: $hui-color-danger;
    }
  }

  &__action-icon {
    margin-right: $hui-spacing-xs;
  }

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 160rpx $hui-gap-page-x 0;

  &__icon {
    width: 96rpx;
    height: 96rpx;
    opacity: 0.5;
  }

  &__title {
    margin-top: $hui-spacing-base;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__hint {
    margin-top: $hui-spacing-xs;
    padding: 0;
    font-size: $hui-font-size-sm;
    text-align: center;
    color: $hui-text-color-secondary;
  }

  &__action {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: $hui-tap-height;
    margin-top: $hui-spacing-lg;
    padding: 0 $hui-spacing-lg;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;
  }
}
</style>
