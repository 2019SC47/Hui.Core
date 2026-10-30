<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';

import FollowListDialog from '@/components/FollowListDialog.vue';
import CommentList from '@/components/CommentList.vue';
import MentionInput from '@/components/MentionInput.vue';
import MentionText from '@/components/MentionText.vue';
import PageContainer from '@/components/PageContainer.vue';
import Pagination from '@/components/Pagination.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import UserBadge from '@/components/UserBadge.vue';
import VideoCard from '@/components/VideoCard.vue';
import * as blogApi from '@/api/modules/blog';
import * as chatApi from '@/api/modules/chat';
import * as forumApi from '@/api/modules/forum';
import {
  addComment,
  deleteComment,
  deletePost,
  getComments,
  getPosts,
  savePost,
  toggleLike,
} from '@/api/modules/space';
import * as socialApi from '@/api/modules/social';
import { getProfile, getUsersBatch } from '@/api/modules/user';
import { getVideos } from '@/api/modules/video';
import { useAuthStore } from '@/stores/auth';
import type { VideoDto } from '@/types/video';
import { formatCount, formatRelativeTime } from '@/utils/format';
import type { BlogPostDto } from '@/types/blog';
import type { ForumTopicDto } from '@/types/forum';
import type { AddSpaceCommentInput, SpaceCommentDto, SpacePostDto } from '@/types/space';
import type { MentionInput as MentionInputDto } from '@/types/mention';
import type { FollowStatsDto, FollowStateDto } from '@/types/social';
import type { UserBriefDto, UserProfileDto } from '@/types/user';

const PAGE_SIZE = 10;

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const routeUserId = computed(() => (typeof route.params.userId === 'string' ? route.params.userId : ''));
const isSelf = computed(() => auth.isLogin && auth.userId !== '' && auth.userId === routeUserId.value);

// ---- 资料卡 ----
const profileLoading = ref(true);
const profileFailed = ref(false);
const selfProfile = ref<UserProfileDto | null>(null);
const brief = ref<UserBriefDto | null>(null);

const displayName = computed(() => {
  if (isSelf.value && selfProfile.value) {
    return selfProfile.value.nickname || selfProfile.value.name || selfProfile.value.account || routeUserId.value.slice(0, 8);
  }
  return brief.value?.nickname || brief.value?.account || routeUserId.value.slice(0, 8);
});
const avatarUrl = computed(() => (isSelf.value ? selfProfile.value?.avatar : brief.value?.avatar) ?? '');
const accountText = computed(() => (isSelf.value ? selfProfile.value?.account : brief.value?.account) ?? '');
const bioText = computed(() => (isSelf.value ? selfProfile.value?.bio : '') ?? '');

async function loadProfile() {
  profileLoading.value = true;
  profileFailed.value = false;
  selfProfile.value = null;
  brief.value = null;
  try {
    if (isSelf.value) {
      selfProfile.value = await getProfile();
    } else {
      const list = await getUsersBatch([routeUserId.value]);
      brief.value = list[0] ?? null;
    }
  } catch {
    profileFailed.value = true;
  } finally {
    profileLoading.value = false;
  }
}

function goEditProfile() {
  router.push(`/space/${routeUserId.value}/edit`);
}

// ---- 关注 ----
const followStats = ref<FollowStatsDto | null>(null);
const followState = ref<FollowStateDto | null>(null);
const followSubmitting = ref(false);
const messaging = ref(false);
const followDialogVisible = ref(false);
const followDialogType = ref<'following' | 'followers'>('following');

const following = computed(() => followState.value?.isFollowing ?? false);

// 统计匿名可读，关注状态需登录；任一项失败都不影响资料卡展示
async function loadFollowInfo() {
  followStats.value = null;
  followState.value = null;
  try {
    followStats.value = await socialApi.getFollowStats(routeUserId.value);
  } catch {
    followStats.value = null;
  }
  if (!auth.isLogin) return;
  try {
    followState.value = await socialApi.getFollowState(routeUserId.value);
  } catch {
    followState.value = null;
  }
}

function openFollowList(type: 'following' | 'followers') {
  followDialogType.value = type;
  followDialogVisible.value = true;
}

