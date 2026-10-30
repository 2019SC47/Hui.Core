<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';

import * as chatApi from '@/api/modules/chat';
import * as socialApi from '@/api/modules/social';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import UserAvatar from '@/components/UserAvatar.vue';
import { clipboard } from '@/platform/desktop';
import { useChatStore } from '@/stores/chat';
import type { ContactGroupDto, FriendDto, FriendRequestDto, SocialUserDto } from '@/types/social';
import { formatDateTime } from '@/utils/format';

const route = useRoute();
const router = useRouter();
const chat = useChatStore();

type TabName = 'friends' | 'requests' | 'search';

const activeTab = ref<TabName>('friends');
const keyword = ref('');
const groupFilter = ref('');
const searchKeyword = ref('');
const requestMessage = ref('');
const sendingRequest = ref(false);

const friends = ref<FriendDto[]>([]);
const friendsLoading = ref(false);
const friendsError = ref('');

const groups = ref<ContactGroupDto[]>([]);

const received = ref<FriendRequestDto[]>([]);
const sent = ref<FriendRequestDto[]>([]);
const requestsLoading = ref(false);
const requestsError = ref('');

const searchResults = ref<SocialUserDto[]>([]);
const searchLoading = ref(false);
const searchError = ref('');
const searched = ref(false);

const selectedFriend = ref<FriendDto | null>(null);
const selectedRequest = ref<FriendRequestDto | null>(null);
const selectedUser = ref<SocialUserDto | null>(null);

const filteredFriends = computed(() => {
  const text = keyword.value.trim().toLowerCase();
  const filter = groupFilter.value;
  return friends.value.filter((friend) => {
    if (filter && friend.groupId !== filter) {
      return false;
    }
    if (!text) {
      return true;
    }
    const haystack = `${friend.remark ?? ''} ${friend.nickname ?? ''} ${friend.name ?? ''} ${friend.account}`.toLowerCase();
    return haystack.includes(text);
  });
});

const pendingReceived = computed(() => received.value.filter((item) => item.status === 0));

function groupName(groupId: string | null): string {
  if (!groupId) {
    return '未分组';
  }
  return groups.value.find((group) => group.id === groupId)?.name ?? '未分组';
}

function friendDisplayName(friend: FriendDto): string {
  return friend.remark || friend.nickname || friend.name || friend.account;
}

function requestStatusText(status: number): string {
  if (status === 1) {
    return '已同意';
  }
  if (status === 2) {
    return '已拒绝';
  }
  return '待处理';
}

async function loadGroups() {
  try {
    groups.value = await socialApi.getGroups();
  } catch {
    groups.value = [];
  }
}

async function loadFriends() {
  friendsLoading.value = true;
  friendsError.value = '';
  try {
    friends.value = await socialApi.getFriends();
    if (selectedFriend.value) {
      selectedFriend.value = friends.value.find((item) => item.userId === selectedFriend.value?.userId) ?? null;
    }
  } catch {
    friendsError.value = '好友列表加载失败，请稍后重试';
  } finally {
    friendsLoading.value = false;
  }
}

async function loadRequests() {
  requestsLoading.value = true;
  requestsError.value = '';
  try {
    const [receivedList, sentList] = await Promise.all([socialApi.getReceivedRequests(), socialApi.getSentRequests()]);
    received.value = receivedList;
    sent.value = sentList;
    selectedRequest.value = receivedList[0] ?? sentList[0] ?? null;
  } catch {
    requestsError.value = '好友申请加载失败，请稍后重试';
  } finally {
    requestsLoading.value = false;
  }
}

async function handleSearch() {
  const text = searchKeyword.value.trim();
  if (!text) {
    ElMessage.warning('请输入账号或昵称');
    return;
  }
  searchLoading.value = true;
  searchError.value = '';
  searched.value = true;
  try {
    const page = await socialApi.searchUsers(text);
    searchResults.value = page.items;
    selectedUser.value = page.items[0] ?? null;
  } catch {
    searchError.value = '搜索失败，请稍后重试';
  } finally {
    searchLoading.value = false;
  }
}

