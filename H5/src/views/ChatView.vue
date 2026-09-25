<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { showToast } from 'vant';

import * as chatApi from '@/api/modules/chat';
import * as socialApi from '@/api/modules/social';
import StateBlock from '@/components/StateBlock.vue';
import type { ChatRoomDto, ChatSessionDto } from '@/types/chat';
import type { FriendDto } from '@/types/social';

const router = useRouter();
const activeTab = ref(0);
const sessions = ref<ChatSessionDto[]>([]);
const friends = ref<FriendDto[]>([]);
const rooms = ref<ChatRoomDto[]>([]);
const loading = ref(true);
const failed = ref(false);
const busy = ref(false);
const groupPopup = ref(false);
const groupName = ref('');
const groupMembers = ref<string[]>([]);
const roomLoading = ref(false);
const roomFinished = ref(false);
let roomPageIndex = 0;

const empty = computed(() => {
  if (activeTab.value === 0) return sessions.value.length === 0;
  if (activeTab.value === 1) return friends.value.length === 0;
  return rooms.value.length === 0;
});

function friendName(friend: FriendDto): string {
  return friend.remark || friend.nickname || friend.name || friend.account;
}

function sessionName(session: ChatSessionDto): string {
  return session.name || (session.type === 'private' ? '私聊' : '群聊');
}

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    [sessions.value, friends.value] = await Promise.all([
      chatApi.getSessions(),
      socialApi.getFriends(),
    ]);
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function openPrivate(friend: FriendDto) {
  if (busy.value) return;
  busy.value = true;
  try {
    const sessionId = await chatApi.createPrivate(friend.userId);
    await router.push({ name: 'chat-detail', params: { sessionId } });
  } finally {
    busy.value = false;
  }
}

async function createGroup() {
  const name = groupName.value.trim();
  if (!name) {
    showToast('请输入群聊名称');
    return;
  }
  if (!groupMembers.value.length) {
    showToast('至少选择一个联系人');
    return;
  }

  busy.value = true;
  try {
    const sessionId = await chatApi.createGroup(name, groupMembers.value);
    groupPopup.value = false;
    groupName.value = '';
    groupMembers.value = [];
    await router.push({ name: 'chat-detail', params: { sessionId } });
  } finally {
    busy.value = false;
  }
}

async function loadRooms(reset = false) {
  if (roomLoading.value || (!reset && roomFinished.value)) return;
  if (reset) {
    rooms.value = [];
    roomPageIndex = 0;
    roomFinished.value = false;
  }

  roomLoading.value = true;
  try {
    const result = await chatApi.getRooms(roomPageIndex + 1, 20);
    rooms.value.push(...result.items);
    roomPageIndex = result.pageIndex;
    roomFinished.value = rooms.value.length >= result.totalCount;
  } finally {
    roomLoading.value = false;
  }
}

async function enterRoom(room: ChatRoomDto) {
  if (busy.value) return;
  busy.value = true;
  try {
    await chatApi.joinRoom(room.id);
    await router.push({ name: 'chat-detail', params: { sessionId: room.id } });
  } finally {
    busy.value = false;
  }
}

watch(activeTab, (tab) => {
  if (tab === 2 && rooms.value.length === 0) void loadRooms(true);
});

onMounted(load);
</script>