async function handleFollow() {
  if (followSubmitting.value) return;
  if (!requireLogin()) return;
  const targetUserId = routeUserId.value;
  const shouldFollow = !following.value;
  const followedBy = followState.value?.isFollowedBy ?? false;
  followSubmitting.value = true;
  try {
    if (shouldFollow) {
      await socialApi.follow(targetUserId);
      ElMessage.success('关注成功');
    } else {
      await socialApi.unfollow(targetUserId);
      ElMessage.success('已取消关注');
    }
    // 统计刷新是第二次请求，弱网下可能失败；写操作已成功时不能把按钮显示回相反状态
    await loadFollowInfo();
    if (!followState.value && auth.isLogin && routeUserId.value === targetUserId) {
      followState.value = {
        userId: targetUserId,
        isFollowing: shouldFollow,
        isFollowedBy: followedBy,
      };
    }
  } finally {
    followSubmitting.value = false;
  }
}

async function handleBlock() {
  if (!requireLogin()) return;
  try {
    await ElMessageBox.confirm('拉黑后会解除双方的关注关系，确定拉黑该用户吗？', '拉黑用户', {
      type: 'warning',
      confirmButtonText: '拉黑',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  await socialApi.block(routeUserId.value);
  ElMessage.success('已拉黑');
  await loadFollowInfo();
}

// 私聊会话按对方用户取到 sessionId，聊天页支持 ?session= 直达
async function handleSendMessage() {
  if (!requireLogin() || messaging.value) return;
  messaging.value = true;
  try {
    const sessionId = await chatApi.createPrivate(routeUserId.value);
    router.push({ path: '/chat', query: { session: sessionId } });
  } finally {
    messaging.value = false;
  }
}

// ---- Tab 调度 ----
const TAB_NAMES = ['posts', 'blogs', 'topics', 'works', 'favorites'];
const activeTab = ref(
  typeof route.query.tab === 'string' && TAB_NAMES.includes(route.query.tab) ? route.query.tab : 'posts',
);
const loadedTabs = new Set<string>();

function loadTab(tab: string) {
  if (loadedTabs.has(tab)) return;
  loadedTabs.add(tab);
  if (tab === 'posts') loadPosts(1);
  else if (tab === 'blogs') loadBlogs(1);
  else if (tab === 'topics') loadTopics(1);
  else if (tab === 'works') loadWorks(1);
}

watch(activeTab, (tab) => {
  loadTab(tab);
  if (route.query.tab !== tab) {
    router.replace({ query: { ...route.query, tab } });
  }
});

function requireLogin(): boolean {
  if (auth.isLogin) return true;
  ElMessage.warning('请先登录');
  router.push({ path: '/login', query: { redirect: route.fullPath } });
  return false;
}

// ---- 动态 ----
const posts = ref<SpacePostDto[]>([]);
const postsTotal = ref(0);
const postsPage = ref(1);
const postsLoading = ref(false);
const postsFailed = ref(false);

// 列表 DTO 无 liked，点赞态本地维护
const likedMap = ref<Record<string, boolean>>({});
const likingIds = ref(new Set<string>());
const expandedPostId = ref('');
const commentsByPost = ref<Record<string, SpaceCommentDto[]>>({});
const commentsLoading = ref<Record<string, boolean>>({});
const COMMENT_PAGE_SIZE = 20;
const commentPages = ref<Record<string, number>>({});
const commentTotals = ref<Record<string, number>>({});

async function loadPosts(pageIndex: number) {
  postsLoading.value = true;
  postsFailed.value = false;
  try {
    const page = await getPosts({ userId: routeUserId.value, pageIndex, pageSize: PAGE_SIZE });
    posts.value = page.items;
    postsTotal.value = page.totalCount;
    postsPage.value = page.pageIndex;
  } catch {
    postsFailed.value = true;
  } finally {
    postsLoading.value = false;
  }
}

// ---- 发布动态 ----
const publishContent = ref('');
const publishMentions = ref<MentionInputDto[]>([]);
const publishVisibility = ref(0);
const publishImages = ref<string[]>([]);
const imageUrl = ref('');
const publishing = ref(false);

function addImage() {
  const url = imageUrl.value.trim();
  if (!url) return;
  if (publishImages.value.length >= 9) {
    ElMessage.warning('最多 9 张图片');
    return;
  }
  publishImages.value.push(url);
  imageUrl.value = '';
}

async function submitPost() {
  if (publishing.value) return;
  const content = publishContent.value.trim();
  if (!content && publishImages.value.length === 0) {
    ElMessage.warning('文字和图片不能同时为空');
    return;
  }
  publishing.value = true;
  try {
    await savePost({
      content,
      visibility: publishVisibility.value,
      images: [...publishImages.value],
      mentions: publishMentions.value,
    });
    ElMessage.success('发布成功');
    publishContent.value = '';
    publishMentions.value = [];
    publishImages.value = [];
    publishVisibility.value = 0;
    loadedTabs.add('posts');
    await loadPosts(1);
  } finally {
    publishing.value = false;
  }
}

async function handleLike(post: SpacePostDto) {
  if (!requireLogin() || likingIds.value.has(post.id)) return;
  likingIds.value.add(post.id);
  try {
    const result = await toggleLike(post.id);
    post.likeCount = result.count;
    likedMap.value[post.id] = result.active;
  } finally {
    likingIds.value.delete(post.id);
  }
}

async function handleDeletePost(post: SpacePostDto) {
  try {
    await ElMessageBox.confirm('删除后无法恢复，确定删除该动态吗？', '删除动态', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  await deletePost(post.id);
  ElMessage.success('已删除');
  await loadPosts(postsPage.value);
}

async function toggleComments(post: SpacePostDto) {
  if (expandedPostId.value === post.id) {
    expandedPostId.value = '';
    return;
  }
  expandedPostId.value = post.id;
  if (!commentsByPost.value[post.id]) {
    await loadComments(post.id);
  }
}

async function loadComments(postId: string, reset = true) {
  if (commentsLoading.value[postId]) return;

  commentsLoading.value[postId] = true;
  try {
    const pageIndex = reset ? 1 : (commentPages.value[postId] ?? 1) + 1;
    const result = await getComments(postId, pageIndex, COMMENT_PAGE_SIZE);
    const loaded = commentsByPost.value[postId] ?? [];
    commentsByPost.value[postId] = reset ? [...result.items] : loaded.concat(result.items);
    commentPages.value[postId] = pageIndex;
    commentTotals.value[postId] = result.totalCount;
  } finally {
    commentsLoading.value[postId] = false;
  }
}

async function handleCommentAdd(postId: string, payload: AddSpaceCommentInput, done: (succeeded: boolean) => void) {
  if (!requireLogin()) {
    done(false);
    return;
  }
  try {
    await addComment(postId, payload);
  } catch {
    done(false);
    return;
  }
  done(true);
  ElMessage.success('评论成功');
  await loadComments(postId);
  syncCommentCount(postId);
}

async function handleCommentRemove(postId: string, commentId: string) {
  await deleteComment(commentId);
  // 删除根评论会级联删子回复，以重载后的总数为准
  await loadComments(postId);
  syncCommentCount(postId);
}

function syncCommentCount(postId: string) {
  const post = posts.value.find((item) => item.id === postId);
  if (post) post.commentCount = commentTotals.value[postId] ?? 0;
}

// ---- 博客 ----
const blogs = ref<BlogPostDto[]>([]);
const blogsTotal = ref(0);
const blogsPage = ref(1);
const blogsLoading = ref(false);
const blogsFailed = ref(false);

async function loadBlogs(pageIndex: number) {
  blogsLoading.value = true;
  blogsFailed.value = false;
  try {
    const page = await blogApi.getPosts({ authorId: routeUserId.value, pageIndex, pageSize: PAGE_SIZE });
    blogs.value = page.items;
    blogsTotal.value = page.totalCount;
    blogsPage.value = page.pageIndex;
  } catch {
    blogsFailed.value = true;
  } finally {
    blogsLoading.value = false;
  }
}

// ---- 主题 ----
const topics = ref<ForumTopicDto[]>([]);
const topicsTotal = ref(0);
const topicsPage = ref(1);
const topicsLoading = ref(false);
const topicsFailed = ref(false);

async function loadTopics(pageIndex: number) {
  topicsLoading.value = true;
  topicsFailed.value = false;
  try {
    const page = await forumApi.getTopics({ authorId: routeUserId.value, pageIndex, pageSize: PAGE_SIZE });
    topics.value = page.items;
    topicsTotal.value = page.totalCount;
    topicsPage.value = page.pageIndex;
  } catch {
    topicsFailed.value = true;
  } finally {
    topicsLoading.value = false;
  }
}

// ---- 视频投稿 ----
const works = ref<VideoDto[]>([]);
const worksTotal = ref(0);
const worksPage = ref(1);
const worksLoading = ref(false);
const worksFailed = ref(false);

async function loadWorks(pageIndex: number) {
  worksLoading.value = true;
  worksFailed.value = false;
  try {
    const page = await getVideos({ authorId: routeUserId.value, pageIndex, pageSize: 8 });
    works.value = page.items || [];
    worksTotal.value = page.totalCount || 0;
    worksPage.value = page.pageIndex || 1;
  } catch {
    worksFailed.value = true;
    works.value = [];
  } finally {
    worksLoading.value = false;
  }
}

// ---- 初始化与路由变化 ----
function resetAndLoad() {
  loadedTabs.clear();
  if (!['posts', 'blogs', 'topics', 'works'].includes(activeTab.value)) {
    activeTab.value = 'posts';
  }
  loadedTabs.add(activeTab.value);
  expandedPostId.value = '';
  commentsByPost.value = {};
  commentPages.value = {};
  commentTotals.value = {};
  loadProfile();
  loadFollowInfo();
  loadTab(activeTab.value);
}

watch(routeUserId, resetAndLoad);

// 列表内取消关注后刷新资料卡统计
watch(followDialogVisible, (opened) => {
  if (!opened) {
    loadFollowInfo();
  }
});

onMounted(resetAndLoad);
</script>

<template>
  <PageContainer>
    <StateLoading v-if="profileLoading" :rows="6" />
    <StateError v-else-if="profileFailed" @retry="loadProfile" />
    <template v-else>
      <section class="profile-card">
        <img v-if="avatarUrl" class="profile-avatar" :src="avatarUrl" :alt="displayName" />
        <span v-else class="profile-avatar profile-avatar-fallback">{{ displayName.slice(0, 1).toUpperCase() }}</span>
        <div class="profile-info">
          <h1 class="profile-name">{{ displayName }}</h1>
          <p v-if="accountText" class="profile-account">账号：{{ accountText }}</p>
          <p class="profile-bio">{{ bioText || '这个人很懒，什么都没写' }}</p>
          <div v-if="followStats" class="profile-stats">
            <button type="button" class="stat-btn" @click="openFollowList('following')">
              关注 {{ formatCount(followStats.followingCount) }}
            </button>
            <button type="button" class="stat-btn" @click="openFollowList('followers')">
              粉丝 {{ formatCount(followStats.followerCount) }}
            </button>
            <span v-if="!isSelf && following" class="stat-flag">已关注</span>
            <span v-else-if="!isSelf && followState?.isFollowedBy" class="stat-flag">关注了你</span>
          </div>
        </div>
        <div class="profile-actions">
          <el-button v-if="isSelf" @click="goEditProfile">编辑资料</el-button>
          <template v-else>
            <el-button
              :type="following ? 'default' : 'primary'"
              :loading="followSubmitting"
              @click="handleFollow"
            >
              {{ following ? '已关注' : '+ 关注' }}
            </el-button>
            <el-button :loading="messaging" @click="handleSendMessage">发消息</el-button>
            <el-dropdown trigger="click" @command="handleBlock">
              <el-button class="more-action">···</el-button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item command="block">拉黑用户</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </template>
        </div>
      </section>

      <el-tabs v-model="activeTab" class="space-tabs">
        <el-tab-pane label="动态" name="posts">
          <template v-if="isSelf">
            <section class="publisher">
              <MentionInput
                v-model="publishContent"
                v-model:mentions="publishMentions"
                type="textarea"
                :rows="3"
                :maxlength="1000"
                show-word-limit
                placeholder="分享点什么…"
              />
              <div class="publisher-image-row">
                <el-input
                  v-model="imageUrl"
                  size="small"
                  placeholder="粘贴图片链接（文件上传待 Storage 接入）"
                  @keyup.enter="addImage"
                />
                <el-button size="small" @click="addImage">添加图片</el-button>
                <span class="image-count">{{ publishImages.length }}/9</span>
              </div>
              <div v-if="publishImages.length" class="publisher-chips">
                <el-tag v-for="(img, index) in publishImages" :key="index" closable @close="publishImages.splice(index, 1)">
                  图片 {{ index + 1 }}
                </el-tag>
              </div>
              <div class="publisher-foot">
                <el-select v-model="publishVisibility" size="small" class="visibility-select">
                  <el-option label="公开" :value="0" />
                  <el-option label="好友可见" :value="2" />
                  <el-option label="仅自己" :value="1" />
                </el-select>
                <el-button type="primary" size="small" :loading="publishing" @click="submitPost">发布</el-button>
              </div>
            </section>
          </template>

          <StateLoading v-if="postsLoading" :rows="5" />
          <StateError v-else-if="postsFailed" @retry="loadPosts(postsPage)" />
          <StateEmpty v-else-if="!posts.length" description="还没有动态" />
          <template v-else>
            <article v-for="post in posts" :key="post.id" class="post-card">
              <div class="post-head">
                <span class="post-time">{{ formatRelativeTime(post.createdAt) }}</span>
                <span v-if="isSelf && post.visibility === 1" class="post-tag">仅自己</span>
                <span v-else-if="isSelf && post.visibility === 2" class="post-tag">好友可见</span>
                <button v-if="isSelf" type="button" class="link-btn danger" @click="handleDeletePost(post)">删除</button>
              </div>
              <div v-if="post.content" class="post-content">
                <MentionText :content="post.content" :mentions="post.mentions" @click-mention="(id) => router.push(`/space/${id}`)" />
              </div>
              <div v-if="post.images.length" class="post-images" :class="`img-count-${post.images.length}`">
                <img v-for="(img, index) in post.images" :key="index" :src="img" loading="lazy" alt="" />
              </div>
              <div class="post-actions">
                <button
                  type="button"
                  class="action-btn"
                  :class="{ active: likedMap[post.id] }"
                  :disabled="likingIds.has(post.id)"
                  @click="handleLike(post)"
                >
                  点赞 {{ formatCount(post.likeCount) }}
                </button>
                <button type="button" class="action-btn" @click="toggleComments(post)">
                  评论 {{ formatCount(post.commentCount) }}
                </button>
              </div>
              <div v-if="expandedPostId === post.id" class="post-comment-area">
                <StateLoading v-if="commentsLoading[post.id]" :rows="2" />
                <template v-else>
                  <CommentList
                    :comments="commentsByPost[post.id] ?? []"
                    @add="(payload, done) => handleCommentAdd(post.id, payload, done)"
                    @remove="(commentId) => handleCommentRemove(post.id, commentId)"
                  />
                  <div v-if="(commentsByPost[post.id] ?? []).length < (commentTotals[post.id] ?? 0)" class="comment-more">
                    <button type="button" class="more-btn" @click="loadComments(post.id, false)">加载更多评论</button>
                  </div>
                </template>
              </div>
            </article>
            <Pagination
              :total="postsTotal"
              :page-index="postsPage"
              :page-size="PAGE_SIZE"
              @change="loadPosts"
            />
          </template>
        </el-tab-pane>

        <el-tab-pane label="博客" name="blogs">
          <StateLoading v-if="blogsLoading" :rows="5" />
          <StateError v-else-if="blogsFailed" @retry="loadBlogs(blogsPage)" />
          <StateEmpty v-else-if="!blogs.length" description="还没有博客" />
          <template v-else>
            <div class="blog-list">
              <div v-for="post in blogs" :key="post.id" class="blog-item" @click="router.push(`/blog/${post.id}`)">
                <div class="blog-main">
                  <h3 class="blog-title">{{ post.title }}</h3>
                  <p class="blog-summary">{{ post.summary || '暂无摘要' }}</p>
                  <div class="blog-meta">
                    <span>{{ formatRelativeTime(post.publishedAt ?? post.createdAt) }}</span>
                    <span>{{ formatCount(post.viewCount) }} 阅读</span>
                    <span>{{ formatCount(post.likeCount) }} 点赞</span>
                    <span>{{ formatCount(post.commentCount) }} 评论</span>
                  </div>
                </div>
                <img v-if="post.cover" class="blog-cover" :src="post.cover" loading="lazy" alt="" />
              </div>
            </div>
            <Pagination
              :total="blogsTotal"
              :page-index="blogsPage"
              :page-size="PAGE_SIZE"
              @change="loadBlogs"
            />
          </template>
        </el-tab-pane>

        <el-tab-pane label="主题" name="topics">
          <StateLoading v-if="topicsLoading" :rows="5" />
          <StateError v-else-if="topicsFailed" @retry="loadTopics(topicsPage)" />
          <StateEmpty v-else-if="!topics.length" description="还没有发过主题" />
          <template v-else>
            <div class="topic-list">
              <div
                v-for="topic in topics"
                :key="topic.id"
                class="topic-item"
                @click="router.push(`/forum/topic/${topic.id}`)"
              >
                <div class="topic-title-line">
                  <span v-if="topic.isTop" class="post-tag tag-top">置顶</span>
                  <span v-if="topic.status === 3" class="post-tag">已关闭</span>
                  <h3 class="topic-title">{{ topic.title }}</h3>
                </div>
                <div class="topic-meta">
                  <span>{{ formatRelativeTime(topic.createdAt) }}</span>
                  <span>{{ topic.replyCount }} 回复</span>
                  <span>{{ formatCount(topic.likeCount) }} 点赞</span>
                </div>
              </div>
            </div>
            <Pagination
              :total="topicsTotal"
              :page-index="topicsPage"
              :page-size="PAGE_SIZE"
              @change="loadTopics"
            />
          </template>
        </el-tab-pane>

        <el-tab-pane label="投稿" name="works">
          <StateLoading v-if="worksLoading" :rows="2" />
          <StateError v-else-if="worksFailed" message="视频投稿加载失败" @retry="loadWorks(1)" />
          <StateEmpty v-else-if="!works.length" description="暂无视频投稿" />
          <template v-else>
            <div class="works-grid">
              <VideoCard v-for="item in works" :key="item.id" :video="item" />
            </div>
            <Pagination
              v-if="worksTotal > 8"
              :total="worksTotal"
              :page-index="worksPage"
              :page-size="8"
              @change="loadWorks"
            />
          </template>
        </el-tab-pane>

        <el-tab-pane label="收藏" name="favorites">
          <div v-if="isSelf" class="space-fav-guide">
            <p class="fav-guide-tip">点击查看并管理你的全部收藏夹与已收藏的视频、专栏内容</p>
            <el-button type="primary" @click="router.push('/favorites')">前往我的收藏夹</el-button>
          </div>
          <StateEmpty v-else description="该用户暂未公开收藏夹" />
        </el-tab-pane>
      </el-tabs>

      <FollowListDialog
        v-model:visible="followDialogVisible"
        :user-id="routeUserId"
        :type="followDialogType"
      />
    </template>
  </PageContainer>
</template>

<style scoped>
.profile-card {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 28px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
}

.profile-card,
.post-card,
.blog-item,
.topic-item {
  transition: border-color 0.15s, background-color 0.15s;
}

.profile-avatar {
  width: 80px;
  height: 80px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}

.profile-avatar-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--el-color-primary);
  color: #fff;
  font-size: 34px;
  font-weight: 600;
}

.profile-info {
  flex: 1;
  min-width: 0;
}

.profile-name {
  margin: 0;
  font-size: 22px;
  color: var(--text-primary);
}

.profile-account {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--text-secondary);
}

.profile-bio {
  margin: 8px 0 0;
  font-size: 13px;
  color: var(--text-regular);
}

.profile-stats {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 10px;
  font-size: 13px;
}

.stat-btn {
  padding: 0;
  border: 0;
  background: transparent;
  font-size: 13px;
  color: var(--text-regular);
  cursor: pointer;
}

.stat-btn:hover {
  color: var(--el-color-primary);
}

.stat-flag {
  padding: 1px 8px;
  border-radius: 4px;
  background: var(--el-color-primary-light-9);
  font-size: 11px;
  line-height: 18px;
  color: var(--el-color-primary);
}

.profile-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.more-action {
  padding-left: 10px;
  padding-right: 10px;
}

.space-tabs {
  margin-top: 8px;
}

.publisher {
  padding: 16px;
  margin-bottom: 12px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
}

.publisher-image-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
}

.publisher-image-row .el-input {
  max-width: 420px;
}

.image-count {
  font-size: 12px;
  color: var(--text-secondary);
}

.publisher-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.publisher-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 12px;
}

