<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Pointer, Star } from '@element-plus/icons-vue';

import {
  addComment,
  deleteComment,
  deletePost,
  getComments,
  getPost,
  toggleFavorite,
  toggleLike,
} from '@/api/modules/blog';
import CommentList from '@/components/CommentList.vue';
import ReportDialog from '@/components/ReportDialog.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import UserBadge from '@/components/UserBadge.vue';
import { useAuthStore } from '@/stores/auth';
import type { BlogCommentDto, BlogPostDetailDto } from '@/types/blog';
import { formatCount, formatRelativeTime } from '@/utils/format';

/** 博客详情与评论：对齐 Core /v1/blog/posts/{id} */

const COMMENT_PAGE_SIZE = 20;

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const postId = computed(() => String(route.params.id ?? ''));
const post = ref<BlogPostDetailDto | null>(null);
const comments = ref<BlogCommentDto[]>([]);
const commentPage = ref(1);
const commentTotal = ref(0);
const commentLoading = ref(false);
const loading = ref(true);
const failed = ref(false);
const actionLoading = ref(false);

const reportVisible = ref(false);
const reportTarget = ref({ type: 'blog', id: '', title: '' });

function openReport(target: { type: string; id: string; title: string }) {
  reportTarget.value = target;
  reportVisible.value = true;
}

const isAuthor = computed(
  () => auth.isLogin && auth.userId !== '' && auth.userId === post.value?.authorId,
);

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
    const targetPage = reset ? 1 : commentPage.value + 1;
    const result = await getComments(postId.value, targetPage, COMMENT_PAGE_SIZE);
    comments.value = reset ? [...result.items] : [...comments.value, ...result.items];
    commentPage.value = targetPage;
    commentTotal.value = result.totalCount;
  } finally {
    commentLoading.value = false;
  }
}

async function handleLike() {
  if (!post.value || actionLoading.value) return;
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
  if (!post.value || actionLoading.value) return;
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
    await ElMessageBox.confirm('博客、评论与互动会一并删除，确认删除？', '删除博客', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  await deletePost(post.value.id);
  ElMessage.success('已删除');
  void router.replace({ name: 'blog' });
}

async function handleCommentAdd(payload: {
  parentId: string | null;
  replyUserId: string | null;
  content: string;
}) {
  await addComment(postId.value, payload);
  ElMessage.success('评论成功');
  await loadComments(true);
  if (post.value) post.value.commentCount += 1;
}

async function handleCommentRemove(commentId: string) {
  await deleteComment(commentId);
  await loadComments(true);
  if (post.value) post.value.commentCount = commentTotal.value;
}

function handleCommentReport(commentId: string) {
  const comment = comments.value.find((item) => item.id === commentId);
  openReport({
    type: 'comment',
    id: commentId,
    title: comment ? `评论：${comment.content.slice(0, 40)}` : '评论',
  });
}

onMounted(() => {
  void load();
});
</script>

<template>
  <div class="blog-detail-page">
    <div class="inner">
      <StateLoading v-if="loading" :rows="8" />
      <StateError v-else-if="failed" description="博客加载失败" @retry="load" />
      <StateEmpty v-else-if="!post" description="博客不存在或未发布" />
      <template v-else>
        <nav class="breadcrumb">
          <a @click="router.push({ name: 'blog' })">博客</a>
          <span class="sep">/</span>
          <span class="current">{{ post.title }}</span>
        </nav>

        <article class="post-card glass-effect">
          <h1 class="post-title">{{ post.title }}</h1>
          <div class="post-meta">
            <UserBadge :user-id="post.authorId" :size="24" />
            <span class="dot">·</span>
            <span>{{ formatRelativeTime(post.publishedAt ?? post.createdAt) }}</span>
            <span class="dot">·</span>
            <span>{{ formatCount(post.viewCount) }} 阅读</span>
            <template v-if="isAuthor">
              <span class="dot">·</span>
              <button
                type="button"
                class="link-btn"
                @click="router.push({ name: 'blog-edit', params: { id: post.id } })"
              >
                编辑
              </button>
              <button type="button" class="link-btn danger" @click="handleDeletePost">删除</button>
            </template>
          </div>
          <div v-if="post.tags && post.tags.length" class="post-tags">
            <span v-for="tag in post.tags" :key="tag.id" class="chip">#{{ tag.name }}</span>
          </div>
          <img v-if="post.cover" class="post-cover" :src="post.cover" alt="" />
          <div class="post-content">{{ post.content }}</div>
          <div class="post-actions">
            <button
              type="button"
              class="action-btn"
              :class="{ active: post.liked }"
              :disabled="actionLoading"
              @click="handleLike"
            >
              <el-icon><Pointer /></el-icon>
              点赞 {{ formatCount(post.likeCount) }}
            </button>
            <button
              type="button"
              class="action-btn"
              :class="{ active: post.favorited }"
              :disabled="actionLoading"
              @click="handleFavorite"
            >
              <el-icon><Star /></el-icon>
              收藏 {{ formatCount(post.favoriteCount) }}
            </button>
            <button
              v-if="!isAuthor"
              type="button"
              class="action-btn plain"
              @click="openReport({ type: 'blog', id: post.id, title: post.title })"
            >
              举报
            </button>
          </div>
        </article>

        <section class="comment-card glass-effect">
          <h2 class="comment-title">评论（{{ post.commentCount }}）</h2>
          <CommentList
            :comments="comments"
            @add="handleCommentAdd"
            @remove="handleCommentRemove"
            @report="handleCommentReport"
          />
          <div v-if="comments.length < commentTotal" class="comment-more">
            <el-button size="small" :loading="commentLoading" @click="loadComments(false)">
              加载更多评论
            </el-button>
          </div>
        </section>

        <ReportDialog
          v-model="reportVisible"
          :target-type="reportTarget.type"
          :target-id="reportTarget.id"
          :target-title="reportTarget.title"
        />
      </template>
    </div>
  </div>
</template>


<style scoped>
.blog-detail-page {
  height: 100%;
  overflow: auto;
  background: var(--bg-app);
}

.inner {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 860px;
  margin: 0 auto;
  padding: 20px 24px 32px;
}

.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-secondary);
}

