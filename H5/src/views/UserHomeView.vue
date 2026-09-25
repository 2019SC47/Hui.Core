<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showToast } from 'vant';

import * as forumApi from '@/api/modules/forum';
import * as socialApi from '@/api/modules/social';
import * as spaceApi from '@/api/modules/space';
import AuthorLine from '@/components/AuthorLine.vue';
import PostCard from '@/components/PostCard.vue';
import StateBlock from '@/components/StateBlock.vue';
import { usePagedList } from '@/composables/usePagedList';
import { useRequireLogin } from '@/composables/useRequireLogin';
import { useAuthStore } from '@/stores/auth';
import { useAuthorStore } from '@/stores/authors';
import type { ForumTopicDto } from '@/types/forum';
import type { SpacePostDto } from '@/types/space';

const route = useRoute();
const router = useRouter();
const requireLogin = useRequireLogin();
const auth = useAuthStore();
const authors = useAuthorStore();

const userId = route.params.userId as string;
const activeTab = ref(0);
const stats = ref<{ followingCount: number; followerCount: number } | null>(null);
const following = ref(false);
const followBusy = ref(false);

const isMe = computed(() => auth.userId === userId);
const author = computed(() => authors.pick(userId));
const displayName = computed(() => author.value?.nickname || author.value?.account || '社区用户');

const posts = usePagedList<SpacePostDto>((pageIndex, pageSize) =>
  spaceApi.getPosts({ pageIndex, pageSize, userId }),
);
const topics = usePagedList<ForumTopicDto>((pageIndex, pageSize) =>
  forumApi.getTopics({ pageIndex, pageSize, authorId: userId }),
);

onMounted(async () => {
  void authors.ensure([userId]).catch(() => undefined);
  stats.value = await socialApi.getFollowStats(userId).catch(() => null);
  // follow-state 需登录，匿名浏览主页时不请求，避免被 401 刷新流程打断
  if (!isMe.value && auth.isLogin) {
    const state = await socialApi.getFollowState(userId).catch(() => null);
    following.value = state?.isFollowing ?? false;
  }
  void posts.reload();
});

watch(activeTab, (tab) => {
  if (tab === 1 && !topics.loaded.value) {
    void topics.reload();
  }
});

async function toggleFollow() {
  if (followBusy.value || !requireLogin()) {
    return;
  }
  followBusy.value = true;
  try {
    if (following.value) {
      await socialApi.unfollow(userId);
      following.value = false;
      showToast('已取消关注');
    } else {
      await socialApi.follow(userId);
      following.value = true;
      showToast('已关注');
    }
    stats.value = await socialApi.getFollowStats(userId);
  } finally {
    followBusy.value = false;
  }
}

function openFollowList(type: 'following' | 'followers') {
  void router.push({
    name: 'user-follow-list',
    params: { userId, type },
  });
}
</script>