.visibility-select {
  width: 120px;
}

.post-card {
  padding: 18px 20px;
  margin-bottom: 12px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
}

.profile-card:hover,
.post-card:hover {
  border-color: var(--el-color-primary-light-7);
}

.post-head {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--text-secondary);
}

.post-tag {
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--el-fill-color);
  font-size: 11px;
  line-height: 18px;
  color: var(--text-secondary);
}

.tag-top {
  background: var(--el-color-primary);
  color: #fff;
}

.link-btn {
  padding: 0;
  border: none;
  background: transparent;
  font-size: 12px;
  color: var(--text-regular);
  cursor: pointer;
}

.link-btn:hover {
  color: var(--el-color-primary);
}

.link-btn.danger {
  margin-left: auto;
}

.link-btn.danger:hover {
  color: var(--el-color-danger);
}

.post-content {
  margin-top: 10px;
  font-size: 14px;
  line-height: 1.7;
  color: var(--text-primary);
  white-space: pre-wrap;
  word-break: break-word;
}

.post-images {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  max-width: 480px;
  margin-top: 10px;
}

.post-images.img-count-1 {
  grid-template-columns: 1fr;
  max-width: 320px;
}

.post-images.img-count-2,
.post-images.img-count-4 {
  grid-template-columns: repeat(2, 1fr);
}

