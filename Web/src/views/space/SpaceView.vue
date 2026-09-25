<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';

import CommentList from '@/components/CommentList.vue';
import PageContainer from '@/components/PageContainer.vue';
import Pagination from '@/components/Pagination.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import UserBadge from '@/components/UserBadge.vue';
import * as blogApi from '@/api/modules/blog';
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
import { getProfile, getUsersBatch } from '@/api/modules/user';
import { useAuthStore } from '@/stores/auth';
import { formatCount, formatRelativeTime } from '@/utils/format';
import type { BlogPostDto } from '@/types/blog';
import type { ForumTopicDto } from '@/types/forum';
import type { SpaceCommentDto, SpacePostDto } from '@/types/space';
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

function handleFollow() {
  ElMessage.info('「关注」为演示能力，好友关系待后续接入');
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
const expandedPostId = ref('');
const commentsByPost = ref<Record<string, SpaceCommentDto[]>>({});
const commentsLoading = ref<Record<string, boolean>>({});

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
    await savePost({ content, visibility: publishVisibility.value, images: [...publishImages.value] });
    ElMessage.success('发布成功');
    publishContent.value = '';
    publishImages.value = [];
    publishVisibility.value = 0;
    loadedTabs.add('posts');
    await loadPosts(1);
  } finally {
    publishing.value = false;
  }
}

async function handleLike(post: SpacePostDto) {
  if (!requireLogin()) return;
  const result = await toggleLike(post.id);
  post.likeCount = result.count;
  likedMap.value[post.id] = result.active;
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

async function loadComments(postId: string) {
  commentsLoading.value[postId] = true;
  try {
    commentsByPost.value[postId] = await getComments(postId);
  } finally {
    commentsLoading.value[postId] = false;
  }
}

async function handleCommentAdd(postId: string, payload: { parentId: string | null; replyUserId: string | null; content: string }) {
  if (!requireLogin()) return;
  await addComment(postId, payload);
  ElMessage.success('评论成功');
  commentsByPost.value[postId] = await getComments(postId);
  const post = posts.value.find((item) => item.id === postId);
  if (post) post.commentCount = commentsByPost.value[postId].length;
}

async function handleCommentRemove(postId: string, commentId: string) {
  await deleteComment(commentId);
  // 删除根评论会级联删子回复，以重载后的列表为准
  commentsByPost.value[postId] = await getComments(postId);
  const post = posts.value.find((item) => item.id === postId);
  if (post) post.commentCount = commentsByPost.value[postId].length;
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

// ---- 初始化与路由变化 ----
function resetAndLoad() {
  loadedTabs.clear();
  if (!['posts', 'blogs', 'topics'].includes(activeTab.value)) {
    activeTab.value = 'posts';
  }
  loadedTabs.add(activeTab.value);
  expandedPostId.value = '';
  commentsByPost.value = {};
  loadProfile();
  loadTab(activeTab.value);
}

watch(routeUserId, resetAndLoad);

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
        </div>
        <div class="profile-actions">
          <el-button v-if="isSelf" @click="goEditProfile">编辑资料</el-button>
          <el-button v-else type="primary" @click="handleFollow">+ 关注</el-button>
        </div>
      </section>

      <el-tabs v-model="activeTab" class="space-tabs">
        <el-tab-pane label="动态" name="posts">
          <template v-if="isSelf">
            <section class="publisher">
              <el-input
                v-model="publishContent"
                type="textarea"
                :rows="3"
                maxlength="1000"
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
              <div v-if="post.content" class="post-content">{{ post.content }}</div>
              <div v-if="post.images.length" class="post-images" :class="`img-count-${post.images.length}`">
                <img v-for="(img, index) in post.images" :key="index" :src="img" loading="lazy" alt="" />
              </div>
              <div class="post-actions">
                <button type="button" class="action-btn" :class="{ active: likedMap[post.id] }" @click="handleLike(post)">
                  点赞 {{ formatCount(post.likeCount) }}
                </button>
                <button type="button" class="action-btn" @click="toggleComments(post)">
                  评论 {{ formatCount(post.commentCount) }}
                </button>
              </div>
              <div v-if="expandedPostId === post.id" class="post-comment-area">
                <StateLoading v-if="commentsLoading[post.id]" :rows="2" />
                <CommentList
                  v-else
                  :comments="commentsByPost[post.id] ?? []"
                  @add="(payload) => handleCommentAdd(post.id, payload)"
                  @remove="(commentId) => handleCommentRemove(post.id, commentId)"
                />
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
          <StateEmpty description="演示占位：视频模块未接入，投稿列表暂不可用" />
        </el-tab-pane>

        <el-tab-pane label="收藏" name="favorites">
          <StateEmpty description="演示占位：收藏聚合接口未提供（agents交流/20260925-141200 需求③）" />
        </el-tab-pane>
      </el-tabs>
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
  border-radius: 10px;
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

.profile-actions {
  flex-shrink: 0;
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
  border-radius: 10px;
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
  border-radius: 10px;
  cursor: pointer;
}

.blog-item:hover {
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
  border-radius: 10px;
  cursor: pointer;
}

.topic-item:hover {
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
</style>
