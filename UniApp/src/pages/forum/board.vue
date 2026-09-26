<template>
  <view class="board">
    <view class="board__cover" />

    <view class="board__head">
      <text class="board__name hui-ellipsis">{{ title || '版块' }}</text>
      <text v-if="description" class="board__desc hui-clamp-2">{{ description }}</text>

      <scroll-view v-if="chips.length > 1" class="sub-bar" scroll-x :show-scrollbar="false">
        <view class="sub-bar__inner">
          <view
            v-for="chip in chips"
            :key="chip.id"
            class="hui-chip is-pill sub-bar__item"
            :class="{ 'is-on': chip.id === boardId }"
            hover-class="hui-press"
            @tap="selectBoard(chip.id)"
          >
            {{ chip.name }}
          </view>
        </view>
      </scroll-view>

      <view v-if="hasSubBoards" class="board__option">
        <view class="board__option__text">
          <text class="board__option__label">包含子版块</text>
          <text class="board__option__hint">一起看下面的子版块，不用逐个进去翻</text>
        </view>
        <!-- switch 的 color 是组件属性，拿不到 SCSS 令牌，只能重复写一次强调色字面量 -->
        <switch :checked="includeChildren" color="#fb7299" @change="changeInclude" />
      </view>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="这个版块还没有主题"
      empty-hint="关掉「包含子版块」换个范围，或点右下角发第一个"
      @retry="reload"
    >
      <view class="list">
        <topic-card v-for="topic in items" :key="topic.id" :topic="topic" @open="openTopic" />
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
import { onLoad, onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { flattenBoards, getBoardTree, listTopics, type FlatForumBoard } from '@/api/forum';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { toastError } from '@/utils/ui';

const users = useUsersStore();

/** 入口版块：chip 条和「上级」判定都以它为基准，页面会话内不随选中项变化。 */
const rootBoardId = ref('');
const boardId = ref('');
const entryName = ref('');
const boards = ref<FlatForumBoard[]>([]);
const includeChildren = ref(true);

const { items, state, errorText, loadingMore, finished, load, loadMore } = usePagedList((pageIndex, pageSize) =>
  listTopics({
    pageIndex,
    pageSize,
    boardId: boardId.value,
    // 叶子版块带 includeChildren 服务端也只是多一个空条件，所以不必等版块树加载完再决定
    includeChildren: includeChildren.value || undefined,
  })
);

const currentBoard = computed(() => boards.value.find((board) => board.id === boardId.value) ?? null);
const title = computed(() => currentBoard.value?.name ?? entryName.value);
const description = computed(() => currentBoard.value?.description?.trim() ?? '');
const subBoards = computed(() => boards.value.filter((board) => board.parentId === rootBoardId.value));
const hasSubBoards = computed(() => boards.value.some((board) => board.parentId === boardId.value));

/** chip 固定在入口版块的子版块上：选中子版块后还能切回上级，不会走进死路。 */
const chips = computed(() => [
  { id: rootBoardId.value, name: '全部' },
  ...subBoards.value.map((board) => ({ id: board.id, name: board.name })),
]);

watch(title, (value) => {
  if (value) {
    uni.setNavigationBarTitle({ title: value });
  }
});

// 整页作者 ID 合并成一次批量查询，卡片只负责展示。
watch(items, (list) => users.ensure(list.map((topic) => topic.authorId)), { immediate: true });

/** 缺 boardId 时不能退化成全站列表，所以重载前先确认参数。 */
async function reload(): Promise<void> {
  if (!boardId.value) {
    return;
  }

  await load(true).catch(() => undefined);
}

function selectBoard(id: string): void {
  if (boardId.value === id) {
    return;
  }

  boardId.value = id;
  void reload();
}

/** uni 的类型声明覆盖不到 switch 的 change 事件，只能从 Event 上取 detail。 */
function changeInclude(event: Event): void {
  const switchEvent = event as unknown as { detail: { value: boolean } };
  includeChildren.value = switchEvent.detail.value;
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

onLoad((query) => {
  const id = query?.boardId ?? '';

  if (!id) {
    errorText.value = '版块信息不完整';
    state.value = 'error';
    return;
  }

  rootBoardId.value = id;
  boardId.value = id;
  entryName.value = query?.name ? decodeURIComponent(query.name) : '';

  getBoardTree()
    .then((tree) => {
      boards.value = flattenBoards(tree);
    })
    .catch(() => {
      /* 版块树只是标题、简介和子版块导航，失败时仍按入口参数看主题列表 */
    });
});

/** 发帖、回复之后回到版块要能看到最新内容。 */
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
.board {
  min-height: 100vh;
  background: $hui-bg-color-page;

  &__cover {
    height: 160rpx;
    background: $hui-color-primary;
  }

  &__head {
    margin: -$hui-spacing-md $hui-gap-page-x 0;
    padding: $hui-spacing-base;
    background: $hui-bg-color;
    border-radius: $hui-radius-lg;
    box-shadow: $hui-shadow-card;
  }

  &__name {
    display: block;
    font-size: $hui-font-size-xl;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__desc {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }

  &__option {
    display: flex;
    align-items: center;
    min-height: $hui-tap-height;
    margin-top: $hui-spacing-sm;
    padding-top: $hui-spacing-sm;
    border-top: $hui-hairline;

    &__text {
      flex: 1;
      min-width: 0;
      margin-right: $hui-spacing-sm;
    }

    &__label {
      display: block;
      font-size: $hui-font-size-base;
      font-weight: $hui-font-weight-medium;
      color: $hui-text-color;
    }

    &__hint {
      display: block;
      margin-top: 4rpx;
      font-size: $hui-font-size-xs;
      color: $hui-text-color-secondary;
    }
  }
}

.sub-bar {
  margin-top: $hui-spacing-sm;
  white-space: nowrap;

  &__inner {
    display: inline-flex;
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
  bottom: calc(80rpx + env(safe-area-inset-bottom));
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
