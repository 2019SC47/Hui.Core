<template>
  <view class="fav">
    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="还没有收藏的主题"
      empty-hint="在主题详情点“收藏”即可"
      @retry="reload"
    >
      <view class="fav__list">
        <view v-for="item in items" :key="item.id" class="fav__row">
          <topic-card :topic="item" :boards="boards" @open="openTopic" />
          <view class="fav__at">
            <view class="hui-icon is-xs fav__at-icon hui-icon--clock" />
            <text>收藏于 {{ timeAgo(item.favoriteAt) }}</text>
          </view>
        </view>
        <view v-if="loadingMore" class="fav__hint">加载中…</view>
        <view v-else-if="finished && items.length" class="fav__hint">没有更多了</view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { flattenBoards, getBoardTree, listFavorites, type FlatForumBoard } from '@/api/forum';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { timeAgo } from '@/utils/format';
import { toastError } from '@/utils/ui';

const users = useUsersStore();
const boards = ref<FlatForumBoard[]>([]);

const { items, state, errorText, loadingMore, finished, load, loadMore } = usePagedList((pageIndex, pageSize) =>
  listFavorites({ pageIndex, pageSize })
);

watch(items, (list) => users.ensure(list.map((topic) => topic.authorId)), { immediate: true });

async function reload(): Promise<void> {
  await load(true).catch(() => undefined);
}

function openTopic(id: string): void {
  navigateTo(`/pages/forum/detail?id=${id}`);
}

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

  &__at {
    display: flex;
    align-items: center;
    padding: $hui-spacing-xs $hui-spacing-xs 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__at-icon {
    margin-right: $hui-spacing-xs;
  }

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}
</style>
