<template>
  <view class="boards">
    <view class="boards__cover">
      <text class="boards__cover-title">论坛专区</text>
      <text class="boards__cover-hint">专区下面是一个个具体版块，点卡片进去看大家在聊什么。</text>
    </view>

    <view class="boards__panel">
      <state-block
        :state="state"
        :error-text="errorText"
        empty-text="还没有开放的专区"
        empty-hint="稍后再来看看，或先回论坛随便逛逛"
        @retry="loadBoards"
      >
        <view v-for="group in groups" :key="group.id" class="group">
          <view class="group__head">
            <view class="group__bar" />
            <text class="group__name hui-ellipsis">{{ group.name }}</text>
            <text v-if="group.boards.length > 1" class="group__count">
              {{ group.topicCount }} 主题 · {{ group.replyCount }} 回复
            </text>
          </view>

          <view class="group__grid">
            <view
              v-for="board in group.boards"
              :key="board.id"
              class="cell"
              hover-class="hui-press"
              @tap="openBoard(board)"
            >
              <text class="cell__name hui-ellipsis">{{ board.name }}</text>
              <text class="cell__desc hui-clamp-2">{{ board.description || '还没有简介，进去看看大家在聊什么' }}</text>
              <text class="cell__count">{{ board.topicCount }} 主题 · {{ board.replyCount }} 回复</text>
              <text v-if="board.subscribed" class="cell__subscribed hui-chip is-pill is-accent">已订阅</text>
            </view>
          </view>
        </view>
      </state-block>

      <view v-if="state === 'empty'" class="boards__actions">
        <view class="boards__action" hover-class="hui-press" @tap="back">返回论坛</view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { getBoardTree, type ForumBoardTree } from '@/api/forum';
import type { ListState } from '@/composables/use-paged-list';
import { navigateBack, navigateTo } from '@/utils/navigate';

const tree = ref<ForumBoardTree[]>([]);
const state = ref<ListState>('loading');
const errorText = ref('加载失败');

/** 没有子版块的专区自身就是一张卡片，不能在导航页里直接消失。 */
const groups = computed(() =>
  tree.value.map((section) => {
    const boards = section.children.length ? section.children : [section];

    return {
      id: section.id,
      name: section.name,
      boards,
      topicCount: boards.reduce((total, board) => total + board.topicCount, 0),
      replyCount: boards.reduce((total, board) => total + board.replyCount, 0),
    };
  })
);

async function loadBoards(): Promise<void> {
  state.value = 'loading';

  try {
    const nodes = await getBoardTree();
    tree.value = nodes;
    state.value = nodes.length ? 'ready' : 'empty';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

function openBoard(board: ForumBoardTree): void {
  navigateTo(`/pages/forum/board?boardId=${board.id}&name=${encodeURIComponent(board.name)}`);
}

function back(): void {
  navigateBack();
}

onLoad(() => {
  void loadBoards();
});
</script>

<style lang="scss" scoped>
.boards {
  min-height: 100vh;
  padding-bottom: $hui-spacing-lg;
  background: $hui-bg-color-page;

  /* 封面带只承担层级起点，文字保持在浮起卡片之上不被遮住 */
  &__cover {
    padding: $hui-spacing-md $hui-gap-page-x $hui-spacing-xxl;
    background: $hui-color-primary;
  }

  &__cover-title {
    display: block;
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color-inverse;
  }

  &__cover-hint {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: rgba(255, 255, 255, 0.86);
  }

  &__panel {
    margin: -$hui-spacing-lg $hui-gap-page-x 0;
    padding: $hui-spacing-base;
    background: $hui-bg-color;
    border-radius: $hui-radius-lg;
    box-shadow: $hui-shadow-card;
  }

  &__actions {
    display: flex;
    justify-content: center;
    margin-top: $hui-spacing-sm;
  }

  &__action {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    padding: 0 $hui-spacing-xl;
    font-size: $hui-font-size-base;
    color: $hui-color-primary-text;
    background: $hui-bg-color;
    border: 2rpx solid $hui-color-primary-border;
    border-radius: $hui-radius-pill;
  }
}

.group {
  & + & {
    margin-top: $hui-spacing-base;
    padding-top: $hui-spacing-base;
    border-top: $hui-hairline;
  }

  &__head {
    display: flex;
    align-items: center;
  }

  &__bar {
    width: $hui-spacing-xs;
    height: $hui-spacing-md;
    margin-right: $hui-spacing-sm;
    background: $hui-color-primary;
    border-radius: $hui-radius-sm;
  }

  &__name {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__count {
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__grid {
    display: flex;
    flex-wrap: wrap;
    margin-top: $hui-spacing-sm;
  }
}

.cell {
  box-sizing: border-box;
  width: calc((100% - #{$hui-spacing-sm}) / 2);
  min-height: calc(#{$hui-tap-height} + #{$hui-spacing-base});
  margin-bottom: $hui-spacing-sm;
  padding: $hui-spacing-base;
  background: $hui-bg-color-page;
  border-radius: $hui-radius-base;

  &:nth-child(odd) {
    margin-right: $hui-spacing-sm;
  }

  &__name {
    display: block;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__desc {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }

  &__count {
    display: block;
    margin-top: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-color-primary-text;
  }

  &__subscribed {
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
  }
}
</style>