.post-images img {
  width: 100%;
  aspect-ratio: 1 / 1;
  border-radius: 6px;
  object-fit: cover;
  background: var(--el-fill-color-light);
}

.post-actions {
  display: flex;
  gap: 12px;
  margin-top: 12px;
}

.action-btn {
  padding: 4px 16px;
  border: 1px solid var(--el-border-color);
  border-radius: 999px;
  background: var(--bg-card);
  font-size: 13px;
  color: var(--text-regular);
  cursor: pointer;
}

.action-btn:hover {
  color: var(--el-color-primary);
  border-color: var(--el-color-primary-light-5);
}

.action-btn.active {
  background: var(--el-color-primary-light-9);
  border-color: var(--el-color-primary-light-5);
  color: var(--el-color-primary);
  font-weight: 600;
}

.post-comment-area {
  margin-top: 12px;
  padding-top: 4px;
  border-top: 1px solid var(--el-border-color-lighter);
}

.comment-more {
  padding: 12px 0 0;
  text-align: center;
}

.more-btn {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--el-color-primary);
  cursor: pointer;
}

.works-tip {
  margin: 0 0 12px;
  font-size: 12px;
  color: var(--text-secondary);
}

.works-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 16px;
}

.blog-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.blog-item {
  display: flex;
  gap: 16px;
  padding: 16px 18px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
  cursor: pointer;
}