async function handleSendRequest(user: SocialUserDto) {
  if (sendingRequest.value) {
    return;
  }
  sendingRequest.value = true;
  try {
    await socialApi.sendFriendRequest(user.userId, requestMessage.value.trim() || undefined);
    ElMessage.success('好友申请已发送');
    requestMessage.value = '';
    await loadRequests();
  } finally {
    sendingRequest.value = false;
  }
}

async function handleAccept(request: FriendRequestDto) {
  await socialApi.acceptFriendRequest(request.id);
  ElMessage.success('已同意好友申请');
  await Promise.all([loadRequests(), loadFriends()]);
}

async function handleReject(request: FriendRequestDto) {
  await ElMessageBox.confirm(`确定拒绝 ${request.nickname ?? request.account} 的好友申请？`, '拒绝好友申请', {
    type: 'warning',
    confirmButtonText: '拒绝',
    cancelButtonText: '取消',
  });
  await socialApi.rejectFriendRequest(request.id);
  ElMessage.success('已拒绝好友申请');
  await loadRequests();
}

/** 已有私聊会直接返回会话 Id，随后切到消息页 */
async function startChat(userId: string) {
  const sessionId = await chatApi.createPrivate(userId);
  await chat.loadSessions();
  await router.push({ name: 'messages' });
  await chat.openSession(sessionId);
}

onMounted(async () => {
  const tab = route.query.tab;
  if (tab === 'friends' || tab === 'requests' || tab === 'search') {
    activeTab.value = tab;
  }
  await Promise.all([loadGroups(), loadFriends(), loadRequests()]);
});
</script>

