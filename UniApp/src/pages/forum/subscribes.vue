<template>
  <view class="subs">
    <view class="subs__note">
      <view class="hui-icon is-xs subs__note-icon hui-icon--bell" />
      <text class="subs__note-text">
        订阅只影响这里的排序：最近订阅的版块排在最前，取消订阅不会删除版块内容，也不影响你继续进去浏览。
      </text>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="还没有订阅版块"
      empty-hint="去专区或版块详情页点「订阅版块」，就会出现在这里"
      @retry="loadAll"
    >
      <view class="list">
        <view v-for="board in boards" :key="board.id" class="row">
          <view class="row__main" hover-class="hui-press" @tap="openBoard(board)">
            <text class="row__name hui-ellipsis">{{ board.name }}</text>
            <text class="row__desc hui-clamp-2">{{ board.description || '还没有简介' }}</text>
            <view class="row__tags">
              <text class="hui-chip is-pill row__tag">{{ board.topicCount }} 主题</text>
              <text class="hui-chip is-pill row__tag">{{ board.replyCount }} 回复</text>
              <text v-if="board.todayPostCount" class="hui-chip is-pill is-accent row__tag">今日 {{ board.todayPostCount }}</text>
              <text v-if="board.lastReplyAt" class="hui-chip is-pill row__tag">{{ timeAgo(board.lastReplyAt) }}活跃</text>
            </view>
          </view>
          <view
            class="row__action"
            :class="{ 'row__action--busy': busyId === board.id }"
            hover-class="hui-press"
            @tap="unsubscribe(board)"
          >
            {{ busyId === board.id ? '处理中…' : '取消订阅' }}
          </view>
        </view>
      </view>
    </state-block>

    <view class="subs__foot">
      <view class="subs__browse" hover-class="hui-press" @tap="toBoards">去专区找版块</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app';
import { listSubscribedBoards, unsubscribeBoard, type ForumBoard } from '@/api/forum';
import type { ListState } from '@/composables/use-paged-list';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { timeAgo } from '@/utils/format';
import { showConfirm, showToast, toastError } from '@/utils/ui';

const boards = ref<ForumBoard[]>([]);
const state = ref<ListState>('loading');
const errorText = ref('加载失败');
const busyId = ref('');

async function loadAll(): Promise<void> {
  state.value = 'loading';
  try {
    const rows = await listSubscribedBoards();
    boards.value = rows;
    state.value = rows.length ? 'ready' : 'empty';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

function openBoard(board: ForumBoard): void {
  navigateTo(`/pages/forum/board?boardId=${board.id}&name=${encodeURIComponent(board.name)}`);
}

function toBoards(): void {
  navigateTo('/pages/forum/boards');
}

async function unsubscribe(board: ForumBoard): Promise<void> {
  if (busyId.value) {
    return;
  }
  if (!(await showConfirm(`取消订阅「${board.name}」后，可以随时再订阅回来。`, '取消订阅'))) {
    return;
  }

  busyId.value = board.id;
  try {
    await unsubscribeBoard(board.id);
    boards.value = boards.value.filter((row) => row.id !== board.id);
    state.value = boards.value.length ? 'ready' : 'empty';
    showToast('已取消订阅', 'success');
  } catch (error) {
    toastError(error, '操作失败');
  } finally {
    busyId.value = '';
  }
}

let loaded = false;

onShow(() => {
  if (!loaded) {
    loaded = true;
    if (!requireLogin()) {
      return;
    }
  }

  if (currentUserId()) {
    void loadAll();
  }
});

onPullDownRefresh(async () => {
  if (currentUserId()) {
    await loadAll();
  }
  uni.stopPullDownRefresh();
});
</script>

<style lang="scss" scoped>
.subs {
  min-height: 100vh;
  padding-bottom: $hui-spacing-lg;
  background: $hui-bg-color-page;

  &__note {
    display: flex;
    align-items: flex-start;
    padding: $hui-spacing-sm $hui-gap-page-x;
    background: $hui-color-primary-light;
  }

  &__note-icon {
    flex-shrink: 0;
    margin-top: 4rpx;
    margin-right: $hui-spacing-xs;
  }

  &__note-text {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-color-primary-text;
  }

  &__foot {
    display: flex;
    justify-content: center;
    margin-top: $hui-spacing-base;
    padding: 0 $hui-gap-page-x;
  }

  &__browse {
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

.list {
  margin-top: $hui-spacing-sm;
  background: $hui-bg-color;
}

.row {
  display: flex;
  align-items: center;
  padding: $hui-spacing-base $hui-gap-page-x;
  border-bottom: $hui-hairline;

  &:last-child {
    border-bottom: none;
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__name {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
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

  &__tags {
    display: flex;
    flex-wrap: wrap;
    margin-top: $hui-spacing-sm;
  }

  &__tag {
    margin: 0 $hui-spacing-xs $hui-spacing-xs 0;
  }

  &__action {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-control-height;
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
    background: $hui-bg-color-subtle;
    border-radius: $hui-radius-pill;

    &--busy {
      color: $hui-text-color-disabled;
    }
  }
}
</style>