<template>
  <div class="chat-page">
    <van-nav-bar title="消息" fixed placeholder>
      <template #right>
        <van-icon name="friends-o" size="20" @click="groupPopup = true" />
      </template>
    </van-nav-bar>

    <van-tabs v-model:active="activeTab" shrink>
      <van-tab title="会话" />
      <van-tab title="联系人" />
      <van-tab title="聊天室" />
    </van-tabs>

    <StateBlock
      :loading="loading"
      :error="failed"
      :empty="!loading && !failed && empty"
      :empty-text="activeTab === 0 ? '还没有会话' : activeTab === 1 ? '还没有联系人' : '暂无公开聊天室'"
      @retry="load"
    >
      <div v-if="activeTab === 0" class="chat-list">
        <button
          v-for="session in sessions"
          :key="session.id"
          type="button"
          class="chat-row"
          @click="router.push({ name: 'chat-detail', params: { sessionId: session.id } })"
        >
          <van-image v-if="session.avatar" round width="44" height="44" :src="session.avatar" />
          <span v-else class="chat-avatar">{{ sessionName(session).slice(0, 1) }}</span>
          <span class="chat-main">
            <span class="chat-name">{{ sessionName(session) }}</span>
            <span class="chat-preview">{{ session.lastMessage?.content || '暂无消息' }}</span>
          </span>
          <span class="chat-side">
            <van-badge v-if="session.unreadCount" :content="session.unreadCount" max="99" />
            <span v-if="session.type !== 'private'" class="chat-count">{{ session.onlineCount }}/{{ session.memberCount }}</span>
          </span>
        </button>
      </div>

      <div v-else-if="activeTab === 1" class="chat-list">
        <button
          v-for="friend in friends"
          :key="friend.userId"
          type="button"
          class="chat-row"
          :disabled="busy"
          @click="openPrivate(friend)"
        >
          <van-image v-if="friend.avatar" round width="44" height="44" :src="friend.avatar" />
          <span v-else class="chat-avatar">{{ friendName(friend).slice(0, 1) }}</span>
          <span class="chat-main">
            <span class="chat-name">{{ friendName(friend) }}</span>
            <span class="chat-preview">@{{ friend.account }}</span>
          </span>
        </button>
      </div>

      <div v-else class="chat-list">
        <button
          v-for="room in rooms"
          :key="room.id"
          type="button"
          class="chat-row"
          :disabled="busy"
          @click="enterRoom(room)"
        >
          <van-image v-if="room.avatar" round width="44" height="44" :src="room.avatar" />
          <span v-else class="chat-avatar">{{ room.name.slice(0, 1) }}</span>
          <span class="chat-main">
            <span class="chat-name">{{ room.name }}</span>
            <span class="chat-preview">{{ room.description || '公开聊天室' }}</span>
          </span>
          <span class="chat-count">{{ room.onlineCount }}/{{ room.memberCount }}</span>
        </button>
        <van-button
          v-if="rooms.length && !roomFinished"
          block
          plain
          size="small"
          :loading="roomLoading"
          class="room-more"
          @click="loadRooms()"
        >
          加载更多
        </van-button>
      </div>
    </StateBlock>

    <van-popup v-model:show="groupPopup" position="bottom" round :style="{ height: '72%' }">
      <div class="group-panel">
        <div class="group-head">
          <b>创建群聊</b>
          <van-button size="small" type="primary" :loading="busy" @click="createGroup">创建</van-button>
        </div>
        <van-field v-model="groupName" maxlength="40" label="群名称" placeholder="请输入群聊名称" />
        <div class="group-title">选择联系人</div>
        <van-checkbox-group v-model="groupMembers">
          <van-cell-group inset>
            <van-cell
              v-for="friend in friends"
              :key="friend.userId"
              clickable
              :title="friendName(friend)"
              :label="`@${friend.account}`"
              @click="groupMembers.includes(friend.userId)
                ? groupMembers = groupMembers.filter((id) => id !== friend.userId)
                : groupMembers.push(friend.userId)"
            >
              <template #right-icon>
                <van-checkbox :name="friend.userId" @click.stop />
              </template>
            </van-cell>
          </van-cell-group>
        </van-checkbox-group>
      </div>
    </van-popup>
  </div>
</template>

<style scoped>
.chat-page {
  min-height: 100%;
  padding-bottom: var(--h5-gap-lg);
  background: var(--h5-bg);
}

.chat-page :deep(.van-tabs__wrap) {
  margin-top: var(--h5-gap-xs);
}

.chat-list {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  overflow: hidden;
  background: var(--h5-card);
  border-radius: var(--h5-radius-card);
}

.chat-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  width: 100%;
  min-height: 64px;
  padding: 10px var(--h5-gap-md);
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
}

.chat-row + .chat-row {
  border-top: 1px solid var(--h5-hairline);
}

.chat-row:active {
  background: var(--h5-fill);
}

.chat-avatar {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--h5-primary-soft);
  color: var(--h5-primary);
  font-weight: 600;
}

.chat-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.chat-name {
  overflow: hidden;
  color: var(--h5-text);
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chat-preview {
  overflow: hidden;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chat-side {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: flex-end;
  gap: var(--h5-gap-xs);
}

.chat-count {
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.group-panel {
  height: 100%;
  padding: var(--h5-gap-lg) 0 var(--h5-gap-xl);
  overflow-y: auto;
}

.group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 var(--h5-gap-lg) var(--h5-gap-md);
  font-size: 17px;
}

.group-title {
  padding: var(--h5-gap-lg) var(--h5-gap-lg) var(--h5-gap-sm);
  color: var(--h5-text-tertiary);
  font-size: 13px;
}

.room-more {
  width: calc(100% - var(--h5-gap-lg) * 2);
  margin: var(--h5-gap-md) var(--h5-gap-lg);
}
</style>