.breadcrumb a {
  cursor: pointer;
  color: var(--text-secondary);
  transition: color 0.15s ease;
}

.breadcrumb a:hover {
  color: var(--el-color-primary);
}

.breadcrumb .sep {
  opacity: 0.5;
}

.breadcrumb .current {
  color: var(--text-primary);
  font-weight: 500;
}

.post-card,
.comment-card {
  padding: 24px 28px;
  border: 1px solid var(--border-line);
  border-radius: 10px;
}

.post-title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
}

.post-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
  font-size: 12px;
  color: var(--text-secondary);
}

.post-meta .dot {
  opacity: 0.5;
}

.link-btn {
  border: none;
  background: transparent;
  color: var(--el-color-primary);
  cursor: pointer;
  font-size: 12px;
  padding: 0 4px;
}

.link-btn.danger {
  color: var(--el-color-danger);
}

.post-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}

.chip {
  font-size: 12px;
  color: var(--el-color-primary);
}

.post-cover {
  width: 100%;
  max-height: 360px;
  object-fit: cover;
  border-radius: 12px;
  margin-top: 16px;
}

.post-content {
  margin-top: 20px;
  font-size: 14px;
  line-height: 1.8;
  color: var(--text-primary);
  white-space: pre-wrap;
  word-break: break-word;
}

.post-actions {
  display: flex;
  justify-content: center;
  gap: 16px;
  margin-top: 32px;
  padding-top: 20px;
  border-top: 1px solid var(--border-line);
}

.action-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 20px;
  border-radius: 20px;
  border: 1px solid var(--border-line);
  background: var(--bg-panel);
  color: var(--text-primary);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.action-btn:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

.action-btn.active {
  background: var(--el-color-primary);
  border-color: var(--el-color-primary);
  color: #fff;
}

.action-btn.plain {
  color: var(--text-secondary);
}

.action-btn.plain:hover {
  border-color: var(--el-color-danger);
  color: var(--el-color-danger);
}

.comment-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.comment-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.comment-more {
  display: flex;
  justify-content: center;
  padding-top: 8px;
}
</style>

