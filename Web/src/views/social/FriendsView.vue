<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import * as chatApi from '@/api/modules/chat';
import {
  acceptRequest,
  deleteFriend,
  getFriends,
  getReceivedRequests,
  getSentRequests,
  rejectRequest,
  searchUsers,
  sendRequest,
} from '@/api/modules/social';
import { useAuthStore } from '@/stores/auth';
import { formatRelativeTime } from '@/utils/format';
import type { FriendDto, FriendRequestDto, SocialUserDto } from '@/types/social';

const REQUEST_STATUS: Record<number, string> = {
  0: '待处理',
  1: '已同意',
  2: '已拒绝',
};

const SEARCH_SIZE = 20;

const router = useRouter();
const auth = useAuthStore();

const activeTab = ref('friends');
const friends = ref<FriendDto[]>([]);
const received = ref<FriendRequestDto[]>([]);
const sent = ref<FriendRequestDto[]>([]);
const results = ref<SocialUserDto[]>([]);
const keywordInput = ref('');
const searched = ref(false);
const loading = ref(false);
const failed = ref(false);
const operatingId = ref('');
const searching = ref(false);

const pendingReceived = computed(() => received.value.filter((item) => item.status === 0));

async function loadAll() {
  loading.value = true;
  failed.value = false;
  try {
    const [friendList, receivedList, sentList] = await Promise.all([
      getFriends(),
      getReceivedRequests(),
      getSentRequests(),
    ]);
    friends.value = friendList;
    received.value = receivedList;
    sent.value = sentList;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function reloadRelations() {
  try {
    const [friendList, receivedList] = await Promise.all([getFriends(), getReceivedRequests()]);
    friends.value = friendList;
    received.value = receivedList;
  } catch {
    // 列表刷新失败不影响当前页已渲染内容
  }
}

async function search() {
  const keyword = keywordInput.value.trim();
  if (!keyword) {
    return;
  }
  searching.value = true;
  try {
    const page = await searchUsers({ keyword, pageIndex: 1, pageSize: SEARCH_SIZE });
    results.value = page.items;
    searched.value = true;
  } finally {
    searching.value = false;
  }
}

/** 好友、请求、搜索结果共用取名规则：昵称 → 姓名 → 账号 → Guid 前 8 位 */
function displayName(user: {
  userId: string;
  account: string;
  nickname?: string | null;
  name?: string | null;
}) {
  return user.nickname || user.name || user.account || user.userId.slice(0, 8);
}

function clearSearch() {
  results.value = [];
  searched.value = false;
}

function openSpace(userId: string) {
  router.push(`/space/${userId}`);
}

async function startChat(userId: string) {
  if (operatingId.value) return;
  operatingId.value = userId;
  try {
    const sessionId = await chatApi.createPrivate(userId);
    router.push({ path: '/chat', query: { session: sessionId } });
  } finally {
    operatingId.value = '';
  }
}

async function removeFriend(friend: FriendDto) {
  try {
    await ElMessageBox.confirm(`确定不再和 ${displayName(friend)} 互相关注吗？`, '删除好友', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  await deleteFriend(friend.userId);
  ElMessage.success('已删除好友');
  await reloadRelations();
}

async function handleAccept(id: string) {
  if (operatingId.value) return;
  operatingId.value = id;
  try {
    await acceptRequest(id);
    ElMessage.success('已同意请求');
    await reloadRelations();
  } finally {
    operatingId.value = '';
  }
}

async function handleReject(id: string) {
  if (operatingId.value) return;
  operatingId.value = id;
  try {
    await rejectRequest(id);
    ElMessage.success('已拒绝请求');
    await reloadRelations();
  } finally {
    operatingId.value = '';
  }
}

async function addFriend(user: SocialUserDto) {
  if (operatingId.value || user.userId === auth.userId) return;
  let message: string | undefined;
  try {
    const { value } = await ElMessageBox.prompt('验证信息（可选）', `添加 ${displayName(user)} 为好友`, {
      inputPlaceholder: '打个招呼吧',
      confirmButtonText: '发送请求',
      cancelButtonText: '取消',
    });
    message = value?.trim() || undefined;
  } catch {
    return;
  }
  operatingId.value = user.userId;
  try {
    await sendRequest({ toUserId: user.userId, message });
    ElMessage.success('好友请求已发送');
    await Promise.all([reloadRelations(), loadSentIfNeeded()]);
  } finally {
    operatingId.value = '';
  }
}

async function loadSentIfNeeded() {
  try {
    sent.value = await getSentRequests();
  } catch {
    // 发出的请求列表刷新失败可忽略
  }
}

onMounted(loadAll);
</script>

<template>
  <PageContainer>
    <StateLoading v-if="loading" :rows="6" />
    <StateError v-else-if="failed" @retry="loadAll" />
    <template v-else>
      <section class="friends-card">
        <el-tabs v-model="activeTab">
          <el-tab-pane label="好友" name="friends">
            <StateEmpty v-if="!friends.length" description="还没有好友，去「找人」页添加" />
            <ul v-else class="user-list">
              <li v-for="friend in friends" :key="friend.userId" class="user-item">
                <div class="user-main" @click="openSpace(friend.userId)">
                  <img v-if="friend.avatar" class="user-avatar" :src="friend.avatar" :alt="displayName(friend)" />
                  <span v-else class="user-avatar user-avatar-fallback">{{ displayName(friend).slice(0, 1) }}</span>
                  <div class="user-info">
                    <span class="user-name">{{ displayName(friend) }}</span>
                    <span class="user-sub">{{ friend.remark || '成为好友' }}</span>
                  </div>
                </div>
                <div class="user-actions">
                  <el-button size="small" :disabled="operatingId === friend.userId" @click="startChat(friend.userId)">
                    发消息
                  </el-button>
                  <el-button size="small" link type="danger" @click="removeFriend(friend)">删除</el-button>
                </div>
              </li>
            </ul>
          </el-tab-pane>

          <el-tab-pane :label="`收到的请求（${pendingReceived.length}）`" name="received">
            <StateEmpty v-if="!pendingReceived.length" description="没有待处理的好友请求" />
            <ul v-else class="user-list">
              <li v-for="request in pendingReceived" :key="request.id" class="user-item">
                <div class="user-main" @click="openSpace(request.userId)">
                  <img v-if="request.avatar" class="user-avatar" :src="request.avatar" :alt="displayName(request)" />
                  <span v-else class="user-avatar user-avatar-fallback">{{ displayName(request).slice(0, 1) }}</span>
                  <div class="user-info">
                    <span class="user-name">{{ displayName(request) }}</span>
                    <span class="user-sub">{{ request.message || formatRelativeTime(request.createdAt) }}</span>
                  </div>
                </div>
                <div class="user-actions">
                  <el-button
                    type="primary"
                    size="small"
                    :disabled="operatingId === request.id"
                    @click="handleAccept(request.id)"
                  >
                    同意
                  </el-button>
                  <el-button size="small" :disabled="operatingId === request.id" @click="handleReject(request.id)">
                    拒绝
                  </el-button>
                </div>
              </li>
            </ul>
          </el-tab-pane>

          <el-tab-pane label="发出的请求" name="sent">
            <StateEmpty v-if="!sent.length" description="还没有发出好友请求" />
            <ul v-else class="user-list">
              <li v-for="request in sent" :key="request.id" class="user-item">
                <div class="user-main" @click="openSpace(request.userId)">
                  <img v-if="request.avatar" class="user-avatar" :src="request.avatar" :alt="displayName(request)" />
                  <span v-else class="user-avatar user-avatar-fallback">{{ displayName(request).slice(0, 1) }}</span>
                  <div class="user-info">
                    <span class="user-name">{{ displayName(request) }}</span>
                    <span class="user-sub">{{ formatRelativeTime(request.createdAt) }}</span>
                  </div>
                </div>
                <span class="request-status" :class="`status-${request.status}`">
                  {{ REQUEST_STATUS[request.status] ?? '未知' }}
                </span>
              </li>
            </ul>
          </el-tab-pane>

          <el-tab-pane label="找人" name="search">
            <div class="search-row">
              <el-input
                v-model="keywordInput"
                placeholder="按账号或昵称搜索用户"
                clearable
                @keyup.enter="search"
                @clear="clearSearch"
              />
              <el-button type="primary" :loading="searching" @click="search">搜索</el-button>
            </div>
            <StateEmpty v-if="searched && !results.length" description="没有匹配的用户" />
            <ul v-else-if="results.length" class="user-list">
              <li v-for="user in results" :key="user.userId" class="user-item">
                <div class="user-main" @click="openSpace(user.userId)">
                  <img v-if="user.avatar" class="user-avatar" :src="user.avatar" :alt="displayName(user)" />
                  <span v-else class="user-avatar user-avatar-fallback">{{ displayName(user).slice(0, 1) }}</span>
                  <div class="user-info">
                    <span class="user-name">{{ displayName(user) }}</span>
                    <span class="user-sub">{{ user.isFriend ? '已是好友' : (user.isFollowing ? '你已关注' : user.account) }}</span>
                  </div>
                </div>
                <div class="user-actions">
                  <el-button size="small" @click="startChat(user.userId)">发消息</el-button>
                  <el-button
                    v-if="!user.isFriend && user.userId !== auth.userId"
                    type="primary"
                    size="small"
                    :disabled="operatingId === user.userId"
                    @click="addFriend(user)"
                  >
                    加好友
                  </el-button>
                </div>
              </li>
            </ul>
          </el-tab-pane>
        </el-tabs>
      </section>
    </template>
  </PageContainer>
</template>

<style scoped>
.friends-card {
  padding: 20px 24px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
}

.search-row {
  display: flex;
  gap: 8px;
  max-width: 420px;
  margin-bottom: 12px;
}

.user-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.user-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 8px;
  border-radius: 8px;
  transition: background-color 0.15s;
}

.user-item:hover {
  background: var(--bg-card-hover);
}

.user-main {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 12px;
  min-width: 0;
  cursor: pointer;
}

.user-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}

.user-avatar-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--el-color-primary);
  color: #fff;
  font-size: 17px;
  font-weight: 600;
}

.user-info {
  min-width: 0;
}

.user-name {
  display: block;
  font-size: 14px;
  color: var(--text-primary);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.user-main:hover .user-name {
  color: var(--el-color-primary);
}

.user-sub {
  display: block;
  margin-top: 2px;
  font-size: 12px;
  color: var(--text-secondary);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.user-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.request-status {
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--el-fill-color);
  font-size: 12px;
  color: var(--text-secondary);
  flex-shrink: 0;
}

.request-status.status-0 {
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
}

.request-status.status-2 {
  background: var(--el-color-danger-light-9);
  color: var(--el-color-danger);
}

@media (max-width: 700px) {
  .friends-card {
    padding: 16px;
  }

  .user-item {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .user-actions {
    width: 100%;
    padding-left: 56px;
  }
}
</style>
