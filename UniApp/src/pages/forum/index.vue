<template>
  <view class="forum">
    <view class="forum__header">
      <view class="search">
        <input
          v-model="keywordInput"
          class="search__input"
          type="text"
          placeholder="搜索主题标题"
          placeholder-class="search__placeholder"
          confirm-type="search"
          @confirm="applySearch"
        />
        <text v-if="keywordInput" class="search__clear" @tap="clearSearch">×</text>
        <text class="search__action" @tap="applySearch">搜索</text>
      </view>

      <scroll-view class="board-bar" scroll-x :show-scrollbar="false">
        <view class="board-bar__inner">
          <text
            class="board-bar__item"
            :class="{ 'board-bar__item--active': activeBoardId === '' }"
            @tap="selectBoard('')"
          >
            全部
          </text>
          <text
            v-for="board in boards"
            :key="board.id"
            class="board-bar__item"
            :class="{ 'board-bar__item--child': board.depth > 0, 'board-bar__item--active': activeBoardId === board.id }"
            @tap="selectBoard(board.id)"
          >
            {{ board.name }}
          </text>
        </view>
      </scroll-view>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="该版块还没有主题"
      @retry="reload"
    >
      <view class="list">
        <topic-card
          v-for="topic in items"
          :key="topic.id"
          :topic="topic"
          :boards="boards"
          @open="openTopic"
        />
        <view v-if="loadingMore" class="list__hint">加载中...</view>
        <view v-else-if="finished && items.length" class="list__hint">没有更多了</view>
      </view>
    </state-block>

    <view class="fab" @tap="toPost">+</view>
  </view>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { flattenBoards, getBoardTree, listTopics, type FlatForumBoard } from '@/api/forum';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { navigateTo } from '@/utils/navigate';
import { requireLogin } from '@/utils/auth-guard';
import { toastError } from '@/utils/ui';

const boardsLoaded = ref(false);
const boards = ref<FlatForumBoard[]>([]);
const keywordInput = ref('');
const keyword = ref('');
const activeBoardId = ref('');

const users = useUsersStore();

const { items, state, errorText, loadingMore, finished, load, loadMore } = usePagedList((pageIndex, pageSize) =>
  listTopics({
    pageIndex,
    pageSize,
    boardId: activeBoardId.value || undefined,
    keyword: keyword.value || undefined,
  })
);

// 整页作者 ID 合并成一次批量查询，卡片只负责展示。
watch(items, (list) => users.ensure(list.map((topic) => topic.authorId)), { immediate: true });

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

function selectBoard(boardId: string): void {
  if (activeBoardId.value === boardId) {
    return;
  }

  activeBoardId.value = boardId;
  void reload();
}

function openTopic(id: string): void {
  navigateTo(`/pages/forum/detail?id=${id}`);
}

function toPost(): void {
  if (requireLogin()) {
    navigateTo('/pages/forum/post');
  }
}

/** 每次显示都重新拉第一页：发布、回复之后回到列表要能看到最新状态。 */
onShow(async () => {
  void reload();

  if (!boardsLoaded.value) {
    boardsLoaded.value = true;
    getBoardTree()
      .then((tree) => {
        boards.value = flattenBoards(tree);
      })
      .catch(() => {
        /* 版块只是筛选辅助，失败时不阻塞列表 */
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
.forum {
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

.board-bar {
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

    &--child {
      color: $hui-text-color-placeholder;
      background: transparent;
      border: 2rpx solid $hui-border-color;
    }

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
