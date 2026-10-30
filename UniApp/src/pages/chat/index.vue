<template>
  <view class="chat">
    <view class="chat__tabs">
      <view
        v-for="(item, index) in tabs"
        :key="item"
        class="chat__tab"
        :class="{ 'chat__tab--active': activeTab === index }"
        hover-class="hui-press"
        @tap="switchTab(index)"
      >
        {{ item }}
      </view>
    </view>

    <view v-if="activeTab === 0" class="chat__toolbar">
      <view class="chat__action" hover-class="hui-press" @tap="toRooms">
        <view class="hui-icon is-xs chat__action-icon hui-icon--hot" />
        <text>聊天室广场</text>
      </view>
      <view class="chat__action" hover-class="hui-press" @tap="toCreateGroup">
        <view class="hui-icon is-xs chat__action-icon hui-icon--users" />
        <text>创建群聊</text>
      </view>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      :empty-text="emptyText"
      :empty-hint="activeTab === 0 ? '到联系人页选一位好友，即可发起私聊' : activeTab === 1 ? '先去社区认识一些人，这里才会有联系人' : '公开聊天室会陆续开放，稍后再来看看'"
      @retry="loadCurrent"
    >
      <view v-if="activeTab === 0" class="list">
        <view
          v-for="session in sessions"
          :key="session.id"
          class="row"
          hover-class="hui-press"
          @tap="openSession(session.id, sessionName(session))"
        >
          <view class="avatar">{{ sessionName(session).slice(0, 1) }}</view>
          <view class="row__main">
            <view class="row__line">
              <text class="row__name">{{ sessionName(session) }}</text>
              <text v-if="session.unreadCount" class="badge">{{ session.unreadCount > 99 ? '99+' : session.unreadCount }}</text>
            </view>
            <view class="row__line row__line--sub">
              <text class="row__preview">{{ preview(session) }}</text>
              <text v-if="session.type !== 'private'" class="room-count hui-chip is-pill">{{ session.onlineCount }}/{{ session.memberCount }}</text>
            </view>
          </view>
        </view>
      </view>

      <view v-else-if="activeTab === 1" class="list">
        <view
          v-for="friend in friends"
          :key="friend.userId"
          class="row"
          hover-class="hui-press"
          @tap="openPrivate(friend)"
        >
          <user-avatar :user-id="friend.userId" :size="72" />
          <view class="row__main">
            <text class="row__name">{{ friendName(friend) }}</text>
            <text class="row__preview">@{{ friend.account }}</text>
          </view>
        </view>
      </view>

      <view v-else class="list">
        <view v-for="room in rooms" :key="room.id" class="row" hover-class="hui-press" @tap="openRoom(room)">
          <view class="avatar">{{ room.name.slice(0, 1) }}</view>
          <view class="row__main">
            <view class="row__line">
              <text class="row__name">{{ room.name }}</text>
              <text class="room-count hui-chip is-pill">{{ room.onlineCount }}/{{ room.memberCount }}</text>
            </view>
            <text class="row__preview">{{ room.description || '公开聊天室' }}</text>
          </view>
        </view>
        <view v-if="rooms.length && !roomsFinished" class="load-more" hover-class="hui-press" @tap="loadMoreRoomsByTap">
          <text class="load-more__text">{{ roomsLoading ? '加载中…' : '加载更多' }}</text>
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onHide, onPullDownRefresh, onShow } from '@dcloudio/uni-app';
import { createPrivate, joinRoom, listRooms, listSessions, type ChatRoom, type ChatSession } from '@/api/chat';
import { listFriends, type Friend } from '@/api/social';
import { useChatHub } from '@/composables/use-chat-hub';
import { messagePreviewText } from '@/utils/chat-message';
import { requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { toastError } from '@/utils/ui';

const tabs = ['会话', '联系人', '聊天室'];
const activeTab = ref(0);
const sessions = ref<ChatSession[]>([]);
const friends = ref<Friend[]>([]);
const rooms = ref<ChatRoom[]>([]);
const state = ref<'loading' | 'ready' | 'empty' | 'error'>('loading');
const errorText = ref('加载失败');
const busy = ref(false);
const roomsLoading = ref(false);
const roomsFinished = ref(false);
let roomPageIndex = 0;

const emptyText = computed(() => activeTab.value === 0 ? '还没有会话' : activeTab.value === 1 ? '还没有联系人' : '暂无公开聊天室');

function sessionName(session: ChatSession): string {
  return session.name || (session.type === 'private' ? '私聊' : '群聊');
}

function preview(session: ChatSession): string {
  const message = session.lastMessage;
  if (!message) return '暂无消息';
  return messagePreviewText(message);
}

function friendName(friend: Friend): string {
  return friend.remark || friend.nickname || friend.name || friend.account;
}

async function loadSessionsAndFriends(): Promise<void> {
  const [sessionRows, friendRows] = await Promise.all([listSessions(), listFriends()]);
  sessions.value = sessionRows;
  friends.value = friendRows;
}

async function loadRoomsFirst(): Promise<void> {
  rooms.value = [];
  roomPageIndex = 0;
  roomsFinished.value = false;
  await loadMoreRooms();
}

async function loadMoreRooms(): Promise<void> {
  if (roomsLoading.value || roomsFinished.value) return;
  roomsLoading.value = true;
  try {
    const result = await listRooms(roomPageIndex + 1, 20);
    rooms.value.push(...result.items);
    roomPageIndex = result.pageIndex;
    roomsFinished.value = rooms.value.length >= result.totalCount;
  } finally {
    roomsLoading.value = false;
  }
}

/** 手动加载更多失败要给出提示；首次进入仍由 loadCurrent 把失败落到错误态。 */
function loadMoreRoomsByTap(): void {
  void loadMoreRooms().catch(toastError);
}

async function loadCurrent(): Promise<void> {
  state.value = 'loading';
  try {
    if (activeTab.value === 2) await loadRoomsFirst();
    else await loadSessionsAndFriends();
    const count = activeTab.value === 0 ? sessions.value.length : activeTab.value === 1 ? friends.value.length : rooms.value.length;
    state.value = count ? 'ready' : 'empty';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

async function switchTab(index: number): Promise<void> {
  if (activeTab.value === index) return;
  activeTab.value = index;
  await loadCurrent();
}

function openSession(sessionId: string, name?: string): void {
  // 名字随跳转带上，聊天页顶部不用再为标题多发一次会话请求
  const query = `sessionId=${sessionId}${name ? `&name=${encodeURIComponent(name)}` : ''}`;
  navigateTo(`/pages/chat/detail?${query}`);
}

async function openPrivate(friend: Friend): Promise<void> {
  if (busy.value) return;
  busy.value = true;
  try {
    const sessionId = await createPrivate(friend.userId);
    openSession(sessionId, friendName(friend));
  } catch (error) {
    toastError(error, '打开私聊失败');
  } finally {
    busy.value = false;
  }
}

async function openRoom(room: ChatRoom): Promise<void> {
  if (busy.value) return;
  busy.value = true;
  try {
    await joinRoom(room.id);
    openSession(room.id, room.name);
  } catch (error) {
    toastError(error, '加入聊天室失败');
  } finally {
    busy.value = false;
  }
}

function toCreateGroup(): void {
  navigateTo('/pages/chat/group');
}

function toRooms(): void {
  navigateTo('/pages/chat/rooms');
}

/** 任意成员会话来消息时 Core 推 SessionChanged，这里静默重拉会话列表刷新未读与排序，不进具体会话组。 */
const hub = useChatHub({
  onSessionChanged: () => {
    void listSessions().then(
      (list) => {
        sessions.value = list;
      },
      () => undefined
    );
  },
});

onShow(() => {
  if (!requireLogin()) {
    hubStop();
    return;
  }
  void loadCurrent();
  void hub.listen();
});

// 详情页会在同一个页面栈里再开一条连接，列表页隐藏时先断开，避免两条连接叠加
function hubStop(): void {
  void hub.stop();
}

onHide(() => {
  hubStop();
});

onPullDownRefresh(async () => {
  await loadCurrent();
  uni.stopPullDownRefresh();
});
</script>

<style lang="scss" scoped>
.chat {
  min-height: 100vh;
  padding-bottom: $hui-spacing-base;
  background: $hui-bg-color-page;

  &__tabs {
    display: flex;
    align-items: stretch;
    height: $hui-header-height;
    padding: 0 $hui-gap-page-x;
    background: $hui-bg-color;
    border-bottom: $hui-hairline;
  }

  &__toolbar {
    display: flex;
    justify-content: flex-end;
    padding: $hui-spacing-xs $hui-gap-page-x;
  }

  &__action {
    display: flex;
    align-items: center;
    min-height: $hui-tap-height;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary-text;
    background: $hui-color-primary-light;
    border-radius: $hui-radius-pill;

    & + & {
      margin-left: $hui-spacing-sm;
    }

    text {
      margin-left: $hui-spacing-xs;
    }
  }
}

.chat__tab {
  display: flex;
  align-items: center;
  margin-right: $hui-spacing-base;
  font-size: $hui-font-size-base;
  color: $hui-text-color-secondary;
  border-bottom: 4rpx solid transparent;

  &--active {
    font-weight: $hui-font-weight-semibold;
    color: $hui-color-primary-text;
    border-bottom-color: $hui-color-primary;
  }
}

.list {
  margin: 0 $hui-gap-page-x;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;
}

.row {
  display: flex;
  align-items: center;
  min-height: calc(#{$hui-tap-height} + #{$hui-spacing-sm} * 2);
  padding: 0 $hui-spacing-base;

  & + & .row__main {
    border-top: $hui-hairline;
  }

  &__main {
    flex: 1;
    min-width: 0;
    padding: $hui-spacing-sm 0;
    margin-left: $hui-spacing-sm;
  }

  &__line {
    display: flex;
    align-items: center;
    justify-content: space-between;

    & + & {
      margin-top: $hui-spacing-xs;
    }
  }

  &__name {
    flex-shrink: 1;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__preview {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }
}

.avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 88rpx;
  height: 88rpx;
  border-radius: 50%;
  background: $hui-color-primary-light;
  font-size: $hui-font-size-md;
  font-weight: $hui-font-weight-semibold;
  color: $hui-color-primary-text;
}

.badge {
  flex-shrink: 0;
  min-width: $hui-badge-height;
  height: $hui-badge-height;
  margin-left: $hui-spacing-xs;
  padding: 0 $hui-spacing-xs;
  font-size: $hui-font-size-xs;
  line-height: $hui-badge-height;
  text-align: center;
  color: $hui-text-color-inverse;
  background: $hui-color-danger;
  border-radius: $hui-radius-pill;
}

.room-count {
  flex-shrink: 0;
  margin-left: $hui-spacing-xs;
}

.load-more {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: $hui-tap-height;
  border-top: $hui-hairline;

  &__text {
    padding: $hui-spacing-xs $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary-text;
    background: $hui-color-primary-light;
    border-radius: $hui-radius-pill;
  }
}
</style>