<template>
  <div class="contacts">
    <aside class="list-pane">
      <el-radio-group v-model="activeTab" class="tab-switch" size="small">
        <el-radio-button value="friends">好友 {{ friends.length }}</el-radio-button>
        <el-radio-button value="requests">
          新朋友 <span v-if="pendingReceived.length">({{ pendingReceived.length }})</span>
        </el-radio-button>
        <el-radio-button value="search">添加好友</el-radio-button>
      </el-radio-group>

      <div class="pane-body">
        <template v-if="activeTab === 'friends'">
          <div class="pane-filters">
            <el-input v-model="keyword" placeholder="搜索好友 / 备注 / 账号" clearable />
            <el-select v-model="groupFilter" placeholder="全部分组" clearable>
              <el-option v-for="group in groups" :key="group.id" :label="group.name" :value="group.id" />
            </el-select>
          </div>
          <StateLoading v-if="friendsLoading" :rows="6" />
          <StateError v-else-if="friendsError" :description="friendsError" @retry="loadFriends()" />
          <StateEmpty v-else-if="!filteredFriends.length" description="还没有好友，去添加好友吧" />
          <ul v-else class="entity-list">
            <li v-for="friend in filteredFriends" :key="friend.userId">
              <button
                type="button"
                class="entity"
                :class="{ active: selectedFriend?.userId === friend.userId }"
                @click="selectedFriend = friend"
              >
                <UserAvatar :name="friendDisplayName(friend)" :avatar="friend.avatar" :size="34" brand />
                <div class="entity-main">
                  <span class="entity-name ellipsis-1">{{ friendDisplayName(friend) }}</span>
                  <span class="entity-sub ellipsis-1">{{ groupName(friend.groupId) }} · {{ friend.account }}</span>
                </div>
              </button>
            </li>
          </ul>
        </template>

        <template v-else-if="activeTab === 'requests'">
          <StateLoading v-if="requestsLoading" :rows="6" />
          <StateError v-else-if="requestsError" :description="requestsError" @retry="loadRequests()" />
          <template v-else>
            <p class="section-label">收到的申请（{{ pendingReceived.length }} 待处理）</p>
            <StateEmpty v-if="!received.length" description="暂无好友申请" />
            <ul v-else class="entity-list">
              <li v-for="request in received" :key="request.id">
                <button
                  type="button"
                  class="entity"
                  :class="{ active: selectedRequest?.id === request.id }"
                  @click="selectedRequest = request"
                >
                  <UserAvatar :name="request.nickname ?? request.account" :avatar="request.avatar" :size="34" brand />
                  <div class="entity-main">
                    <span class="entity-name ellipsis-1">{{ request.nickname ?? request.account }}</span>
                    <span class="entity-sub ellipsis-1">
                      {{ requestStatusText(request.status) }} · {{ formatDateTime(request.createdAt) }}
                    </span>
                  </div>
                </button>
              </li>
            </ul>

            <p class="section-label">已发送</p>
            <StateEmpty v-if="!sent.length" description="暂无已发送申请" />
            <ul v-else class="entity-list">
              <li v-for="request in sent" :key="request.id">
                <button
                  type="button"
                  class="entity"
                  :class="{ active: selectedRequest?.id === request.id }"
                  @click="selectedRequest = request"
                >
                  <UserAvatar :name="request.nickname ?? request.account" :avatar="request.avatar" :size="34" />
                  <div class="entity-main">
                    <span class="entity-name ellipsis-1">{{ request.nickname ?? request.account }}</span>
                    <span class="entity-sub ellipsis-1">
                      {{ requestStatusText(request.status) }} · {{ formatDateTime(request.createdAt) }}
                    </span>
                  </div>
                </button>
              </li>
            </ul>
          </template>
        </template>

        <template v-else>
          <div class="pane-filters">
            <el-input
              v-model="searchKeyword"
              placeholder="按账号或昵称搜索"
              clearable
              @keyup.enter="handleSearch"
            />
            <el-button type="primary" :loading="searchLoading" @click="handleSearch">搜索</el-button>
          </div>
          <StateLoading v-if="searchLoading" :rows="5" />
          <StateError v-else-if="searchError" :description="searchError" @retry="handleSearch()" />
          <StateEmpty v-else-if="searched && !searchResults.length" description="没有找到匹配的用户" />
          <StateEmpty v-else-if="!searched" description="输入账号或昵称开始搜索" />
          <ul v-else class="entity-list">
            <li v-for="user in searchResults" :key="user.userId">
              <button
                type="button"
                class="entity"
                :class="{ active: selectedUser?.userId === user.userId }"
                @click="selectedUser = user"
              >
                <UserAvatar :name="user.nickname ?? user.account" :avatar="user.avatar" :size="34" brand />
                <div class="entity-main">
                  <span class="entity-name ellipsis-1">{{ user.nickname ?? user.account }}</span>
                  <span class="entity-sub ellipsis-1">
                    {{ user.account }}<template v-if="user.isFriend"> · 已是好友</template>
                  </span>
                </div>
              </button>
            </li>
          </ul>
        </template>
      </div>
    </aside>

    <section class="detail-pane">
      <template v-if="activeTab === 'friends' && selectedFriend">
        <header class="detail-head">
          <UserAvatar
            :name="friendDisplayName(selectedFriend)"
            :avatar="selectedFriend.avatar"
            :size="56"
            brand
          />
          <div>
            <h2>{{ friendDisplayName(selectedFriend) }}</h2>
            <p>{{ groupName(selectedFriend.groupId) }} · 成为好友 {{ formatDateTime(selectedFriend.createdAt) }}</p>
          </div>
        </header>
        <el-descriptions :column="1" border class="detail-desc">
          <el-descriptions-item label="账号">{{ selectedFriend.account }}</el-descriptions-item>
          <el-descriptions-item label="昵称">{{ selectedFriend.nickname ?? '未设置' }}</el-descriptions-item>
          <el-descriptions-item label="备注">{{ selectedFriend.remark ?? '未设置' }}</el-descriptions-item>
        </el-descriptions>
        <div class="detail-actions">
          <el-button type="primary" @click="startChat(selectedFriend.userId)">发消息</el-button>
          <el-button @click="clipboard.writeText(selectedFriend.account)">复制账号</el-button>
        </div>
      </template>

      <template v-else-if="activeTab === 'requests' && selectedRequest">
        <header class="detail-head">
          <UserAvatar
            :name="selectedRequest.nickname ?? selectedRequest.account"
            :avatar="selectedRequest.avatar"
            :size="56"
            brand
          />
          <div>
            <h2>{{ selectedRequest.nickname ?? selectedRequest.account }}</h2>
            <p>{{ requestStatusText(selectedRequest.status) }} · {{ formatDateTime(selectedRequest.createdAt) }}</p>
          </div>
        </header>
        <p class="request-message">{{ selectedRequest.message || '对方没有填写验证消息' }}</p>
        <div
          v-if="received.some((item) => item.id === selectedRequest?.id) && selectedRequest.status === 0"
          class="detail-actions"
        >
          <el-button type="primary" @click="handleAccept(selectedRequest)">同意</el-button>
          <el-button @click="handleReject(selectedRequest)">拒绝</el-button>
        </div>
      </template>

      <template v-else-if="activeTab === 'search' && selectedUser">
        <header class="detail-head">
          <UserAvatar
            :name="selectedUser.nickname ?? selectedUser.account"
            :avatar="selectedUser.avatar"
            :size="56"
            brand
          />
          <div>
            <h2>{{ selectedUser.nickname ?? selectedUser.account }}</h2>
            <p>{{ selectedUser.account }}</p>
          </div>
        </header>
        <el-input v-model="requestMessage" placeholder="验证消息，可留空" maxlength="100" show-word-limit />
        <div class="detail-actions">
          <el-button
            type="primary"
            :disabled="selectedUser.isFriend"
            :loading="sendingRequest"
            @click="handleSendRequest(selectedUser)"
          >
            {{ selectedUser.isFriend ? '已是好友' : '发送好友申请' }}
          </el-button>
        </div>
      </template>

      <div v-else class="detail-placeholder">
        <el-empty :description="activeTab === 'friends' ? '选择好友查看资料' : '选择一条记录查看详情'" />
      </div>
    </section>
  </div>
