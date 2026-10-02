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
import { formatTime } from '@/utils/format';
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
    <header class="page-head chat-head">
      <h1 class="page-title">消息</h1>
      <button type="button" class="chat-create" @click="groupPopup = true">建群</button>
    </header>

    <van-tabs v-model:active="activeTab" shrink>
      <van-tab title="会话" />
      <van-tab title="联系人" />
      <van-tab title="聊天室" />
    </van-tabs>

    <div v-if="activeTab === 2" class="room-bar">
      <span class="room-bar-tip">发现公开聊天室，或自己创建一个</span>
      <van-button size="small" plain @click="roomPopup = true">创建聊天室</van-button>
    </div>

    <StateBlock
      :loading="loading"
      :error="failed"
      :empty="!loading && !failed && empty"
      :empty-text="activeTab === 0 ? '还没有会话' : activeTab === 1 ? '还没有联系人' : '暂无公开聊天室'"
      @retry="load"
    >
      <div v-if="activeTab === 0" class="row-list chat-rows">
        <button
          v-for="session in sessions"
          :key="session.id"
          type="button"
          class="row"
          @click="router.push({ name: 'chat-detail', params: { sessionId: session.id } })"
        >
          <van-image
            v-if="session.avatar"
            class="row__avatar"
            round
            width="40"
            height="40"
            fit="cover"
            :src="session.avatar"
          />
          <span v-else class="row__avatar avatar-fb">{{ sessionName(session).slice(0, 1) }}</span>
          <div class="row__main">
            <p class="row__title">{{ sessionName(session) }}</p>
            <p class="row__desc">{{ messagePreview(session.lastMessage) || '暂无消息' }}</p>
          </div>
          <div class="row__aside">
            <span v-if="session.lastMessage" class="num">{{ formatTime(session.lastMessage.createdAt) }}</span>
            <van-badge v-if="session.unreadCount" :content="session.unreadCount" max="99" />
            <span v-if="session.isTop || session.isMuted" class="chat-marks">
              <span v-if="session.isTop" class="chip chat-mark">置顶</span>
              <span v-if="session.isMuted" class="chip chat-mark">免打扰</span>
            </span>
            <span v-if="session.type !== 'private'" class="chat-count">{{ session.onlineCount }}/{{ session.memberCount }} 在线</span>
          </div>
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
              class="row"
              :disabled="busy"
              @click="openPrivate(friend)"
            >
              <van-image
                v-if="friend.avatar"
                class="row__avatar"
                round
                width="40"
                height="40"
                fit="cover"
                :src="friend.avatar"
              />
              <span v-else class="row__avatar avatar-fb">{{ friendName(friend).slice(0, 1) }}</span>
              <div class="row__main">
                <p class="row__title">{{ friendName(friend) }}</p>
                <p class="row__desc">@{{ friend.account }}</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </button>
          </div>
        </van-index-bar>
      </div>

      <div v-else class="row-list chat-rows">
        <button
          v-for="room in rooms"
          :key="room.id"
          type="button"
          class="row"
          :disabled="busy"
          @click="enterRoom(room)"
        >
          <van-image
            v-if="room.avatar"
            class="row__avatar"
            round
            width="40"
            height="40"
            fit="cover"
            :src="room.avatar"
          />
          <span v-else class="row__avatar avatar-fb">{{ room.name.slice(0, 1) }}</span>
          <div class="row__main">
            <p class="row__title">{{ room.name }}</p>
            <p class="row__desc">{{ room.description || '公开聊天室' }}</p>
          </div>
          <div class="row__aside">
            <span class="chat-count">{{ room.onlineCount }}/{{ room.memberCount }} 在线</span>
          </div>
        </button>
      </div>

      <div v-if="activeTab === 2 && rooms.length && !roomFinished" class="room-more">
        <van-button block plain :loading="roomLoading" @click="loadRooms()">加载更多</van-button>
      </div>
    </StateBlock>

    <van-popup v-model:show="groupPopup" position="bottom" round safe-area-inset-bottom :style="{ height: '72%' }">
      <div class="group-panel">
        <div class="panel-head">
          <b>创建群聊</b>
          <van-icon name="cross" class="panel-close" @click="groupPopup = false" />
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
        <div class="panel-actions">
          <van-button block round type="primary" :loading="busy" @click="createGroup">创建</van-button>
        </div>
      </div>
    </van-popup>

    <van-popup v-model:show="roomPopup" position="bottom" round safe-area-inset-bottom>
      <div class="room-panel">
        <div class="panel-head">
          <b>创建聊天室</b>
          <van-icon name="cross" class="panel-close" @click="roomPopup = false" />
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
        <div class="panel-actions panel-actions--duo">
          <van-button block round @click="roomPopup = false">取消</van-button>
          <van-button block round type="primary" :loading="roomCreating" @click="createRoom">创建</van-button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<style scoped>