<template>
  <div class="user-page">
    <van-nav-bar class="nav-overlay" title="个人主页" left-arrow fixed />
    <header class="cover cover--nav user-cover" />

    <section class="sheet user-sheet">
      <div class="user-avatar">
        <van-image
          v-if="author?.avatar"
          class="avatar-ring"
          round
          width="64"
          height="64"
          :src="author.avatar"
          fit="cover"
        />
        <span v-else class="avatar-fb avatar-ring user-avatar-fallback">
          {{ displayName.slice(0, 1) }}
        </span>
      </div>

      <header class="user-head">
        <div class="user-info">
          <h1 class="user-name">{{ displayName }}</h1>
          <span class="chip user-account">{{ author?.account ? `@${author.account}` : '用户' }}</span>
        </div>
        <van-button
          v-if="!isMe"
          class="user-follow"
          round
          :type="following ? 'default' : 'primary'"
          :loading="followBusy"
          @click="toggleFollow"
        >
          {{ following ? '已关注' : '关注' }}
        </van-button>
      </header>

      <div v-if="stats" class="stat-row user-stats">
        <button type="button" class="stat" @click="openFollowList('following')">
          <b class="num">{{ stats.followingCount }}</b>
          关注
        </button>
        <button type="button" class="stat" @click="openFollowList('followers')">
          <b class="num">{{ stats.followerCount }}</b>
          粉丝
        </button>
      </div>
    </section>

    <main class="user-main">
      <van-tabs v-model:active="activeTab" shrink line-width="20">
        <van-tab title="动态" />
        <van-tab title="主题" />
      </van-tabs>

      <div class="user-body">
      <template v-if="activeTab === 0">
        <StateBlock
          :loading="!posts.loaded.value && !posts.error.value"
          :error="posts.error.value && !posts.items.value.length"
          :empty="posts.loaded.value && !posts.error.value && posts.items.value.length === 0"
          empty-text="还没有发布过动态"
          @retry="posts.reload"
        >
          <van-list
            v-model:loading="posts.loading.value"
            v-model:error="posts.error.value"
            class="card-list"
            :immediate-check="false"
            :finished="posts.finished.value"
            error-text="加载失败，点击重试"
            finished-text="没有更多了"
            @load="posts.load"
          >
            <PostCard v-for="post in posts.items.value" :key="post.id" :post="post" />
          </van-list>
        </StateBlock>
      </template>

      <template v-else>
        <StateBlock
          :loading="!topics.loaded.value && !topics.error.value"
          :error="topics.error.value && !topics.items.value.length"
          :empty="topics.loaded.value && !topics.error.value && topics.items.value.length === 0"
          empty-text="还没有发布过主题"
          @retry="topics.reload"
        >
          <van-list
            v-model:loading="topics.loading.value"
            v-model:error="topics.error.value"
            class="card-list"
            :immediate-check="false"
            :finished="topics.finished.value"
            error-text="加载失败，点击重试"
            finished-text="没有更多了"
            @load="topics.load"
          >
            <router-link
              v-for="topic in topics.items.value"
              :key="topic.id"
              class="user-topic-card card"
              :to="{ name: 'topic-detail', params: { id: topic.id } }"
            >
              <h2 class="user-topic-title">{{ topic.title }}</h2>
              <AuthorLine :user-id="topic.authorId" :created-at="topic.createdAt" :link="false" />
            </router-link>
          </van-list>
        </StateBlock>
      </template>
      </div>
    </main>
  </div>
</template>

<style scoped>
.user-page {
  min-height: 100%;
  padding-bottom: var(--h5-gap-xl);
  background: var(--h5-bg);
}

/* 封面带只提供品牌渐变底色，压图面板与浮出头像负责层次 */
.user-cover {
  min-height: var(--h5-cover);
}

.user-avatar {
  position: absolute;
  top: -40px;
  left: var(--h5-gap-md);
}

.user-avatar :deep(.van-image) {
  display: block;
}

.user-avatar-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  font-size: 26px;
}

.user-head {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  /* 头像浮在面板外，正文只保留等宽缩进 */
  min-height: 48px;
  padding-left: 76px;
}

.user-info {
  flex: 1;
  min-width: 0;
}

.user-name {
  margin: 0;
  overflow: hidden;
  font-size: 18px;
  font-weight: 600;
  line-height: 26px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-account {
  max-width: 100%;
  margin-top: var(--h5-gap-xs);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-follow {
  flex: none;
  min-width: 76px;
}

.user-stats {
  margin-top: var(--h5-gap-md);
  padding-top: var(--h5-gap-sm);
  border-top: 1px solid var(--h5-hairline);
}

.user-main {
  padding: 0 var(--h5-gap-lg);
}

.user-main :deep(.van-tabs__wrap) {
  margin: var(--h5-gap-lg) 0 var(--h5-gap-md);
}

.user-body {
  min-height: 160px;
}

.user-topic-card {
  display: block;
  padding: var(--h5-gap-md);
  color: inherit;
  text-decoration: none;
}

.user-topic-card:active {
  background: var(--h5-fill);
}

.user-topic-title {
  margin: 0 0 var(--h5-gap-sm);
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: 15px;
  font-weight: 600;
  line-height: 24px;
}
</style>
