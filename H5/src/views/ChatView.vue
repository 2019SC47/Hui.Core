<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { showToast } from 'vant';

import * as chatApi from '@/api/modules/chat';
import * as socialApi from '@/api/modules/social';
import StateBlock from '@/components/StateBlock.vue';
import { useChatHub } from '@/composables/useChatHub';
import type { ChatRoomDto, ChatSessionDto } from '@/types/chat';
import type { FriendDto } from '@/types/social';
import { byIndexName, indexKey } from '@/utils/pinyin';
import { messagePreview } from '@/utils/chat';
import { buildCreateRoomInput, isRoomNameValid } from '@/utils/chatRoom';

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
const roomPopup = ref(false);
const roomName = ref('');
const roomPublic = ref(true);
const roomCreating = ref(false);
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

/** 老项目通讯录结构：联系人按拼音首字母分组，索引栏 + 分组锚点 + 通栏行 */
const friendGroups = computed(() => {
  const groups = new Map<string, FriendDto[]>();
  const rows = [...friends.value].sort((a, b) => byIndexName(friendName(a), friendName(b)));
  for (const friend of rows) {
    const key = indexKey(friendName(friend));
    const bucket = groups.get(key);
    if (bucket) {
      bucket.push(friend);
    } else {
      groups.set(key, [friend]);
    }
  }
  // 索引栏字母顺序固定，非字母（数字、符号）统一排到最后
  return [...groups.entries()].sort(([left], [right]) => {
    if (left === '#' || right === '#') {
      return left === right ? 0 : left === '#' ? 1 : -1;
    }
    return left.localeCompare(right);
  });
});

const friendLetters = computed(() => friendGroups.value.map(([letter]) => letter));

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

async function createRoom() {
  if (roomCreating.value) return;
  if (!isRoomNameValid(roomName.value)) {
    showToast('请输入群名称（100 字以内）');
    return;
  }
  roomCreating.value = true;
  try {
    // 只送用户实际填写的字段（群名 + 是否公开），其余不暴露不提交
    const sessionId = await chatApi.createRoom(buildCreateRoomInput({ name: roomName.value, isPublic: roomPublic.value }));
    roomPopup.value = false;
    roomName.value = '';
    roomPublic.value = true;
    // 创建者已被服务端自动加入会话，直接进详情，不需要再 join
    await router.push({ name: 'chat-detail', params: { sessionId } });
  } finally {
    roomCreating.value = false;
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

// 任意会话来消息时 Core 推 SessionChanged，这里静默重拉会话列表刷新未读与排序
const hub = useChatHub({
  onSessionChanged: () => {
    void chatApi.getSessions().then((list) => {
      sessions.value = list;
    }, () => undefined);
  },
});

onMounted(() => {
  load();
  void hub.listen();
  document.addEventListener('visibilitychange', onVisibilityChange);
});

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange);
  void hub.stop();
});

