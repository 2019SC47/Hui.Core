<template>
  <view class="rooms">
    <view class="rooms__bar">
      <view class="rooms__create" hover-class="hui-press" @tap="toCreate">
        <view class="hui-icon is-xs rooms__create-icon hui-icon--plus" />
        <text>创建聊天室</text>
      </view>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="暂无公开聊天室"
      empty-hint="公开聊天室会在这里出现，也可以自己创建一个"
      @retry="reload"
    >
      <view class="rooms__list">
        <view v-for="room in items" :key="room.id" class="card">
          <view class="card__line">
            <text class="card__name hui-ellipsis">{{ room.name }}</text>
            <text v-if="joinedIds.includes(room.id)" class="card__tag hui-chip is-accent">已加入</text>
          </view>
          <text class="card__desc hui-clamp-2">{{ room.description || '公开聊天室' }}</text>
          <view class="card__foot">
            <text class="card__stat">在线 {{ room.onlineCount }} · 成员 {{ room.memberCount }}</text>
            <view
              class="card__action"
              :class="{
                'card__action--joined': isJoined(room.id),
                'card__action--busy': busyId === room.id,
              }"
              hover-class="hui-press-dark"
              @tap="enter(room)"
            >
              {{ busyId === room.id ? '处理中…' : isJoined(room.id) ? '进入' : '进入并加入' }}
            </view>
          </view>
        </view>

        <view v-if="loadingMore" class="rooms__hint">加载中…</view>
        <view v-else-if="finished && items.length" class="rooms__hint">没有更多了</view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { CHAT_SESSION_TYPE, joinRoom, listRooms, listSessions, type ChatRoom } from '@/api/chat';
import { usePagedList } from '@/composables/use-paged-list';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { toastError } from '@/utils/ui';

const joinedIds = ref<string[]>([]);
const busyId = ref('');

const { items, state, errorText, loadingMore, finished, load, loadMore } = usePagedList((pageIndex, pageSize) =>
  listRooms(pageIndex, pageSize)
);

function isJoined(sessionId: string): boolean {
  return joinedIds.value.includes(sessionId);
}

/** 是否已加入只比对一次会话列表，不逐条向服务端确认。 */
async function refreshJoined(): Promise<void> {
  try {
    const sessions = await listSessions();
    joinedIds.value = sessions
      .filter((session) => session.type === CHAT_SESSION_TYPE.room)
      .map((session) => session.id);
  } catch {
    /* 会话列表失败只影响「已加入」标记，不阻塞广场浏览 */
  }
}

async function reload(): Promise<void> {
  await Promise.all([load(true).catch(() => undefined), refreshJoined()]);
}

async function enter(room: ChatRoom): Promise<void> {
  if (busyId.value) {
    return;
  }

  busyId.value = room.id;
  try {
    if (!isJoined(room.id)) {
      await joinRoom(room.id);
      if (!joinedIds.value.includes(room.id)) {
        joinedIds.value = [...joinedIds.value, room.id];
      }
    }
    navigateTo(`/pages/chat/detail?sessionId=${room.id}&name=${encodeURIComponent(room.name)}`);
  } catch (error) {
    toastError(error, '进入聊天室失败');
  } finally {
    busyId.value = '';
  }
}

function toCreate(): void {
  navigateTo('/pages/chat/room-create');
}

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
  void loadMore();
});
</script>

<style lang="scss" scoped>
.rooms {
  min-height: 100vh;
  padding-bottom: $hui-spacing-base;
  background: $hui-bg-color-page;

  &__bar {
    display: flex;
    justify-content: flex-end;
    padding: $hui-spacing-xs $hui-gap-page-x;
  }

  &__create {
    display: flex;
    align-items: center;
    min-height: $hui-tap-height;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary-text;
    background: $hui-color-primary-light;
    border-radius: $hui-radius-pill;

    text {
      margin-left: $hui-spacing-xs;
    }
  }

  &__list {
    padding: 0 $hui-gap-page-x;
  }

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}

.card {
  padding: $hui-spacing-base;
  margin-top: $hui-spacing-sm;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;

  &__line {
    display: flex;
    align-items: center;
  }

  &__name {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__tag {
    flex-shrink: 0;
    margin-left: $hui-spacing-xs;
  }

  &__desc {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }

  &__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: $hui-spacing-sm;
    padding-top: $hui-spacing-sm;
    border-top: $hui-hairline;
  }

  &__stat {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__action {
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 200rpx;
    height: $hui-tap-height;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border: 2rpx solid transparent;
    border-radius: $hui-radius-pill;

    /* 已在会话里的聊天室只需继续看，主操作让给「进入并加入」 */
    &--joined {
      font-weight: $hui-font-weight-regular;
      color: $hui-color-primary-text;
      background: $hui-color-primary-light;
      border-color: $hui-color-primary-border;
    }

    &--busy {
      color: $hui-text-color-inverse;
      background: $hui-color-primary-dark;
    }

    &--busy#{&}--joined {
      color: $hui-text-color-secondary;
      background: $hui-bg-color-subtle;
      border-color: transparent;
    }
  }
}
</style>