.blog-item:hover {
  background: var(--bg-card-hover);
  border-color: var(--el-color-primary-light-5);
}

.blog-main {
  flex: 1;
  min-width: 0;
}

.blog-title {
  margin: 0;
  font-size: 16px;
  color: var(--text-primary);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.blog-summary {
  margin: 8px 0 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.blog-meta {
  display: flex;
  gap: 14px;
  margin-top: 10px;
  font-size: 12px;
  color: var(--text-secondary);
}

.blog-cover {
  width: 140px;
  height: 88px;
  border-radius: 8px;
  object-fit: cover;
  flex-shrink: 0;
  background: var(--el-fill-color-light);
}

.topic-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.topic-item {
  padding: 14px 18px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
  cursor: pointer;
}

.topic-item:hover {
  background: var(--bg-card-hover);
  border-color: var(--el-color-primary-light-5);
}

.topic-title-line {
  display: flex;
  align-items: center;
  gap: 8px;
}

.topic-title {
  margin: 0;
  font-size: 15px;
  font-weight: 500;
  color: var(--text-primary);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.topic-meta {
  display: flex;
  gap: 14px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--text-secondary);
}

.space-fav-guide {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 0;
  text-align: center;
}

.fav-guide-tip {
  margin-bottom: 16px;
  font-size: 14px;
  color: var(--text-secondary);
}

@media (max-width: 760px) {
  .profile-card {
    flex-wrap: wrap;
    padding: 20px;
  }

  .profile-actions {
    width: 100%;
  }

  .profile-actions .el-button:first-child {
    flex: 1;
  }

  .post-card,
  .blog-item,
  .topic-item {
    padding: 14px;
  }

  .post-images {
    max-width: 100%;
  }
}
</style>
