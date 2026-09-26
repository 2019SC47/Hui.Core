<template>
  <view class="forum">
    <view class="zone-entry" hover-class="hui-press" @tap="toBoards">
      <view class="hui-icon is-sm zone-entry__icon hui-icon--forum" />
      <text class="zone-entry__title hui-ellipsis">按专区逛论坛</text>
      <text class="zone-entry__more">全部专区</text>
      <view class="hui-icon is-sm zone-entry__arrow hui-icon--chevron-right" />
    </view>

    <view v-if="myId" class="zone-entry" hover-class="hui-press" @tap="toSubscribes">
      <view class="hui-icon is-sm zone-entry__icon hui-icon--bell" />
      <text class="zone-entry__title hui-ellipsis">订阅的版块</text>
      <text class="zone-entry__more">快速进入</text>
      <view class="hui-icon is-sm zone-entry__arrow hui-icon--chevron-right" />
    </view>

    <view class="forum__header">
      <view class="search" :class="{ 'search--focus': focused === 'search' }">
        <view class="hui-icon is-sm search__icon hui-icon--search" />
        <input
          v-model="keywordInput"
          class="search__input"
          type="text"
          placeholder="搜索主题标题"
          placeholder-class="search__placeholder"
          confirm-type="search"
          @focus="focused = 'search'"
          @blur="focused = ''"
          @confirm="applySearch"
        />
        <view v-if="keywordInput" class="search__clear" hover-class="hui-press" @tap="clearSearch">
          <view class="hui-icon is-xs hui-icon--close" />
        </view>
        <view class="search__action" hover-class="hui-press" @tap="applySearch">搜索</view>
      </view>

      <scroll-view class="board-bar" scroll-x :show-scrollbar="false">
        <view class="board-bar__inner">
          <view
            class="hui-chip is-pill board-bar__item"
            :class="{ 'is-on': activeBoardId === '' }"
            hover-class="hui-press"
            @tap="selectBoard('')"
          >
            全部
          </view>
          <view
            v-for="board in boards"
            :key="board.id"
            class="hui-chip is-pill board-bar__item"
            :class="{ 'board-bar__item--child': board.depth > 0, 'is-on': activeBoardId === board.id }"
            hover-class="hui-press"
            @tap="selectBoard(board.id)"
          >
            {{ board.name }}
          </view>
        </view>
      </scroll-view>

      <topic-filter-bar class="forum__filter" :sort="sort" :essence-only="essenceOnly" @change="applyFilter" />
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      :empty-text="essenceOnly ? '这里还没有精华主题' : '该版块还没有主题'"
      :empty-hint="essenceOnly ? '取消「只看精华」看看全部主题' : '换个版块看看，或点击右下角发第一个主题'"
      @retry="reload"
    >
      <view class="list">
        <topic-card
          v-for="topic in items"
          :key="topic.id"
          :topic="topic"
          @open="openTopic"
        />
        <view v-if="loadingMore" class="list__hint">加载中…</view>
        <view v-else-if="finished && items.length" class="list__hint">没有更多了</view>
      </view>
    </state-block>

    <view class="fab" hover-class="hui-press-dark" @tap="toPost">
      <view class="hui-icon is-md is-inverse hui-icon--plus" />
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { flattenBoards, getBoardTree, listTopics, type FlatForumBoard, type ForumTopicSort } from '@/api/forum';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { navigateTo } from '@/utils/navigate';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { toastError } from '@/utils/ui';

const myId = computed(() => currentUserId());

const boardsLoaded = ref(false);
const boards = ref<FlatForumBoard[]>([]);
const keywordInput = ref('');
const keyword = ref('');
const activeBoardId = ref('');
const sort = ref<ForumTopicSort>('lastReply');
const essenceOnly = ref(false);
/** 只做视觉焦点态：小程序 input 伪类拿不到，用 focus/blur 记当前字段。 */
const focused = ref('');

const users = useUsersStore();

const { items, state, errorText, loadingMore, finished, load, loadMore } = usePagedList((pageIndex, pageSize) =>
  listTopics({
    pageIndex,
    pageSize,
    boardId: activeBoardId.value || undefined,
    keyword: keyword.value || undefined,
    sort: sort.value,
    // 服务端把 isEssence 缺省视为不筛选，取消勾选时不能传 false。
    isEssence: essenceOnly.value ? true : undefined,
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

function applyFilter(value: { sort: ForumTopicSort; essenceOnly: boolean }): void {
  if (value.sort === sort.value && value.essenceOnly === essenceOnly.value) {
    return;
  }

  sort.value = value.sort;
  essenceOnly.value = value.essenceOnly;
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

function toBoards(): void {
  navigateTo('/pages/forum/boards');
}

function toSubscribes(): void {
  navigateTo('/pages/forum/subscribes');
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
    border-bottom: $hui-hairline;
  }

  /* 子组件根节点吃掉本页的左右留白 */
  &__filter {
    padding: 0 $hui-gap-page-x;
  }
}

/* 专区入口随页面滚走，不占用吸顶筛选条的高度 */
.zone-entry {
  display: flex;
  align-items: center;
  height: $hui-tap-height;
  margin: $hui-spacing-sm $hui-gap-page-x 0;
  padding: 0 $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-base;

  &__icon {
    margin-right: $hui-spacing-sm;
  }

  &__title {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__more {
    margin-right: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__arrow {
    opacity: 0.4;
  }
}

.search {
  display: flex;
  align-items: center;
  height: $hui-tap-height;
  margin: 0 $hui-gap-page-x;
  padding: 0 $hui-spacing-sm;
  background: $hui-bg-color-page;
  border: 2rpx solid transparent;
  border-radius: $hui-radius-pill;

  &--focus {
    background: $hui-bg-color;
    border-color: $hui-color-primary-border;
  }

  &__icon {
    margin-right: $hui-spacing-xs;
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

  &__clear {
    display: flex;
    align-items: center;
    justify-content: center;
    width: $hui-tap-height;
    height: 100%;
  }

  &__action {
    display: flex;
    align-items: center;
    height: 100%;
    padding: 0 0 0 $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary-text;
    border-left: $hui-hairline;
  }
}

.board-bar {
  margin-top: $hui-spacing-sm;
  white-space: nowrap;

  &__inner {
    display: inline-flex;
    padding: 0 $hui-gap-page-x;
  }

  &__item {
    flex-shrink: 0;
    height: $hui-tap-height;
    margin-right: $hui-spacing-sm;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;

    &--child:not(.is-on) {
      color: $hui-text-color-secondary;
      background: transparent;
    }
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
  color: $hui-text-color-inverse;
  background: $hui-color-primary;
  border-radius: 50%;
  box-shadow: $hui-shadow-fab;
}
</style>
