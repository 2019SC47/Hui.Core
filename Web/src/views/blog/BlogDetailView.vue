<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';

import CommentList from '@/components/CommentList.vue';
import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import UserBadge from '@/components/UserBadge.vue';
import {
  addComment,
  deleteComment,
  deletePost,
  getComments,
  getPost,
  toggleFavorite,
  toggleLike,
} from '@/api/modules/blog';
import { useAuthStore } from '@/stores/auth';
import { formatCount, formatRelativeTime } from '@/utils/format';
import type { BlogCommentDto, BlogPostDetailDto } from '@/types/blog';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const postId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''));
const post = ref<BlogPostDetailDto | null>(null);
const comments = ref<BlogCommentDto[]>([]);
const commentPage = ref(1);
const commentTotal = ref(0);
const commentLoading = ref(false);
const COMMENT_PAGE_SIZE = 20;
const loading = ref(true);
const failed = ref(false);
const actionLoading = ref(false);

const isAuthor = computed(() => auth.isLogin && auth.userId !== '' && auth.userId === post.value?.authorId);

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    post.value = await getPost(postId.value);
    await loadComments(true);
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function loadComments(reset = false) {
  if (commentLoading.value) return;
  if (!reset && comments.value.length >= commentTotal.value) return;

  commentLoading.value = true;
  try {
    const pageIndex = reset ? 1 : commentPage.value + 1;
    const result = await getComments(postId.value, pageIndex, COMMENT_PAGE_SIZE);
    comments.value = reset ? [...result.items] : comments.value.concat(result.items);
    commentPage.value = pageIndex;
    commentTotal.value = result.totalCount;
  } finally {
    commentLoading.value = false;
  }
}

onMounted(load);

function requireLogin(): boolean {
  if (auth.isLogin) return true;
  ElMessage.warning('请先登录');
  router.push({ path: '/login', query: { redirect: route.fullPath } });
  return false;
}

async function handleLike() {
  if (!requireLogin() || !post.value || actionLoading.value) return;
  actionLoading.value = true;
  try {
    const result = await toggleLike(post.value.id);
    post.value.liked = result.active;
    post.value.likeCount = result.count;
  } finally {
    actionLoading.value = false;
  }
}

async function handleFavorite() {
  if (!requireLogin() || !post.value || actionLoading.value) return;
  actionLoading.value = true;
  try {
    const result = await toggleFavorite(post.value.id);
    post.value.favorited = result.active;
    post.value.favoriteCount = result.count;
  } finally {
    actionLoading.value = false;
  }
}

async function handleDeletePost() {
  if (!isAuthor.value || !post.value) return;
  try {
    await ElMessageBox.confirm('博客、评论与点赞收藏会一起删除，无法恢复。确定删除吗？', '删除博客', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  await deletePost(post.value.id);
  ElMessage.success('已删除');
  router.replace('/blog');
}

async function handleCommentAdd(payload: { parentId: string | null; replyUserId: string | null; content: string }) {
  if (!requireLogin()) return;
  await addComment(postId.value, payload);
  ElMessage.success('评论成功');
  await loadComments(true);
  if (post.value) post.value.commentCount += 1;
}

async function handleCommentRemove(commentId: string) {
  await deleteComment(commentId);
  // 删除根评论会级联删子回复，以重载后的列表为准
  await loadComments(true);
  if (post.value) post.value.commentCount = commentTotal.value;
}
</script>

<template>
  <PageContainer>
    <StateLoading v-if="loading" :rows="10" />
    <StateError v-else-if="failed" @retry="load" />
    <template v-else-if="post">
      <nav class="breadcrumb">
        <router-link to="/blog">博客</router-link>
      </nav>

      <article class="post-card">
        <h1 class="post-title">{{ post.title }}</h1>
        <div class="post-meta">
          <UserBadge :user-id="post.authorId" :size="26" />
          <span>{{ formatRelativeTime(post.publishedAt ?? post.createdAt) }}</span>
          <span>{{ formatCount(post.viewCount) }} 阅读</span>
          <template v-if="isAuthor">
            <button type="button" class="link-btn" @click="router.push(`/blog/edit/${post.id}`)">编辑</button>
            <button type="button" class="link-btn danger" @click="handleDeletePost">删除</button>
          </template>
        </div>
        <div v-if="post.tags.length" class="post-tags">
          <span v-for="tag in post.tags" :key="tag.id" class="tag-chip">{{ tag.name }}</span>
        </div>
        <div class="post-content">{{ post.content }}</div>
        <div class="post-actions">
          <button type="button" class="action-btn" :class="{ active: post.liked }" @click="handleLike">
            点赞 {{ formatCount(post.likeCount) }}
          </button>
          <button type="button" class="action-btn" :class="{ active: post.favorited }" @click="handleFavorite">
            收藏 {{ formatCount(post.favoriteCount) }}
          </button>
        </div>
      </article>

      <section class="comment-card">
        <h2 class="comment-title">评论（{{ post.commentCount }}）</h2>
        <CommentList :comments="comments" @add="handleCommentAdd" @remove="handleCommentRemove" />
        <div v-if="comments.length < commentTotal" class="comment-more">
          <button type="button" class="more-btn" :disabled="commentLoading" @click="loadComments(false)">
            {{ commentLoading ? '加载中…' : '加载更多评论' }}
          </button>
        </div>
      </section>
    </template>
    <StateEmpty v-else description="博客不存在或未发布" />
  </PageContainer>
</template>

<style scoped>
.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-size: 13px;
  color: var(--text-secondary);
}

.breadcrumb a {
  color: var(--text-regular);
}

.breadcrumb a:hover {
  color: var(--el-color-primary);
}

.post-card,
.comment-card {
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  padding: 24px 28px;
}

.comment-card {
  margin-top: 16px;
}

.comment-more {
  margin-top: 16px;
  text-align: center;
}

.more-btn {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--el-color-primary);
  cursor: pointer;
}

.more-btn:disabled {
  color: var(--text-secondary);
  cursor: default;
}

.post-title {
  margin: 0 0 14px;
  font-size: 22px;
  line-height: 1.4;
  color: var(--text-primary);
}

.post-meta {
  display: flex;
  align-items: center;
  gap: 14px;
  font-size: 13px;
  color: var(--text-secondary);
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

.link-btn.danger:hover {
  color: var(--el-color-danger);
}

.post-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 14px;
}

.tag-chip {
  padding: 1px 8px;
  border-radius: 4px;
  background: var(--el-color-primary-light-9);
  font-size: 11px;
  line-height: 18px;
  color: var(--el-color-primary);
}

.post-content {
  margin-top: 18px;
  font-size: 15px;
  line-height: 1.8;
  color: var(--text-primary);
  white-space: pre-wrap;
  word-break: break-word;
}

.post-actions {
  display: flex;
  gap: 12px;
  margin-top: 24px;
}

.action-btn {
  padding: 6px 18px;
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

.comment-title {
  margin: 0 0 8px;
  font-size: 16px;
  color: var(--text-primary);
}
</style>
