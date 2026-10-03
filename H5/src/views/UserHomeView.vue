<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showConfirmDialog, showToast } from 'vant';

import * as blogApi from '@/api/modules/blog';
import * as chatApi from '@/api/modules/chat';
import * as forumApi from '@/api/modules/forum';
import * as socialApi from '@/api/modules/social';
import * as spaceApi from '@/api/modules/space';
import * as userApi from '@/api/modules/user';
import * as videoApi from '@/api/modules/video';
import AuthorLine from '@/components/AuthorLine.vue';
import BlogPostCard from '@/components/BlogPostCard.vue';
import PostCard from '@/components/PostCard.vue';
import StateBlock from '@/components/StateBlock.vue';
import UserHomeHeader from '@/components/UserHomeHeader.vue';
import VideoCard from '@/components/VideoCard.vue';
import { usePagedList } from '@/composables/usePagedList';
import { useRequireLogin } from '@/composables/useRequireLogin';
import { useAuthStore } from '@/stores/auth';
import { profileFriendActions } from '@/utils/social';
import type { BlogPostDto } from '@/types/blog';
import type { ForumTopicDto } from '@/types/forum';
import type { FollowStateDto, FriendStateDto } from '@/types/social';
import type { SpacePostDto } from '@/types/space';
import type { PublicUserProfileDto } from '@/types/user';
import type { VideoDto } from '@/types/video';

const route = useRoute();
const router = useRouter();
const requireLogin = useRequireLogin();
const auth = useAuthStore();

const userId = route.params.userId as string;
/** 老项目 space 的页签含博客与动态；我的页面的入口用 ?tab= 深链 */
const activeTab = ref(tabIndex(String(route.query.tab ?? '')));

/** 未知深链值回落到动态，避免下标越界 */
function tabIndex(tab: string): number {
  return tab === 'topics' ? 1 : tab === 'blogs' ? 2 : tab === 'videos' ? 3 : 0;
}
const stats = ref<{ followingCount: number; followerCount: number } | null>(null);
/** Core 110500 补的匿名公开资料：简介 / 性别 / 注册时间，本人和他人主页同一个来源 */
const publicProfile = ref<PublicUserProfileDto | null>(null);
const followState = ref<FollowStateDto | null>(null);
const followBusy = ref(false);
const chatBusy = ref(false);

/** state 接口内联了双向待申请方向与 pendingRequestId；null 表示未取到（匿名或失败），不拿 false 冒充结论 */
const friendState = ref<FriendStateDto | null>(null);
const moreVisible = ref(false);
const requestBusy = ref(false);
const requestEditor = reactive({ visible: false, message: '' });

const isMe = computed(() => auth.userId === userId);
/** 公开资料是主页唯一的作者来源，匿名也能读，不再打批量用户接口 */
const displayName = computed(
  () => publicProfile.value?.nickname || publicProfile.value?.account || '社区用户',
);

/** 老项目 space 首页有三级关注文案：互相关注 / 已关注 / 被关注 / 关注 */
const following = computed(() => followState.value?.isFollowing ?? false);
const followedBy = computed(() => followState.value?.isFollowedBy ?? false);
const followText = computed(() => {
  if (following.value && followedBy.value) {
    return '互相关注';
  }
  if (following.value) {
    return '已关注';
  }
  if (followedBy.value) {
    return '被关注';
  }
  return '关注';
});

