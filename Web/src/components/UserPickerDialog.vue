<script setup lang="ts">
import { ref, watch } from 'vue';

import StateEmpty from '@/components/StateEmpty.vue';
import StateLoading from '@/components/StateLoading.vue';
import { getFriends, searchUsers } from '@/api/modules/social';
import type { FriendDto, SocialUserDto } from '@/types/social';

const PAGE_SIZE = 20;

const visible = defineModel<boolean>('visible', { required: true });

const emit = defineEmits<{
  select: [userId: string];
}>();

const keyword = ref('');
const friends = ref<FriendDto[]>([]);
const results = ref<SocialUserDto[]>([]);
const loading = ref(false);
const searching = ref(false);

watch(visible, (opened) => {
  if (opened) {
    keyword.value = '';
    results.value = [];
    void loadFriends();
  }
});

async function loadFriends() {
  loading.value = true;
  try {
    friends.value = await getFriends();
  } finally {
    loading.value = false;
  }
}

async function search() {
  const text = keyword.value.trim();
  if (!text) {
    results.value = [];
    return;
  }
  searching.value = true;
  try {
    const page = await searchUsers({ keyword: text, pageIndex: 1, pageSize: PAGE_SIZE });
    results.value = page.items;
  } finally {
    searching.value = false;
  }
}

function pick(userId: string) {
  visible.value = false;
  emit('select', userId);
}

function displayName(user: SocialUserDto) {
  return user.nickname || user.name || user.account || user.userId.slice(0, 8);
}

// 搜索结果才带关系字段，好友列表默认展示好友标签
function relationTags(user: SocialUserDto, isFriendList: boolean) {
  const tags: string[] = [];
  if (isFriendList || user.isFriend) tags.push('好友');
  if (user.isFollowing) tags.push('已关注');
  if (user.isFollowedBy) tags.push('关注了你');
  return tags;
}
</script>

<template>
  <el-dialog v-model="visible" title="选择联系人" width="460px">
    <div class="picker-search">
      <el-input v-model="keyword" placeholder="搜索用户（留空显示好友）" clearable @keyup.enter="search" />
      <el-button type="primary" :loading="searching" @click="search">搜索</el-button>
    </div>

    <StateLoading v-if="loading || searching" :rows="4" />

    <template v-else-if="results.length">
      <ul class="picker-list">
        <li v-for="user in results" :key="user.userId" class="picker-item" @click="pick(user.userId)">
          <img v-if="user.avatar" class="picker-avatar" :src="user.avatar" :alt="displayName(user)" />
          <span v-else class="picker-avatar picker-avatar-fallback">{{ displayName(user).slice(0, 1) }}</span>
          <div class="picker-main">
            <span class="picker-name">{{ displayName(user) }}</span>
            <span v-if="relationTags(user, false).length" class="picker-tags">
              <em v-for="tag in relationTags(user, false)" :key="tag">{{ tag }}</em>
            </span>
          </div>
        </li>
      </ul>
    </template>

    <template v-else-if="friends.length">
      <ul class="picker-list">
        <li v-for="user in friends" :key="user.userId" class="picker-item" @click="pick(user.userId)">
          <img v-if="user.avatar" class="picker-avatar" :src="user.avatar" :alt="displayName(user)" />
          <span v-else class="picker-avatar picker-avatar-fallback">{{ displayName(user).slice(0, 1) }}</span>
          <div class="picker-main">
            <span class="picker-name">{{ displayName(user) }}</span>
            <span v-if="relationTags(user, true).length" class="picker-tags">
              <em v-for="tag in relationTags(user, true)" :key="tag">{{ tag }}</em>
            </span>
          </div>
        </li>
      </ul>
    </template>

    <StateEmpty v-else description="没有好友，试试搜索用户" />
  </el-dialog>
</template>

<style scoped>
.picker-search {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.picker-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.picker-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 8px;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.15s;
}

.picker-item:hover {
  background: var(--bg-card-hover);
}

.picker-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}

.picker-avatar-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--el-color-primary);
  color: #fff;
  font-size: 16px;
  font-weight: 600;
}

.picker-main {
  flex: 1;
  min-width: 0;
}

.picker-name {
  display: block;
  font-size: 14px;
  color: var(--text-primary);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.picker-item:hover .picker-name {
  color: var(--el-color-primary);
}

.picker-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 2px;
}

.picker-tags em {
  padding: 0 6px;
  border-radius: 4px;
  background: var(--el-color-primary-light-9);
  font-size: 11px;
  font-style: normal;
  line-height: 18px;
  color: var(--el-color-primary);
}
</style>
