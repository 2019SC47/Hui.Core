<template>
  <view class="mine">
    <state-block :state="state" :error-text="errorText" empty-text="还没有发过主题" @retry="reload">
      <view class="mine__list">
        <view v-for="topic in items" :key="topic.id" class="mine__row">
          <topic-card :topic="topic" :boards="boards" @open="openTopic" />
          <view class="mine__actions">
            <text class="mine__action" @tap="editTopic(topic.id)">编辑</text>
            <text class="mine__action mine__action--danger" @tap="removeTopic(topic.id)">删除</text>
          </view>
        </view>
        <view v-if="loadingMore" class="mine__hint">加载中...</view>
        <view v-else-if="finished && items.length" class="mine__hint">没有更多了</view>
      </view>
    </state-block>

    <view class="fab" @tap="toPost">+</view>
  </view>
</template>

<script setup lang="ts">
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { ref, watch } from 'vue';
import { deleteTopic, flattenBoards, getBoardTree, listTopics, type FlatForumBoard } from '@/api/forum';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { showConfirm, toastError, showToast } from '@/utils/ui';

const users = useUsersStore();
const boards = ref<FlatForumBoard[]>([]);

const { items, state, errorText, loadingMore, finished, load, loadMore, replaceItems } = usePagedList(
  (pageIndex, pageSize) => listTopics({ pageIndex, pageSize, authorId: currentUserId() })
);

watch(items, (list) => users.ensure(list.map((topic) => topic.authorId)), { immediate: true });

async function reload(): Promise<void> {
  await load(true).catch(() => undefined);
}

function openTopic(id: string): void {
  navigateTo(`/pages/forum/detail?id=${id}`);
}

function editTopic(id: string): void {
  navigateTo(`/pages/forum/post?id=${id}`);
}

function toPost(): void {
  if (requireLogin()) {
    navigateTo('/pages/forum/post');
  }
}

async function removeTopic(id: string): Promise<void> {
  if (!(await showConfirm('删除后该主题的回复、点赞和收藏关系会一并清除。', '删除主题'))) {
    return;
  }

  try {
    await deleteTopic(id);
    replaceItems(items.value.filter((topic) => topic.id !== id));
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

    getBoardTree()
      .then((tree) => {
        boards.value = flattenBoards(tree);
      })
      .catch(() => {
        /* 版块名只是标识，失败时不阻塞列表 */
      });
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
