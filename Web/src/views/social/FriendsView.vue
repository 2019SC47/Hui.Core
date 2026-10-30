<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import * as chatApi from '@/api/modules/chat';
import {
  acceptRequest,
  deleteFriend,
  deleteGroup,
  getFriends,
  getGroups,
  getReceivedRequests,
  getSentRequests,
  rejectRequest,
  saveGroup,
  searchUsers,
  sendRequest,
  updateFriend,
} from '@/api/modules/social';
import { useAuthStore } from '@/stores/auth';
import { formatRelativeTime } from '@/utils/format';
import type { ContactGroupDto, FriendDto, FriendRequestDto, SocialUserDto } from '@/types/social';

const REQUEST_STATUS: Record<number, string> = {
  0: '待处理',
  1: '已同意',
  2: '已拒绝',
};

const SEARCH_SIZE = 20;
/** 分组选择：all=全部 none=未分组 其余=分组 Id */
type GroupKey = 'all' | 'none' | string;

const router = useRouter();
const route = useRoute();
const auth = useAuthStore();

/** tab 与 el-tab-pane 的 name 一致；好友申请通知带 ?tab=received 直接落到待处理请求 */
const FRIEND_TABS = ['friends', 'received', 'sent', 'search'];
const requestedTab = typeof route.query.tab === 'string' ? route.query.tab : '';
const activeTab = ref(FRIEND_TABS.includes(requestedTab) ? requestedTab : 'friends');

// 已经停在本页时再点通知只会改 query，组件不会重建，必须跟着 query 切页签
watch(
  () => route.query.tab,
  (tab) => {
    if (typeof tab === 'string' && FRIEND_TABS.includes(tab)) {
      activeTab.value = tab;
    }
  },
);
const friends = ref<FriendDto[]>([]);
const groups = ref<ContactGroupDto[]>([]);
const received = ref<FriendRequestDto[]>([]);
const sent = ref<FriendRequestDto[]>([]);
const results = ref<SocialUserDto[]>([]);
const keywordInput = ref('');
const searched = ref(false);
const loading = ref(false);
const failed = ref(false);
const operatingId = ref('');
const searching = ref(false);
const selectedGroup = ref<GroupKey>('all');

// ---- 好友备注与分组 ----
const editVisible = ref(false);
const editTarget = ref<FriendDto | null>(null);
const editRemark = ref('');
const editGroupId = ref('none');

// ---- 分组管理 ----
const groupsVisible = ref(false);
const groupName = ref('');
const groupSaving = ref(false);

const pendingReceived = computed(() => received.value.filter((item) => item.status === 0));

const visibleFriends = computed(() => {
  if (selectedGroup.value === 'all') return friends.value;
  if (selectedGroup.value === 'none') return friends.value.filter((item) => !item.groupId);
  return friends.value.filter((item) => item.groupId === selectedGroup.value);
});

function countOf(key: GroupKey): number {
  if (key === 'all') return friends.value.length;
  if (key === 'none') return friends.value.filter((item) => !item.groupId).length;
  return friends.value.filter((item) => item.groupId === key).length;
}

