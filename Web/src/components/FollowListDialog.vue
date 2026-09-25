<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';

import StateEmpty from '@/components/StateEmpty.vue';
import StateLoading from '@/components/StateLoading.vue';
import Pagination from '@/components/Pagination.vue';
import { getFollowers, getFollowing, unfollow } from '@/api/modules/social';
import { useAuthStore } from '@/stores/auth';
import { formatRelativeTime } from '@/utils/format';
import type { FollowUserDto } from '@/types/social';

const PAGE_SIZE = 10;

const props = defineProps<{
  userId: string;
  type: 'following' | 'followers';
}>();

const visible = defineModel<boolean>('visible', { required: true });

const router = useRouter();
const auth = useAuthStore();

const list = ref<FollowUserDto[]>([]);
const total = ref(0);
const pageIndex = ref(1);
const loading = ref(false);
const operatingId = ref('');

const title = computed(() => (props.type === 'following' ? '关注列表' : '粉丝列表'));
const isViewerSelf = computed(() => auth.isLogin && auth.userId === props.userId);

watch(visible, (opened) => {
  if (opened) {
    load(1);
  }
});

async function load(targetPage: number) {
  loading.value = true;
  try {
    const result =
      props.type === 'following'
        ? await getFollowing(props.userId, targetPage, PAGE_SIZE)
        : await getFollowers(props.userId, targetPage, PAGE_SIZE);
    list.value = result.items;
    total.value = result.totalCount;
    pageIndex.value = result.pageIndex;
  } finally {
    loading.value = false;
  }
}

async function handleUnfollow(userId: string) {
  if (operatingId.value) return;
  operatingId.value = userId;
  try {
    await unfollow(userId);
    await load(pageIndex.value);
  } finally {
    operatingId.value = '';
  }
}

function openSpace(userId: string) {
  visible.value = false;
  router.push(`/space/${userId}`);
}

function displayName(user: FollowUserDto) {
  return user.nickname || user.name || user.account || user.userId.slice(0, 8);
}
</script>

<template>
  <el-dialog v-model="visible" :title="title" width="440px">
    <StateLoading v-if="loading" :rows="4" />
    <StateEmpty v-else-if="!list.length" :description="type === 'following' ? '还没有关注任何人' : '还没有粉丝'" />
    <template v-else>
      <ul class="follow-list">
        <li v-for="user in list" :key="user.userId" class="follow-item">
          <img v-if="user.avatar" class="follow-avatar" :src="user.avatar" :alt="displayName(user)" />
          <span v-else class="follow-avatar follow-avatar-fallback">{{ displayName(user).slice(0, 1) }}</span>
          <div class="follow-main" @click="openSpace(user.userId)">
            <span class="follow-name">{{ displayName(user) }}</span>
            <span class="follow-time">{{ formatRelativeTime(user.followedAt) }}</span>
          </div>
          <button
            v-if="isViewerSelf && type === 'following'"
            type="button"
            class="more-btn"
            :disabled="operatingId === user.userId"
            @click="handleUnfollow(user.userId)"
          >
            取消关注
          </button>
        </li>
      </ul>
      <Pagination :total="total" :page-index="pageIndex" :page-size="PAGE_SIZE" @change="load" />
    </template>
  </el-dialog>
</template>

<style scoped>
.follow-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.follow-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.follow-item:last-child {
  border-bottom: none;
}

.follow-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}

.follow-avatar-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--el-color-primary);
  color: #fff;
  font-size: 16px;
  font-weight: 600;
}

.follow-main {
  flex: 1;
  min-width: 0;
  cursor: pointer;
}

.follow-main:hover .follow-name {
  color: var(--el-color-primary);
}

.follow-name {
  display: block;
  font-size: 14px;
  color: var(--text-primary);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.follow-time {
  display: block;
  margin-top: 2px;
  font-size: 12px;
  color: var(--text-secondary);
}

.more-btn {
  padding: 0;
  border: 0;
  background: transparent;
  font-size: 12px;
  color: var(--text-regular);
  cursor: pointer;
  flex-shrink: 0;
}

.more-btn:hover {
  color: var(--el-color-primary);
}
</style>
