<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showToast } from 'vant';

import * as socialApi from '@/api/modules/social';
import FollowRow from '@/components/FollowRow.vue';
import StateBlock from '@/components/StateBlock.vue';
import { usePagedList } from '@/composables/usePagedList';
import { useRequireLogin } from '@/composables/useRequireLogin';
import { useAuthStore } from '@/stores/auth';
import { formatTime } from '@/utils/format';
import type { FollowUserDto } from '@/types/social';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const requireLogin = useRequireLogin();
/** 同一时间只允许一行在提交 */
const followBusy = ref('');

const userId = computed(() => String(route.params.userId || ''));
/** 老项目把关注 / 粉丝做成导航栏里的页签，两页共用一份顶栏；路由参数是唯一来源 */
const type = computed(() => (route.params.type === 'followers' ? 'followers' : 'following'));

const following = usePagedList<FollowUserDto>((pageIndex, pageSize) =>
  socialApi.getFollowing(userId.value, pageIndex, pageSize),
);
const followers = usePagedList<FollowUserDto>((pageIndex, pageSize) =>
  socialApi.getFollowers(userId.value, pageIndex, pageSize),
);

const active = computed(() => (type.value === 'followers' ? followers : following));
const activeIndex = computed(() => (type.value === 'followers' ? 1 : 0));

function tabTitle(name: '关注' | '粉丝', list: typeof following) {
  return list.totalCount.value ? `${name} ${list.totalCount.value}` : name;
}

// 页签数据只在首次进入时拉，切到另一个页签时再补
function ensureLoaded(target: 'following' | 'followers') {
  const list = target === 'following' ? following : followers;
  if (!list.loaded.value) {
    void list.reload();
  }
}

function selectTab(index: number) {
  const next = index === 1 ? 'followers' : 'following';
  if (next !== type.value) {
    void router.replace({ name: 'user-follow-list', params: { userId: userId.value, type: next } });
  }
}

function relationText(item: FollowUserDto) {
  const time = formatTime(item.followedAt);
  if (!time) {
    return '';
  }
  return type.value === 'followers' ? `${time} 关注了你` : `${time} 关注`;
}

function openUser(targetUserId: string) {
  void router.push({ name: 'user-home', params: { userId: targetUserId } });
}

/** 列表行的关系由服务端批量补齐，操作后本地翻转，不再逐行打 follow-state */
async function toggleFollow(targetId: string) {
  if (!requireLogin() || followBusy.value) {
    return;
  }
  const item = active.value.items.value.find((row) => row.userId === targetId);
  if (!item || item.isFollowing === null) {
    return;
  }
  followBusy.value = targetId;
  try {
    if (item.isFollowing) {
      await socialApi.unfollow(targetId);
      item.isFollowing = false;
      showToast('已取消关注');
    } else {
      await socialApi.follow(targetId);
      item.isFollowing = true;
      showToast('已关注');
    }
  } finally {
    followBusy.value = '';
  }
}

ensureLoaded(type.value);

watch(type, (next) => {
  ensureLoaded(next);
});

// 同一组件实例会被复用到另一个 userId，两页数据都要作废重取
watch(userId, () => {
  following.loaded.value = false;
  followers.loaded.value = false;
  following.items.value = [];
  followers.items.value = [];
  ensureLoaded(type.value);
});
</script>

<template>
  <div class="follow-page">
    <van-nav-bar left-arrow fixed placeholder @click-left="router.back()">
      <template #title>
        <van-tabs :active="activeIndex" shrink line-width="16" @update:active="selectTab">
          <van-tab :title="tabTitle('关注', following)" />
          <van-tab :title="tabTitle('粉丝', followers)" />
        </van-tabs>
      </template>
    </van-nav-bar>

    <StateBlock
      :loading="!active.loaded.value && !active.error.value"
      :error="active.error.value && !active.items.value.length"
      :empty="active.loaded.value && !active.error.value && active.items.value.length === 0"
      :empty-text="type === 'followers' ? '还没有粉丝' : '还没有关注任何人'"
      @retry="active.reload"
    >
      <van-list
        v-model:loading="active.loading.value"
        v-model:error="active.error.value"
        class="follow-list"
        :immediate-check="false"
        :finished="active.finished.value"
        error-text="加载失败，点击重试"
        finished-text="没有更多了"
        @load="active.load"
      >
        <FollowRow
          v-for="item in active.items.value"
          :key="item.userId"
          :item="item"
          :relation="relationText(item)"
          :show-action="item.isFollowing !== null && item.userId !== auth.userId"
          :busy="followBusy === item.userId"
          @open="openUser"
          @toggle="toggleFollow"
        />
      </van-list>
    </StateBlock>
  </div>
</template>

<style scoped>
.follow-page {
  min-height: 100%;
  padding-bottom: var(--h5-gap-lg);
  background: var(--h5-bg);
}

/* 页签嵌在 46px 导航里，去掉自带底线与外边距 */
.follow-page :deep(.van-nav-bar__title) {
  max-width: none;
  padding: 0;
}

.follow-page :deep(.van-tabs__wrap) {
  height: 46px;
}

.follow-page :deep(.van-tabs__nav) {
  padding: 0;
}

.follow-list {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  overflow: hidden;
  background: var(--h5-card);
  border-radius: var(--h5-radius-card);
}
</style>
