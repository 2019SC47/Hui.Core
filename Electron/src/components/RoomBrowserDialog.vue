<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';

import { getRooms } from '@/api/modules/chat';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import UserAvatar from '@/components/UserAvatar.vue';
import { useChatStore } from '@/stores/chat';
import type { ChatRoomDto } from '@/types/chat';

/** 公开聊天室目录：浏览 / 搜索 / 加入，页内可创建聊天室 */

const props = defineProps<{ modelValue: boolean }>();
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>();

const chat = useChatStore();

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value),
});

const PAGE_SIZE = 20;

const keywordInput = ref('');
const keyword = ref('');
const rooms = ref<ChatRoomDto[]>([]);
const total = ref(0);
const pageIndex = ref(1);
const loading = ref(false);
const loadingMore = ref(false);
const failed = ref(false);
const joiningId = ref('');

const creating = ref(false);
const showCreateForm = ref(false);
const roomName = ref('');
const roomDesc = ref('');

const hasMore = computed(() => rooms.value.length < total.value);

async function load(reset = false) {
  if (reset) {
    pageIndex.value = 1;
    loading.value = true;
  } else {
    loadingMore.value = true;
  }
  failed.value = false;
  try {
    const page = await getRooms({
      pageIndex: pageIndex.value,
      pageSize: PAGE_SIZE,
      keyword: keyword.value || undefined,
    });
    rooms.value = pageIndex.value === 1 ? [...page.items] : [...rooms.value, ...page.items];
    total.value = page.totalCount;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
    loadingMore.value = false;
  }
}

function search() {
  keyword.value = keywordInput.value.trim();
  void load(true);
}

async function join(room: ChatRoomDto) {
  if (joiningId.value) return;
  joiningId.value = room.id;
  try {
    await chat.joinRoom(room.id);
    ElMessage.success(`已加入「${room.name}」`);
    visible.value = false;
  } catch {
    // http 层已提示具体错误
  } finally {
    joiningId.value = '';
  }
}

async function submitCreate() {
  const name = roomName.value.trim();
  if (creating.value) return;
  if (!name) {
    ElMessage.warning('请填写聊天室名称');
    return;
  }
  creating.value = true;
  try {
    await chat.createRoom(name, roomDesc.value);
    ElMessage.success('聊天室已创建');
    showCreateForm.value = false;
    roomName.value = '';
    roomDesc.value = '';
    visible.value = false;
  } finally {
    creating.value = false;
  }
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      keyword.value = '';
      keywordInput.value = '';
      showCreateForm.value = false;
      void load(true);
    }
  },
);
</script>

<template>
  <el-dialog v-model="visible" title="发现聊天室" width="520px">
    <div class="toolbar">
      <el-input
        v-model="keywordInput"
        size="small"
        clearable
        placeholder="搜索聊天室名称"
        @keyup.enter="search"
        @clear="search"
      />
      <el-button size="small" :type="showCreateForm ? 'default' : 'primary'" @click="showCreateForm = !showCreateForm">
        {{ showCreateForm ? '取消创建' : '创建聊天室' }}
      </el-button>
    </div>

    <div v-if="showCreateForm" class="create-form">
      <el-input v-model="roomName" maxlength="50" placeholder="聊天室名称（必填）" />
      <el-input
        v-model="roomDesc"
        type="textarea"
        :rows="2"
        maxlength="200"
        show-word-limit
        placeholder="一句话介绍（可选）"
      />
      <el-button type="primary" size="small" :loading="creating" @click="submitCreate">创建并进入</el-button>
    </div>

    <StateLoading v-if="loading" :rows="4" />
    <StateError v-else-if="failed" description="聊天室目录加载失败" @retry="load(true)" />
    <StateEmpty v-else-if="!rooms.length" :description="keyword ? `没有匹配「${keyword}」的聊天室` : '还没有公开聊天室，创建一个吧'" />
    <ul v-else class="room-list">
      <li v-for="room in rooms" :key="room.id" class="room-item">
        <UserAvatar :name="room.name" :avatar="room.avatar" :size="40" brand />
        <div class="room-main">
          <span class="room-name ellipsis-1">{{ room.name }}</span>
          <span class="room-desc ellipsis-1">{{ room.description || '暂无介绍' }}</span>
          <span class="room-meta">{{ room.memberCount }} 名成员 · {{ room.onlineCount }} 人在线</span>
        </div>
        <el-button size="small" type="primary" plain :loading="joiningId === room.id" @click="join(room)">
          加入
        </el-button>
      </li>
    </ul>
    <div v-if="hasMore && !loading" class="load-more">
      <el-button size="small" :loading="loadingMore" @click="pageIndex += 1; load(false)">加载更多</el-button>
    </div>
  </el-dialog>
</template>

<style scoped>
.toolbar {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.toolbar .el-input {
  flex: 1;
}

.create-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 12px;
  padding: 12px;
  border: 1px solid var(--border-line);
  border-radius: 10px;
  background: var(--bg-panel-subtle);
}

.create-form .el-button {
  align-self: flex-start;
}

.room-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 380px;
  overflow-y: auto;
}

.room-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 10px;
  border-radius: 10px;
  transition: background 0.15s;
}

.room-item:hover {
  background: var(--bg-hover);
}

.room-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.room-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
}

.room-desc {
  font-size: 12px;
  color: var(--text-secondary);
}

.room-meta {
  font-size: 11px;
  color: var(--text-placeholder);
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 10px 0 2px;
}
</style>
