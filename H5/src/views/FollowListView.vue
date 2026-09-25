<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import * as socialApi from '@/api/modules/social';
import StateBlock from '@/components/StateBlock.vue';
import { usePagedList } from '@/composables/usePagedList';
import type { FollowUserDto } from '@/types/social';

const route = useRoute();
const router = useRouter();

const userId = computed(() => String(route.params.userId || ''));
const type = computed(() => (route.params.type === 'followers' ? 'followers' : 'following'));
const title = computed(() => (type.value === 'followers' ? '粉丝' : '关注'));

const list = usePagedList<FollowUserDto>((pageIndex, pageSize) =>
  type.value === 'followers'
    ? socialApi.getFollowers(userId.value, pageIndex, pageSize)
    : socialApi.getFollowing(userId.value, pageIndex, pageSize),
);

void list.reload();

function displayName(item: FollowUserDto) {
  return item.nickname || item.name || item.account || '社区用户';
}

function openUser(targetUserId: string) {
  void router.push({ name: 'user-home', params: { userId: targetUserId } });
}
</script>

<template>
  <div class="follow-page">
    <van-nav-bar :title="title" left-arrow fixed placeholder />

    <StateBlock
      :loading="!list.loaded.value && !list.error.value"
      :error="list.error.value && !list.items.value.length"
      :empty="list.loaded.value && !list.error.value && list.items.value.length === 0"
      :empty-text="type === 'followers' ? '还没有粉丝' : '还没有关注任何人'"
      @retry="list.reload"
    >
      <van-list
        v-model:loading="list.loading.value"
        v-model:error="list.error.value"
        :immediate-check="false"
        :finished="list.finished.value"
        error-text="加载失败，点击重试"
        finished-text="没有更多了"
        @load="list.load"
      >
        <button
          v-for="item in list.items.value"
          :key="item.userId"
          type="button"
          class="follow-row"
          @click="openUser(item.userId)"
        >
          <van-image v-if="item.avatar" round width="42" height="42" :src="item.avatar" fit="cover" />
          <span v-else class="follow-avatar">{{ displayName(item).slice(0, 1) }}</span>
          <span class="follow-main">
            <strong>{{ displayName(item) }}</strong>
            <small>@{{ item.account }}</small>
          </span>
        </button>
      </van-list>
    </StateBlock>
  </div>
</template>

<style scoped>
.follow-page {
  min-height: 100%;
  background: var(--h5-bg);
}

.follow-row {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border: 0;
  border-bottom: 1px solid var(--h5-border);
  background: var(--h5-card);
  text-align: left;
}

.follow-avatar {
  display: inline-flex;
  width: 42px;
  height: 42px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #eef4ff;
  color: var(--h5-primary);
  font-weight: 600;
}

.follow-main {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 4px;
}

.follow-main strong {
  overflow: hidden;
  color: var(--h5-text);
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.follow-main small {
  color: var(--h5-text-secondary);
  font-size: 12px;
}
</style>