const remark = computed(() => publicProfile.value?.bio?.trim() ?? '');
const genderLabel = computed(() => {
  const gender = publicProfile.value?.gender;
  return gender === 1 ? '男' : gender === 2 ? '女' : '';
});
const joinedLabel = computed(() => {
  const value = publicProfile.value?.createdAt;
  if (!value) {
    return '';
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : `${date.getFullYear()} 年 ${date.getMonth() + 1} 月加入`;
});

const posts = usePagedList<SpacePostDto>((pageIndex, pageSize) =>
  spaceApi.getPosts({ pageIndex, pageSize, userId }),
);
const topics = usePagedList<ForumTopicDto>((pageIndex, pageSize) =>
  forumApi.getTopics({ pageIndex, pageSize, authorId: userId }),
);
const blogs = usePagedList<BlogPostDto>((pageIndex, pageSize) =>
  blogApi.getPosts({ pageIndex, pageSize, authorId: userId }),
);
/** 主页只展示已发布视频；草稿走「我的视频」的 scope=mine */
const videos = usePagedList<VideoDto>((pageIndex, pageSize) =>
  videoApi.getVideos({ pageIndex, pageSize, authorId: userId }),
);

onMounted(async () => {
  void userApi.getPublicProfile(userId).then((data) => {
    publicProfile.value = data;
  });
  stats.value = await socialApi.getFollowStats(userId).catch(() => null);
  // follow-state 与 friend-state 都需登录，匿名浏览主页时不请求，避免被 401 刷新流程打断
  if (!isMe.value && auth.isLogin) {
    followState.value = await socialApi.getFollowState(userId).catch(() => null);
    friendState.value = await socialApi.getFriendState(userId).catch(() => null);
  }
  void posts.reload();
  ensureTabLoaded(activeTab.value);
});

/** 主题、博客与视频只在切到页签或深链进入时才请求 */
function ensureTabLoaded(tab: number) {
  if (tab === 1 && !topics.loaded.value) {
    void topics.reload();
  }
  if (tab === 2 && !blogs.loaded.value) {
    void blogs.reload();
  }
  if (tab === 3 && !videos.loaded.value) {
    void videos.reload();
  }
}

watch(activeTab, ensureTabLoaded);

async function toggleFollow() {
  if (followBusy.value || !requireLogin()) {
    return;
  }
  followBusy.value = true;
  try {
    if (following.value) {
      await socialApi.unfollow(userId);
      showToast('已取消关注');
    } else {
      await socialApi.follow(userId);
      showToast('已关注');
    }
    // Core 没有 Toggle 与单向查询，操作后重新读关注关系与计数
    followState.value = await socialApi.getFollowState(userId).catch(() => followState.value);
    stats.value = await socialApi.getFollowStats(userId).catch(() => stats.value);
  } finally {
    followBusy.value = false;
  }
}

async function openChat() {
  if (chatBusy.value || !requireLogin()) {
    return;
  }
  chatBusy.value = true;
  try {
    const sessionId = await chatApi.createPrivate(userId);
    void router.push({ name: 'chat-detail', params: { sessionId } });
  } catch {
    // 失败提示由 http 拦截器统一 toast
  } finally {
    chatBusy.value = false;
  }
}

function openFollowList(type: 'following' | 'followers') {
  void router.push({
    name: 'user-follow-list',
    params: { userId, type },
  });
}

function openProfileEdit() {
  void router.push({ name: 'profile-edit' });
}

/* ---------- 好友 / 拉黑动作（「更多」面板） ---------- */

interface MoreAction {
  name: string;
  key: string;
  color?: string;
}

/**
 * 未取到 state 时（匿名或首次请求失败）只能回落到「加好友」，由服务端兜底重复提交；
 * 取到 state 后按真实 pending 方向给唯一入口，不再靠报错文案猜状态。
 */
const moreActions = computed<MoreAction[]>(() => [
  ...profileFriendActions(
    friendState.value ?? {
      isFriend: false,
      hasPendingRequestFromMe: false,
      hasPendingRequestToMe: false,
    },
  ),
  { name: '加入黑名单', key: 'block', color: '#ee0a24' },
]);

function openMore(): void {
  moreVisible.value = true;
  // 进页时未登录或请求失败的兜底：打开面板再补一次，确保动作项不是凭空的「加好友」
  if (!friendState.value) {
    void socialApi.getFriendState(userId).then((state) => {
      friendState.value = state;
    });
  }
}

async function refreshFriendState(): Promise<void> {
  friendState.value = await socialApi.getFriendState(userId).catch(() => friendState.value);
}

async function onMoreSelect(action: MoreAction): Promise<void> {
  moreVisible.value = false;
  if (!requireLogin()) {
    return;
  }
  if (action.key === 'add') {
    requestEditor.visible = true;
    return;
  }
  if (action.key === 'cancel') {
    await cancelPendingRequest();
    return;
  }
  if (action.key === 'accept') {
    await acceptPendingRequest();
    return;
  }
  if (action.key === 'remove') {
    await removeFriend();
    return;
  }
  if (action.key === 'block') {
    await blockVisitor();
  }
}

/** 撤回走自己发出的那条 pendingRequestId；服务端只接受 FromUserId 为本人且仍待处理的申请 */
async function cancelPendingRequest(): Promise<void> {
  const requestId = friendState.value?.pendingRequestId;
  if (!requestId) {
    return;
  }
  try {
    await showConfirmDialog({ title: '撤回申请', message: '撤回后对方需要重新发送申请。' });
  } catch {
    return;
  }
  try {
    await socialApi.cancelFriendRequest(requestId);
    showToast('已撤回');
  } catch {
    // 申请可能已被对方处理，失败文案由拦截器 toast
  }
  await refreshFriendState();
}

/** pendingRequestId 就是对方发来的那条申请，直接接受，不必绕去好友申请页 */
async function acceptPendingRequest(): Promise<void> {
  const requestId = friendState.value?.pendingRequestId;
  if (!requestId) {
    return;
  }
  try {
    await socialApi.acceptFriendRequest(requestId);
    showToast('已成为好友');
  } catch {
    // 失败提示由 http 拦截器统一 toast
  }
  await refreshFriendState();
}

async function submitFriendRequest(): Promise<void> {
  if (requestBusy.value) {
    return;
  }
  requestBusy.value = true;
  try {
    // 200 + 裸 Guid，这里不消费返回值；失败（已有待处理申请/已是好友/拉黑关系）由拦截器 toast 服务端文案
    await socialApi.sendFriendRequest(userId, requestEditor.message.trim() || undefined);
    showToast('申请已发送');
    requestEditor.visible = false;
    requestEditor.message = '';
    // 重读 state，「更多」面板的入口立刻变成「撤回申请」
    await refreshFriendState();
  } catch {
    // 失败提示由 http 拦截器统一 toast
  } finally {
    requestBusy.value = false;
  }
}

async function removeFriend(): Promise<void> {
  try {
    await showConfirmDialog({
      title: '删除好友',
      message: `删除 ${displayName.value} 会同时解除双向好友关系，不影响关注。`,
      confirmButtonColor: '#ee0a24',
    });
  } catch {
    return;
  }
  try {
    await socialApi.deleteFriend(userId);
    // 成为好友前服务端不允许存在待处理申请，删除后本地直接落到无任何关系的形状
    friendState.value = {
      userId,
      isFriend: false,
      pendingRequestId: null,
      hasPendingRequestFromMe: false,
      hasPendingRequestToMe: false,
    };
    showToast('已删除');
  } catch {
    // 失败提示由 http 拦截器统一 toast
  }
}

async function blockVisitor(): Promise<void> {
  try {
    await showConfirmDialog({
      title: '加入黑名单',
      message:
        '拉黑后，双方的关注和待处理的好友申请会解除，好友关系仍会保留。需要断开的联系要再单独删除好友。',
      confirmButtonColor: '#ee0a24',
    });
  } catch {
    return;
  }
  try {
    await socialApi.blockUser(userId);
    showToast('已拉黑');
    // Core 拉黑不解除好友关系，本地 isFriend 结论保持不变
    followState.value = await socialApi.getFollowState(userId).catch(() => followState.value);
    stats.value = await socialApi.getFollowStats(userId).catch(() => stats.value);
  } catch {
    // 失败提示由 http 拦截器统一 toast
  }
}
</script>

<template>
  <div class="user-page">
    <van-nav-bar class="nav-overlay" title="个人主页" left-arrow fixed>
      <!-- 匿名浏览不给「更多」入口：state 需登录，避免 401 刷新流程打断浏览 -->
      <template v-if="!isMe && auth.isLogin" #right>
        <van-icon name="ellipsis" size="20" @click="openMore" />
      </template>
    </van-nav-bar>
    <header class="cover cover--nav user-cover" />

    <UserHomeHeader
      :display-name="displayName"
      :account="publicProfile?.account ?? ''"
      :user-id="userId"
      :avatar="publicProfile?.avatar ?? ''"
      :following-count="stats?.followingCount ?? null"
      :follower-count="stats?.followerCount ?? null"
      :post-count="posts.loaded.value ? posts.totalCount.value : null"
      :remark="remark"
      :gender-label="genderLabel"
      :joined-label="joinedLabel"
      :is-me="isMe"
      :is-following="following"
      :follow-text="followText"
      :follow-busy="followBusy"
      :chat-busy="chatBusy"
      @toggle-follow="toggleFollow"
      @open-chat="openChat"
      @open-edit-profile="openProfileEdit"
      @open-follow-list="openFollowList"
    />

    <main class="user-main">
      <van-tabs v-model:active="activeTab" shrink line-width="20">
        <van-tab title="动态" />
        <van-tab title="主题" />
        <van-tab title="文章" />
        <van-tab title="视频" />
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

        <template v-else-if="activeTab === 1">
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
                <AuthorLine
                  :user-id="topic.authorId"
                  :name="topic.authorName"
                  :avatar="topic.authorAvatar"
                  :created-at="topic.createdAt"
                  :link="false"
                />
              </router-link>
            </van-list>
          </StateBlock>
        </template>
        <template v-else-if="activeTab === 2">
          <StateBlock
            :loading="!blogs.loaded.value && !blogs.error.value"
            :error="blogs.error.value && !blogs.items.value.length"
            :empty="blogs.loaded.value && !blogs.error.value && blogs.items.value.length === 0"
            empty-text="还没有发布过文章"
            @retry="blogs.reload"
          >
            <van-list
              v-model:loading="blogs.loading.value"
              v-model:error="blogs.error.value"
              class="user-blog-list"
              :immediate-check="false"
              :finished="blogs.finished.value"
              error-text="加载失败，点击重试"
              finished-text="没有更多了"
              @load="blogs.load"
            >
              <BlogPostCard v-for="post in blogs.items.value" :key="post.id" :post="post" />
            </van-list>
          </StateBlock>
        </template>
        <template v-else>
          <StateBlock
            :loading="!videos.loaded.value && !videos.error.value"
            :error="videos.error.value && !videos.items.value.length"
            :empty="videos.loaded.value && !videos.error.value && videos.items.value.length === 0"
            empty-text="还没有发布过视频"
            @retry="videos.reload"
          >
            <van-list
              v-model:loading="videos.loading.value"
              v-model:error="videos.error.value"
              class="card-list"
              :immediate-check="false"
              :finished="videos.finished.value"
              error-text="加载失败，点击重试"
              finished-text="没有更多了"
              @load="videos.load"
            >
              <VideoCard v-for="video in videos.items.value" :key="video.id" :video="video" />
            </van-list>
          </StateBlock>
        </template>
      </div>
    </main>

    <van-action-sheet
      v-model:show="moreVisible"
      :title="displayName"
      :actions="moreActions"
      cancel-text="取消"
      close-on-click-action
      @select="onMoreSelect"
    />

    <van-popup v-model:show="requestEditor.visible" position="bottom" round safe-area-inset-bottom>
      <div class="user-request-editor">
        <h2>发送好友申请</h2>
        <van-field
          v-model="requestEditor.message"
          label="附言"
          type="textarea"
          rows="2"
          autosize
          placeholder="介绍一下自己（可留空）"
        />
        <div class="user-request-editor-actions">
          <van-button block :disabled="requestBusy" @click="requestEditor.visible = false">取消</van-button>
          <van-button block type="primary" :loading="requestBusy" @click="submitFriendRequest">发送申请</van-button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<style scoped>
.user-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

/* 封面带只提供品牌底色，压图面板与浮出头像负责层次 */
.user-cover {
  min-height: var(--h5-cover);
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

/* 博客行是通栏结构，放进主页内容区时补一层卡片边界 */
.user-blog-list {
  overflow: hidden;
  background: var(--h5-card);
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-card);
}

.user-blog-list :deep(.blog-item:last-child) {
  border-bottom: 0;
}

.user-blog-list :deep(.van-list__loading),
.user-blog-list :deep(.van-list__finished-text),
.user-blog-list :deep(.van-list__error-text) {
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 40px;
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

/* 压图导航右侧的自绘图标跟随封面反白文字，不用默认灰 */
.user-page :deep(.van-nav-bar__right) {
  color: var(--h5-on-cover);
}

.user-request-editor {
  padding: var(--h5-gap-lg);
}

.user-request-editor h2 {
  margin: 0 0 var(--h5-gap-md);
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
}

.user-request-editor :deep(.van-field) {
  padding: var(--h5-gap-sm) 0;
}

.user-request-editor-actions {
  display: flex;
  gap: var(--h5-gap-md);
  margin-top: var(--h5-gap-lg);
}

.user-request-editor-actions .van-button {
  height: 44px;
}
</style>
