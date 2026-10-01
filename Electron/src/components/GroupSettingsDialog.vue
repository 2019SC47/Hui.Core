<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Delete } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';

import * as chatApi from '@/api/modules/chat';
import { useAuthStore } from '@/stores/auth';
import { useChatStore } from '@/stores/chat';
import type { ChatMemberDto, ChatSessionSettingsDto } from '@/types/chat';

/** 群聊/聊天室设置面板：改名（群主）、我的群昵称、成员管理（群主移除）、置顶/免打扰 */

const props = defineProps<{
  visible: boolean;
  sessionId: string;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'refresh'): void;
}>();

const chatStore = useChatStore();
const authStore = useAuthStore();

const session = computed(() => chatStore.sessions.find((s) => s.id === props.sessionId) ?? null);
const isGroup = computed(() => session.value?.type === 'group');
const isOwner = computed(() => !!session.value?.ownerId && session.value.ownerId === authStore.userId);

const members = ref<ChatMemberDto[]>([]);
const settings = ref<ChatSessionSettingsDto | null>(null);
const loading = ref(false);

const groupName = ref('');
const savingName = ref(false);
const myNickname = ref('');
const savingNickname = ref(false);
const removingUserId = ref('');
const updatingSettings = ref(false);

function memberDisplayName(member: ChatMemberDto): string {
  return member.nickname || member.name || member.userId.slice(0, 8);
}

async function loadAll() {
  if (!props.sessionId) return;
  loading.value = true;
  try {
    const [memberList, settingsResult] = await Promise.all([
      chatApi.getMembers(props.sessionId),
      chatApi.getSettings(props.sessionId),
    ]);
    members.value = memberList;
    settings.value = settingsResult;
    groupName.value = session.value?.name ?? '';
    const me = memberList.find((m) => m.userId === authStore.userId);
    myNickname.value = me?.nickname ?? '';
  } finally {
    loading.value = false;
  }
}

watch(
  () => [props.visible, props.sessionId],
  ([open]) => {
    if (open) void loadAll();
  },
);

async function saveGroupName() {
  if (!isOwner.value || savingName.value) return;
  const name = groupName.value.trim();
  if (!name) {
    ElMessage.warning('群名称不能为空');
    return;
  }
  savingName.value = true;
  try {
    await chatApi.updateGroup(props.sessionId, { name });
    ElMessage.success('群名称已更新');
    emit('refresh');
  } finally {
    savingName.value = false;
  }
}

async function saveNickname() {
  if (savingNickname.value) return;
  savingNickname.value = true;
  try {
    await chatApi.updateMyNickname(props.sessionId, { nickname: myNickname.value.trim() || null });
    ElMessage.success('群昵称已保存');
    await loadAll();
    emit('refresh');
  } finally {
    savingNickname.value = false;
  }
}

async function removeMember(member: ChatMemberDto) {
  removingUserId.value = member.userId;
  try {
    await chatApi.removeMember(props.sessionId, member.userId);
    ElMessage.success(`已移除「${memberDisplayName(member)}」`);
    await loadAll();
    emit('refresh');
  } finally {
    removingUserId.value = '';
  }
}

async function onSettingToggle() {
  if (!settings.value || updatingSettings.value) return;
  updatingSettings.value = true;
  try {
    await chatApi.updateSessionSettings(props.sessionId, {
      isTop: settings.value.isTop,
      isMuted: settings.value.isMuted,
    });
    emit('refresh');
  } finally {
    updatingSettings.value = false;
  }
}
</script>

<template>
  <el-dialog
    :model-value="visible"
    :title="isGroup ? '群聊设置' : '聊天室设置'"
    width="480px"
    @update:model-value="emit('update:visible', $event)"
  >
    <div v-loading="loading" class="settings-body">
      <section v-if="isGroup" class="settings-section">
        <h4 class="section-title">群聊名称</h4>
        <div class="name-row">
          <el-input v-model="groupName" maxlength="100" :disabled="!isOwner" placeholder="群聊名称" />
          <el-button v-if="isOwner" type="primary" :loading="savingName" @click="saveGroupName">保存</el-button>
        </div>
        <p v-if="!isOwner" class="section-tip">仅群主可修改群名称</p>
      </section>

      <section class="settings-section">
        <h4 class="section-title">我的群昵称</h4>
        <div class="name-row">
          <el-input v-model="myNickname" maxlength="100" placeholder="留空则显示原昵称" />
          <el-button :loading="savingNickname" @click="saveNickname">保存</el-button>
        </div>
      </section>

      <section class="settings-section">
        <h4 class="section-title">会话设置</h4>
        <div v-if="settings" class="toggle-row">
          <el-checkbox v-model="settings.isTop" :disabled="updatingSettings" @change="onSettingToggle">置顶会话</el-checkbox>
          <el-checkbox v-model="settings.isMuted" :disabled="updatingSettings" @change="onSettingToggle">免打扰</el-checkbox>
        </div>
      </section>

      <section class="settings-section">
        <h4 class="section-title">
          成员（{{ members.length }}）
          <span v-if="session?.memberCount !== undefined" class="count-tip">在线 {{ session.onlineCount }}</span>
        </h4>
        <ul class="member-list">
          <li v-for="member in members" :key="member.userId" class="member-item">
            <img v-if="member.avatar" :src="member.avatar" :alt="memberDisplayName(member)" class="avatar" />
            <span v-else class="avatar avatar-placeholder">{{ memberDisplayName(member).slice(0, 1) }}</span>
            <span class="member-main">
              <span class="member-name">
                {{ memberDisplayName(member) }}
                <span v-if="member.role === 'owner'" class="role-tag">群主</span>
              </span>
              <span class="member-sub">
                {{ member.isOnline ? '在线' : '离线' }}
                <template v-if="member.name && member.nickname">· {{ member.name }}</template>
              </span>
            </span>
            <el-button
              v-if="isOwner && member.userId !== authStore.userId"
              size="small"
              type="danger"
              plain
              circle
              :icon="Delete"
              :loading="removingUserId === member.userId"
              @click="removeMember(member)"
            />
            <span v-if="member.isOnline" class="online-dot" />
          </li>
        </ul>
      </section>
    </div>
  </el-dialog>
</template>

<style scoped>
.settings-body {
  display: flex;
  flex-direction: column;
  gap: 18px;
  max-height: 60vh;
  overflow: auto;
}

.settings-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.section-title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.count-tip {
  margin-left: 8px;
  font-size: 11px;
  font-weight: 400;
  color: var(--text-secondary);
}

.section-tip {
  margin: 0;
  font-size: 11px;
  color: var(--text-placeholder);
}

.name-row {
  display: flex;
  gap: 8px;
}

.toggle-row {
  display: flex;
  gap: 20px;
}

.member-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  max-height: 240px;
  overflow: auto;
}

.member-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
}

.avatar {
  width: 32px;
  height: 32px;
  flex: none;
  border-radius: 50%;
  object-fit: cover;
  background: var(--bg-panel-subtle);
}

.avatar-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  color: var(--text-secondary);
}

.member-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.member-name {
  font-size: 13px;
  color: var(--text-primary);
}

.role-tag {
  margin-left: 4px;
  padding: 0 6px;
  border-radius: 4px;
  background: var(--el-color-primary-light-9, rgba(251, 114, 153, 0.1));
  color: var(--el-color-primary);
  font-size: 10px;
}

.member-sub {
  font-size: 11px;
  color: var(--text-placeholder);
}

.online-dot {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--el-color-success);
}
</style>