/** 后台期间连接可能被系统回收：回前台即确保在线，并静默刷新会话列表的未读与排序 */
function onVisibilityChange() {
  if (document.visibilityState !== 'visible') return;
  void hub.resume();
  if (loading.value || failed.value) return;
  void chatApi.getSessions().then((list) => {
    sessions.value = list;
  }, () => undefined);
}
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

    <div v-if="activeTab === 2" class="room-create-bar">
      <span class="room-create-tip">发现公开聊天室，或自己创建一个</span>
      <van-button size="small" type="primary" plain @click="roomPopup = true">创建聊天室</van-button>
    </div>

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
            <span class="chat-preview">{{ messagePreview(session.lastMessage) || '暂无消息' }}</span>
          </span>
          <span class="chat-side">
            <van-badge v-if="session.unreadCount" :content="session.unreadCount" max="99" />
            <span v-if="session.isTop || session.isMuted" class="chat-marks">
              <span v-if="session.isTop" class="chip chat-mark">置顶</span>
              <span v-if="session.isMuted" class="chip chat-mark">免打扰</span>
            </span>
            <span v-if="session.type !== 'private'" class="chat-count">{{ session.onlineCount }}/{{ session.memberCount }}</span>
          </span>
        </button>
      </div>

      <div v-else-if="activeTab === 1" class="contacts">
        <van-index-bar :index-list="friendLetters" :sticky="false">
          <div v-for="[letter, group] in friendGroups" :key="letter" class="contacts-group">
            <van-index-anchor :index="letter" />
            <button
              v-for="friend in group"
              :key="friend.userId"
              type="button"
              class="contact-row"
              :disabled="busy"
              @click="openPrivate(friend)"
            >
              <van-image v-if="friend.avatar" round width="36" height="36" fit="cover" :src="friend.avatar" />
              <span v-else class="contact-avatar">{{ friendName(friend).slice(0, 1) }}</span>
              <span class="chat-main">
                <span class="contact-name">{{ friendName(friend) }}</span>
                <span class="chat-preview">@{{ friend.account }}</span>
              </span>
              <van-icon name="chat-o" class="contact-icon" />
            </button>
          </div>
        </van-index-bar>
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

    <van-popup v-model:show="roomPopup" position="bottom" round safe-area-inset-bottom>
      <div class="room-panel">
        <div class="room-head">
          <b>创建聊天室</b>
          <van-icon name="cross" @click="roomPopup = false" />
        </div>
        <van-field
          v-model="roomName"
          maxlength="100"
          label="群名称"
          placeholder="请输入聊天室名称"
        />
        <van-cell title="公开聊天室" label="公开后可在聊天室列表被发现并加入" center>
          <template #right-icon>
            <van-switch v-model="roomPublic" size="20" />
          </template>
        </van-cell>
        <div class="room-actions">
          <van-button block round type="primary" :loading="roomCreating" @click="createRoom">创建</van-button>
        </div>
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

.chat-marks {
  display: flex;
  gap: var(--h5-gap-xs);
}

/* 列表里的状态标记统一走中性描边，避免和未读红点抢注意力 */
.chat-mark {
  padding: 0 5px;
  border: 1px solid var(--h5-border);
  font-size: 10px;
  line-height: 16px;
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

.room-create-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--h5-gap-md);
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  padding: var(--h5-gap-sm) var(--h5-gap-md);
  background: var(--h5-card);
  border-radius: var(--h5-radius-card);
}

.room-create-tip {
  color: var(--h5-text-tertiary);
  font-size: 13px;
}

.room-panel {
  padding: var(--h5-gap-lg) 0 var(--h5-gap-xl);
}

.room-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 var(--h5-gap-lg) var(--h5-gap-md);
  font-size: 17px;
}

.room-actions {
  padding: var(--h5-gap-lg) var(--h5-gap-lg) 0;
}

/* 通讯录：索引栏贴右侧，分组锚点与通栏行都是白底无分隔线 */
.contacts {
  margin-top: var(--h5-gap-md);
  background: var(--h5-card);
}

.contacts :deep(.van-index-bar__index) {
  min-width: 20px;
  padding: 0 4px 0 6px;
  color: var(--h5-text-tertiary);
  font-size: 11px;
  line-height: 14px;
}

.contacts :deep(.van-index-bar__sidebar) {
  margin: var(--h5-gap-md) 0;
}

.contacts :deep(.van-index-anchor) {
  height: auto;
  padding: 7px 0 var(--h5-gap-xs) var(--h5-gap-lg);
  background: transparent;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  font-weight: 500;
  line-height: 16px;
}

.contacts-group {
  background: var(--h5-card);
}

.contact-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  width: 100%;
  min-height: 52px;
  padding: 8px var(--h5-gap-lg);
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
}

.contact-row:active {
  background: var(--h5-fill);
}

.contacts :deep(.van-image) {
  flex: none;
}

.contact-avatar {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--h5-primary-soft);
  color: var(--h5-primary);
  font-size: 15px;
  font-weight: 600;
}

.contact-name {
  overflow: hidden;
  color: var(--h5-text);
  font-size: 16px;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.contact-icon {
  flex: none;
  margin-left: auto;
  color: var(--van-gray-7);
  font-size: 18px;
}
</style>