</template>

<style scoped>
.contacts {
  display: flex;
  height: 100%;
  width: 100%;
  overflow: hidden;
}

.list-pane {
  display: flex;
  flex-direction: column;
  flex: none;
  width: 300px;
  background: var(--bg-rail);
  border-right: 1px solid var(--border-line);
}

.tab-switch {
  display: flex;
  padding: 10px 12px;
  border-bottom: 1px solid var(--border-subtle);
}

.tab-switch :deep(.el-radio-button) {
  flex: 1;
}

.tab-switch :deep(.el-radio-button__inner) {
  width: 100%;
  padding: 7px 4px;
  font-size: 12px;
  border-radius: 6px !important;
}

.pane-body {
  flex: 1;
  overflow-y: auto;
  padding: 10px;
}

.pane-filters {
  display: flex;
  gap: 8px;
  margin-bottom: 10px;
}

.pane-filters :deep(.el-select) {
  flex: 1;
}

.section-label {
  margin: 6px 4px 6px;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.entity-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.entity {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 9px 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: all 0.15s var(--ease-smooth);
}

.entity:hover {
  background: var(--bg-hover);
}

.entity.active {
  background: var(--bg-active);
}

.entity-main {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1;
  min-width: 0;
}

.entity-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
}

.entity-sub {
  font-size: 11px;
  color: var(--text-secondary);
}

/* 详情视口 */
.detail-pane {
  display: flex;
  flex-direction: column;
  gap: 20px;
  flex: 1;
  min-width: 0;
  padding: 32px 40px;
  overflow-y: auto;
  background: var(--bg-panel);
}

.detail-head {
  display: flex;
  align-items: center;
  gap: 16px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--border-line);
}

.detail-head h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
}

.detail-head p {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.detail-desc {
  max-width: 540px;
  background: var(--bg-panel-subtle);
  border-radius: 8px;
  overflow: hidden;
}

.detail-actions {
  display: flex;
  gap: 12px;
  padding-top: 10px;
}

.request-message {
  margin: 0;
  padding: 14px 16px;
  max-width: 540px;
  border: 1px solid var(--border-line);
  border-radius: 8px;
  background: var(--bg-panel-subtle);
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-regular);
}

.detail-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1;
}
</style>

