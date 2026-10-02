<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';

import { getFriends } from '@/api/modules/social';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import UserAvatar from '@/components/UserAvatar.vue';
import { useChatStore } from '@/stores/chat';
import type { FriendDto } from '@/types/social';

/**
 * 双模式弹窗：无 sessionId 时创建群聊（好友多选），
 * 有 sessionId 时为当前群聊 / 聊天室邀请好友。
 */

const props = defineProps<{ modelValue: boolean; sessionId?: string }>();
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>();

const chat = useChatStore();

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value),
});

const isInvite = computed(() => Boolean(props.sessionId));

const friends = ref<FriendDto[]>([]);
const loading = ref(false);
const failed = ref(false);
const selected = ref<string[]>([]);
const groupName = ref('');
const submitting = ref(false);

const keyword = ref('');
const filteredFriends = computed(() => {
  const text = keyword.value.trim().toLowerCase();
  if (!text) return friends.value;
  return friends.value.filter(
    (friend) =>
      (friend.remark ?? '').toLowerCase().includes(text) ||
      (friend.nickname ?? '').toLowerCase().includes(text) ||
      (friend.name ?? '').toLowerCase().includes(text) ||
      friend.account.toLowerCase().includes(text),
  );
});

function friendName(friend: FriendDto): string {
  return friend.remark || friend.nickname || friend.name || friend.account;
}

function toggle(friend: FriendDto) {
  const index = selected.value.indexOf(friend.userId);
  if (index >= 0) {
    selected.value = selected.value.filter((id) => id !== friend.userId);
  } else {
    selected.value = [...selected.value, friend.userId];
  }
}

async function submit() {
  if (submitting.value) return;
  if (isInvite.value) {
    if (!selected.value.length) {
      ElMessage.warning('请选择要邀请的好友');
      return;
    }
    submitting.value = true;
    try {
      await chat.inviteMembers(props.sessionId as string, selected.value);
      ElMessage.success(`已邀请 ${selected.value.length} 位好友`);
      visible.value = false;
    } finally {
      submitting.value = false;
    }
    return;
  }
  const name = groupName.value.trim();
  if (!name) {
    ElMessage.warning('请填写群聊名称');
    return;
  }
  if (!selected.value.length) {
    ElMessage.warning('请至少选择一位好友');
    return;
  }
  submitting.value = true;
  try {
    await chat.createGroup(name, selected.value);
    ElMessage.success('群聊已创建');
    visible.value = false;
  } finally {
    submitting.value = false;
  }
}

async function loadFriends() {
  loading.value = true;
  failed.value = false;
  try {
    friends.value = await getFriends();
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      selected.value = [];
      groupName.value = '';
      keyword.value = '';
      void loadFriends();
    }
  },
);
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="isInvite ? '邀请好友加入' : '发起群聊'"
    width="440px"
  >
    <div v-if="!isInvite" class="group-name-row">
      <el-input v-model="groupName" maxlength="50" placeholder="群聊名称（必填）" />
    </div>

    <el-input v-model="keyword" size="small" clearable placeholder="搜索好友" class="search" />

    <StateLoading v-if="loading" :rows="4" />
    <StateError v-else-if="failed" description="好友列表加载失败" @retry="loadFriends" />
    <StateEmpty v-else-if="!filteredFriends.length" description="暂无可选好友" />
    <ul v-else class="friend-list">
      <li
        v-for="friend in filteredFriends"
        :key="friend.userId"
        class="friend-item"
        :class="{ selected: selected.includes(friend.userId) }"
        @click="toggle(friend)"
      >
        <UserAvatar :name="friendName(friend)" :avatar="friend.avatar" :size="32" />
        <div class="friend-main">
          <span class="friend-name ellipsis-1">{{ friendName(friend) }}</span>
          <span class="friend-account">@{{ friend.account }}</span>
        </div>
        <span class="check-dot" :class="{ checked: selected.includes(friend.userId) }" />
      </li>
    </ul>

    <template #footer>
      <span class="count-hint">已选 {{ selected.length }} 人</span>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="submit">
        {{ isInvite ? '发送邀请' : '创建群聊' }}
      </el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.group-name-row {
  margin-bottom: 10px;
}

.search {
  margin-bottom: 10px;
}

.friend-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 320px;
  overflow-y: auto;
}

.friend-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 8px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.15s;
}

.friend-item:hover {
  background: var(--bg-hover);
}

.friend-item.selected {
  background: var(--bg-active);
}

.friend-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.friend-name {
  font-size: 13px;
  color: var(--text-primary);
}

.friend-account {
  font-size: 11px;
  color: var(--text-placeholder);
}

.check-dot {
  width: 16px;
  height: 16px;
  flex: none;
  border-radius: 50%;
  border: 1.5px solid var(--border-line);
  background: var(--bg-panel);
  transition: all 0.15s;
}

.check-dot.checked {
  border-color: var(--el-color-primary);
  background: var(--el-color-primary);
  box-shadow: inset 0 0 0 3px var(--bg-panel);
}

.count-hint {
  margin-right: auto;
  font-size: 12px;
  color: var(--text-secondary);
}
</style>
