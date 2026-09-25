<template>
  <view class="chat">
    <view class="chat__tabs">
      <text v-for="(item, index) in tabs" :key="item" class="chat__tab" :class="{ 'chat__tab--active': activeTab === index }" @tap="switchTab(index)">
        {{ item }}
      </text>
    </view>

    <view v-if="activeTab === 0" class="chat__toolbar">
      <text class="chat__action" @tap="toCreateGroup">创建群聊</text>
    </view>

    <state-block :state="state" :error-text="errorText" :empty-text="emptyText" @retry="loadCurrent">
      <view v-if="activeTab === 0" class="list">
        <view v-for="session in sessions" :key="session.id" class="row" @tap="openSession(session.id)">
          <view class="avatar">{{ sessionName(session).slice(0, 1) }}</view>
          <view class="row__main">
            <view class="row__line">
              <text class="row__name">{{ sessionName(session) }}</text>
              <text v-if="session.unreadCount" class="badge">{{ session.unreadCount > 99 ? '99+' : session.unreadCount }}</text>
            </view>
            <view class="row__line row__line--sub">
              <text class="row__preview">{{ preview(session) }}</text>
              <text v-if="session.type !== 'private'">{{ session.onlineCount }}/{{ session.memberCount }}</text>
            </view>
          </view>
        </view>
      </view>

      <view v-else-if="activeTab === 1" class="list">
        <view v-for="friend in friends" :key="friend.userId" class="row" @tap="openPrivate(friend)">
          <user-avatar :user-id="friend.userId" :size="72" />
          <view class="row__main">
            <text class="row__name">{{ friendName(friend) }}</text>
            <text class="row__preview">@{{ friend.account }}</text>
          </view>
        </view>
      </view>

      <view v-else class="list">
        <view v-for="room in rooms" :key="room.id" class="row" @tap="openRoom(room)">
          <view class="avatar">{{ room.name.slice(0, 1) }}</view>
          <view class="row__main">
            <view class="row__line">
              <text class="row__name">{{ room.name }}</text>
              <text class="room-count">{{ room.onlineCount }}/{{ room.memberCount }}</text>
            </view>
            <text class="row__preview">{{ room.description || '公开聊天室' }}</text>
          </view>
        </view>
        <view v-if="rooms.length && !roomsFinished" class="load-more" @tap="loadMoreRooms">
          <text>{{ roomsLoading ? '加载中…' : '加载更多' }}</text>
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app';
import { createPrivate, joinRoom, listRooms, listSessions, type ChatRoom, type ChatSession } from '@/api/chat';
import { listFriends, type Friend } from '@/api/social';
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
  if (message.messageType === 'image') return '[图片]';
  if (message.messageType === 'file') return '[文件]';
  return message.content || '';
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

function openSession(sessionId: string): void {
  navigateTo(`/pages/chat/detail?sessionId=${sessionId}`);
}

async function openPrivate(friend: Friend): Promise<void> {
  if (busy.value) return;
  busy.value = true;
  try {
    const sessionId = await createPrivate(friend.userId);
    openSession(sessionId);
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
    openSession(room.id);
  } catch (error) {
    toastError(error, '加入聊天室失败');
  } finally {
    busy.value = false;
  }
}

function toCreateGroup(): void {
  navigateTo('/pages/chat/group');
}

onShow(() => {
  if (!requireLogin()) return;
  void loadCurrent();
});

onPullDownRefresh(async () => {
  await loadCurrent();
  uni.stopPullDownRefresh();
});
</script>

<style lang="scss" scoped>
.chat { min-height: 100vh; background: $hui-bg-color-page; }
.chat__tabs { display: flex; height: 84rpx; padding: 0 $hui-spacing-base; background: $hui-bg-color; border-bottom: 2rpx solid $hui-border-color; }
.chat__tab { display: flex; align-items: center; margin-right: 44rpx; font-size: $hui-font-size-base; color: $hui-text-color-secondary; }
.chat__tab--active { color: $hui-color-primary; font-weight: 600; border-bottom: 4rpx solid $hui-color-primary; }
.chat__toolbar { display: flex; justify-content: flex-end; padding: 12rpx $hui-spacing-base; background: $hui-bg-color; }
.chat__action { padding: 8rpx 0; font-size: $hui-font-size-sm; color: $hui-color-primary; }
.list { background: $hui-bg-color; }
.row { display: flex; align-items: center; min-height: 116rpx; padding: $hui-spacing-sm $hui-spacing-base; border-bottom: 2rpx solid $hui-border-color; }
.avatar { width: 72rpx; height: 72rpx; display: flex; align-items: center; justify-content: center; flex-shrink: 0; border-radius: 50%; background: #eaf2ff; color: $hui-color-primary; font-weight: 600; }
.row__main { flex: 1; min-width: 0; margin-left: $hui-spacing-sm; }
.row__line { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.row__line--sub { margin-top: 8rpx; }
.row__name { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: $hui-font-size-base; color: $hui-text-color; }
.row__preview, .room-count { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 22rpx; color: $hui-text-color-placeholder; }
.badge { min-width: 32rpx; height: 32rpx; padding: 0 8rpx; border-radius: 16rpx; background: $hui-color-danger; color: #fff; font-size: 20rpx; line-height: 32rpx; text-align: center; }
.load-more { padding: 24rpx 0; text-align: center; font-size: $hui-font-size-sm; color: $hui-text-color-secondary; }
</style>