async function loadAll() {
  loading.value = true;
  failed.value = false;
  try {
    const [friendList, groupList, receivedList, sentList] = await Promise.all([
      getFriends(),
      getGroups(),
      getReceivedRequests(),
      getSentRequests(),
    ]);
    friends.value = friendList;
    groups.value = groupList;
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
    const [friendList, groupList, receivedList] = await Promise.all([
      getFriends(),
      getGroups(),
      getReceivedRequests(),
    ]);
    friends.value = friendList;
    groups.value = groupList;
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

function clearSearch() {
  results.value = [];
  searched.value = false;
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

function openEdit(friend: FriendDto) {
  editTarget.value = friend;
  editRemark.value = friend.remark ?? '';
  editGroupId.value = friend.groupId ?? 'none';
  editVisible.value = true;
}

async function submitEdit() {
  const friend = editTarget.value;
  if (!friend) return;
  await updateFriend(friend.userId, {
    remark: editRemark.value.trim() || null,
    groupId: editGroupId.value === 'none' ? null : editGroupId.value,
  });
  ElMessage.success('已保存');
  editVisible.value = false;
  await reloadRelations();
}

function openGroups() {
  groupsVisible.value = true;
}

async function createGroup() {
  const name = groupName.value.trim();
  if (!name || groupSaving.value) return;
  groupSaving.value = true;
  try {
    await saveGroup({ name, sort: groups.value.length });
    groupName.value = '';
    await reloadRelations();
  } finally {
    groupSaving.value = false;
  }
}

async function renameGroup(group: ContactGroupDto) {
  let name: string;
  try {
    const prompt = await ElMessageBox.prompt('分组名称', '重命名分组', {
      inputValue: group.name,
      inputPattern: /\S+/,
      inputErrorMessage: '请输入名称',
      confirmButtonText: '保存',
      cancelButtonText: '取消',
    });
    name = prompt.value.trim();
  } catch {
    return;
  }
  await saveGroup({ id: group.id, name, sort: group.sort });
  await reloadRelations();
}

async function removeGroup(group: ContactGroupDto) {
  try {
    await ElMessageBox.confirm(`删除「${group.name}」后好友会回到未分组。确定删除吗？`, '删除分组', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  await deleteGroup(group.id);
  ElMessage.success('已删除分组');
  await reloadRelations();
}

onMounted(loadAll);
</script>

<template>
  <PageContainer>
    <StateLoading v-if="loading" :rows="6" />
    <StateError v-else-if="failed" @retry="loadAll" />
    <div v-else class="friends-page">
      <aside v-if="activeTab === 'friends'" class="group-rail">
        <p class="rail-title">分组</p>
        <button type="button" class="rail-item" :class="{ active: selectedGroup === 'all' }" @click="selectedGroup = 'all'">
          <span>全部好友</span>
          <em>{{ countOf('all') }}</em>
        </button>
        <button type="button" class="rail-item" :class="{ active: selectedGroup === 'none' }" @click="selectedGroup = 'none'">
          <span>未分组</span>
          <em>{{ countOf('none') }}</em>
        </button>
        <button
          v-for="group in groups"
          :key="group.id"
          type="button"
          class="rail-item"
          :class="{ active: selectedGroup === group.id }"
          @click="selectedGroup = group.id"
        >
          <span>{{ group.name }}</span>
          <em>{{ countOf(group.id) }}</em>
        </button>
        <el-button class="rail-manage" size="small" plain @click="openGroups">管理分组</el-button>
      </aside>

      <section class="friends-card">
        <el-tabs v-model="activeTab">
          <el-tab-pane label="好友" name="friends">
            <StateEmpty v-if="!visibleFriends.length" description="这个分组还没有好友" />
            <ul v-else class="user-list">
              <li v-for="friend in visibleFriends" :key="friend.userId" class="user-item">
                <div class="user-main" @click="openSpace(friend.userId)">
                  <img v-if="friend.avatar" class="user-avatar" :src="friend.avatar" :alt="displayName(friend)" />
                  <span v-else class="user-avatar user-avatar-fallback">{{ displayName(friend).slice(0, 1) }}</span>
                  <div class="user-info">
                    <span class="user-name">{{ displayName(friend) }}</span>
                    <span class="user-sub">{{ friend.remark || '未设置备注' }}</span>
                  </div>
                </div>
                <div class="user-actions">
                  <el-button size="small" @click="openEdit(friend)">备注分组</el-button>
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
    </div>

    <el-dialog v-model="editVisible" title="备注与分组" width="380px">
      <el-form label-width="64px">
        <el-form-item label="备注">
          <el-input v-model="editRemark" maxlength="20" placeholder="仅自己可见" />
        </el-form-item>
        <el-form-item label="分组">
          <el-select v-model="editGroupId" class="group-select">
            <el-option label="不分组" value="none" />
            <el-option v-for="group in groups" :key="group.id" :label="group.name" :value="group.id" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" @click="submitEdit">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="groupsVisible" title="管理分组" width="380px">
      <ul class="group-manage-list">
        <li v-for="group in groups" :key="group.id">
          <span class="group-name">{{ group.name }}</span>
          <el-button size="small" link @click="renameGroup(group)">重命名</el-button>
          <el-button size="small" link type="danger" @click="removeGroup(group)">删除</el-button>
        </li>
        <li v-if="!groups.length" class="group-empty">还没有分组</li>
      </ul>
      <div class="group-create">
        <el-input v-model="groupName" placeholder="新建分组名称" maxlength="12" />
        <el-button type="primary" :loading="groupSaving" @click="createGroup">新建</el-button>
      </div>
    </el-dialog>
  </PageContainer>
</template>

<style scoped>
.friends-page {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

.group-rail {
  display: flex;
  flex: 0 0 190px;
  flex-direction: column;
  gap: 4px;
  padding: 14px 12px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
}

.rail-title {
  margin: 0 0 6px;
  padding-left: 8px;
  font-size: 13px;
  color: var(--text-secondary);
}

.rail-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  font-size: 13px;
  color: var(--text-regular);
  cursor: pointer;
  transition: background-color 0.15s, color 0.15s;
}

.rail-item:hover {
  background: var(--bg-card-hover);
  color: var(--el-color-primary);
}

.rail-item.active {
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-weight: 600;
}

.rail-item em {
  font-size: 12px;
  font-style: normal;
  color: var(--text-secondary);
}

.rail-manage {
  margin-top: 10px;
}

.friends-card {
  flex: 1;
  min-width: 0;
  padding: 20px 24px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
}

.search-row {
  display: flex;
  gap: 8px;
  max-width: 420px;
  margin-bottom: 12px;
}

.group-select {
  width: 100%;
}

.group-manage-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.group-manage-list li {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 4px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.group-manage-list li:last-child {
  border-bottom: none;
}

.group-name {
  flex: 1;
  min-width: 0;
  font-size: 14px;
  color: var(--text-primary);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.group-empty {
  font-size: 13px;
  color: var(--text-secondary);
}

.group-create {
  display: flex;
  gap: 8px;
  margin-top: 12px;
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

@media (max-width: 860px) {
  .friends-page {
    flex-direction: column;
  }

  .group-rail {
    flex: none;
    width: 100%;
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
  }

  .rail-title {
    width: 100%;
    margin-bottom: 0;
    padding-left: 0;
  }

  .rail-manage {
    margin-top: 0;
    margin-left: auto;
  }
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
