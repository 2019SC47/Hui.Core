<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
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
const requireLogin = useRequireLogin();
const auth = useAuthStore();
const authors = useAuthorStore();

const userId = route.params.userId as string;
const activeTab = ref(0);
const stats = ref<{ followingCount: number; followerCount: number } | null>(null);
/** Core 暂无单人关注状态查询接口，按钮只反映本次会话内的操作结果 */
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
</script>

<template>
  <div class="user-page">
    <van-nav-bar title="个人主页" left-arrow fixed placeholder />

    <header class="user-head">
      <van-image
        v-if="author?.avatar"
        round
        width="60"
        height="60"
        :src="author.avatar"
        fit="cover"
      />
      <span v-else class="user-avatar-fallback">{{ displayName.slice(0, 1) }}</span>
      <div class="user-info">
        <h1 class="user-name">{{ displayName }}</h1>
        <p class="user-account">{{ author?.account ? `@${author.account}` : '用户' }}</p>
      </div>
      <van-button
        v-if="!isMe"
        class="user-follow"
        round
        size="small"
        :type="following ? 'default' : 'primary'"
        :loading="followBusy"
        @click="toggleFollow"
      >
        {{ following ? '已关注' : '关注' }}
      </van-button>
    </header>

    <div v-if="stats" class="user-stats">
      <span><b>{{ stats.followingCount }}</b> 关注</span>
      <span><b>{{ stats.followerCount }}</b> 粉丝</span>
    </div>

    <van-tabs v-model:active="activeTab" shrink line-width="20">
      <van-tab title="动态" />
      <van-tab title="主题" />
    </van-tabs>

    <div class="user-body">
      <template v-if="activeTab === 0">
        <StateBlock
          :loading="!posts.loaded.value && !posts.error.value"
          :error="!posts.loaded.value && posts.error.value"
          :empty="posts.loaded.value && posts.items.value.length === 0"
          empty-text="还没有发布过动态"
          @retry="posts.reload"
        >
          <van-list
            v-model:loading="posts.loading.value"
            :immediate-check="false"
            :finished="posts.finished.value"
            :error="posts.error.value"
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
          :error="!topics.loaded.value && topics.error.value"
          :empty="topics.loaded.value && topics.items.value.length === 0"
          empty-text="还没有发布过主题"
          @retry="topics.reload"
        >
          <van-list
            v-model:loading="topics.loading.value"
            :immediate-check="false"
            :finished="topics.finished.value"
            :error="topics.error.value"
            error-text="加载失败，点击重试"
            finished-text="没有更多了"
            @load="topics.load"
          >
            <router-link
              v-for="topic in topics.items.value"
              :key="topic.id"
              class="user-topic-row"
              :to="{ name: 'topic-detail', params: { id: topic.id } }"
            >
              <h2 class="user-topic-title">{{ topic.title }}</h2>
              <AuthorLine :user-id="topic.authorId" :created-at="topic.createdAt" :link="false" />
            </router-link>
          </van-list>
        </StateBlock>
      </template>
    </div>
  </div>
</template>

<style scoped>
.user-page {
  min-height: 100%;
  padding-bottom: 24px;
  background: var(--h5-card);
}

.user-head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
}

.user-avatar-fallback {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 60px;
  height: 60px;
  border-radius: 50%;
  background: #dfe5ee;
  color: var(--h5-text-secondary);
  font-size: 24px;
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
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-account {
  margin: 4px 0 0;
  color: var(--h5-text-secondary);
  font-size: 12px;
}

.user-follow {
  flex: none;
  min-width: 72px;
}

.user-stats {
  display: flex;
  gap: 24px;
  padding: 0 16px 16px;
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.user-stats b {
  margin-right: 4px;
  color: var(--h5-text);
  font-weight: 600;
}

.user-body {
  padding: 0 16px;
}

.user-topic-row {
  display: block;
  padding: 12px 0;
  border-bottom: 1px solid var(--h5-border);
  color: inherit;
  text-decoration: none;
}

.user-topic-title {
  margin: 0 0 8px;
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.5;
}
</style>