/* 本页是 tabbar 页：底部必须留出一个 tabbar 高度 + 安全区，最后一行才不会被压住 */
.chat-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

/* 页头与首页同构：页面标题 + 唯一的高强调主操作，不再用导航栏右侧图标暗示「建群」 */
.chat-head {
  align-items: center;
  padding: calc(env(safe-area-inset-top) + var(--h5-gap-lg)) var(--h5-gap-lg) var(--h5-gap-xs);
}

.chat-create {
  flex: none;
  padding: 9px var(--h5-gap-lg);
  border: 0;
  border-radius: var(--h5-radius-btn);
  background: var(--h5-primary);
  color: var(--h5-on-cover);
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
}

.chat-create:active {
  opacity: 0.88;
}

/* 会话与聊天室行：统一走全局 .row-list / .row 语汇，卡片 16px、行间 hairline */
.chat-rows {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
}

.row-list .row__aside {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: var(--h5-gap-xs);
}

.chat-marks {
  display: flex;
  gap: var(--h5-gap-xs);
}

/* 列表里的状态标记统一走中性描边，避免和未读角标抢注意力 */
.chat-mark {
  padding: 0 5px;
  border: 1px solid var(--h5-border);
  font-size: 10px;
  line-height: 16px;
}

.chat-count {
  line-height: 18px;
  white-space: nowrap;
}

/* 聊天室页签的说明行做成纯文字引导，高强调只留给页头的「建群」 */
.room-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--h5-gap-md);
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
}

.room-bar-tip {
  color: var(--h5-text-tertiary);
  font-size: 13px;
}

.room-more {
  padding: var(--h5-gap-md) var(--h5-gap-lg) 0;
}

/* ===== 底部面板（创建群聊 / 创建聊天室）===== */
.group-panel {
  height: 100%;
  padding: var(--h5-gap-lg) 0 var(--h5-gap-xl);
  overflow-y: auto;
}

.room-panel {
  padding: var(--h5-gap-lg) 0 var(--h5-gap-xl);
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 var(--h5-gap-lg) var(--h5-gap-md);
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
}

/* <b> 的 UA 样式固定 700，面板标题与 .section-head 同档，显式压回 600 */
.panel-head b {
  font-weight: 600;
}

.panel-close {
  padding: var(--h5-gap-xs);
  margin: calc(var(--h5-gap-xs) * -1);
  color: var(--h5-text-tertiary);
  font-size: 18px;
}

.group-title {
  padding: var(--h5-gap-lg) var(--h5-gap-lg) var(--h5-gap-sm);
  color: var(--h5-text-tertiary);
  font-size: 13px;
}

.panel-actions {
  padding: var(--h5-gap-lg) var(--h5-gap-lg) 0;
}

/* 取消在前、主要操作在后（UI 规范 §8） */
.panel-actions--duo {
  display: flex;
  gap: var(--h5-gap-md);
}

/* ===== 通讯录：索引栏贴右侧，分组锚点 + 通栏行 ===== */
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

/* 通栏行不吃卡片内缩进，左右仍按页面 16px 安全间距对齐 */
.contacts .row {
  padding-right: var(--h5-gap-lg);
  padding-left: var(--h5-gap-lg);
}
</style>
