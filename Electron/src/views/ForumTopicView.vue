<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Pointer, Star } from '@element-plus/icons-vue';

import {
  addReply,
  deleteReply,
  deleteTopic,
  getBoards,
  getReplies,
  getTopic,
  toggleFavorite,
  toggleLike,
} from '@/api/modules/forum';
import CommentList from '@/components/CommentList.vue';
import ReportDialog from '@/components/ReportDialog.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import UserBadge from '@/components/UserBadge.vue';
import { useAuthStore } from '@/stores/auth';
import type { ForumReplyDto, ForumTopicDetailDto } from '@/types/forum';
import { formatCount, formatRelativeTime } from '@/utils/format';

/** 论坛主题详情与回复：对齐 Core /v1/forum/topics/{id} */

const REPLY_PAGE_SIZE = 20;

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const topicId = computed(() => String(route.params.id ?? ''));
const topic = ref<ForumTopicDetailDto | null>(null);
const replies = ref<ForumReplyDto[]>([]);
const boards = ref<{ id: string; name: string }[]>([]);
const loading = ref(true);
const failed = ref(false);
const actionLoading = ref(false);
const replyPage = ref(1);
const replyTotal = ref(0);
const replyLoading = ref(false);

const reportVisible = ref(false);
const reportTarget = ref({ type: 'forum', id: '', title: '' });

function openReport(target: { type: string; id: string; title: string }) {
  reportTarget.value = target;
  reportVisible.value = true;
}

const boardName = computed(
  () => boards.value.find((b) => b.id === topic.value?.boardId)?.name ?? '',
);

const isAuthor = computed(
  () => auth.isLogin && auth.userId !== '' && auth.userId === topic.value?.authorId,
);

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    try {
      boards.value = await getBoards();
    } catch {
      boards.value = [];
    }
    topic.value = await getTopic(topicId.value);
    await loadReplies(true);
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function loadReplies(reset = false) {
  if (replyLoading.value) return;
  if (!reset && replies.value.length >= replyTotal.value) return;

  replyLoading.value = true;
  try {
    const targetPage = reset ? 1 : replyPage.value + 1;
    const result = await getReplies(topicId.value, targetPage, REPLY_PAGE_SIZE);
    replies.value = reset ? [...result.items] : [...replies.value, ...result.items];
    replyPage.value = targetPage;
    replyTotal.value = result.totalCount;
  } finally {
    replyLoading.value = false;
  }
}

async function handleLike() {
  if (!topic.value || actionLoading.value) return;
  actionLoading.value = true;
  try {
    const result = await toggleLike(topic.value.id);
    topic.value.liked = result.active;
    topic.value.likeCount = result.count;
  } finally {
    actionLoading.value = false;
  }
}

async function handleFavorite() {
  if (!topic.value || actionLoading.value) return;
  actionLoading.value = true;
  try {
    const result = await toggleFavorite(topic.value.id);
    topic.value.favorited = result.active;
    topic.value.favoriteCount = result.count;
  } finally {
    actionLoading.value = false;
  }
}

async function handleDeleteTopic() {
  if (!isAuthor.value || !topic.value) return;
  try {
    await ElMessageBox.confirm('删除后无法恢复，确认删除该主题？', '删除主题', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  await deleteTopic(topic.value.id);
  ElMessage.success('已删除');
  void router.replace({ name: 'forum' });
}

async function handleReplyAdd(payload: {
  parentId: string | null;
  replyUserId: string | null;
  content: string;
}) {
  await addReply(topicId.value, payload);
  ElMessage.success('回复成功');
  await loadReplies(true);
  if (topic.value) topic.value.replyCount = replyTotal.value;
}

async function handleReplyRemove(replyId: string) {
  await deleteReply(replyId);
  await loadReplies(true);
  if (topic.value) topic.value.replyCount = replyTotal.value;
}

function handleReplyReport(replyId: string) {
  const reply = replies.value.find((item) => item.id === replyId);
  openReport({
    type: 'comment',
    id: replyId,
    title: reply ? `回复：${reply.content.slice(0, 40)}` : '回复',
  });
}

onMounted(() => {
  void load();
});
</script>

<template>
  <div class="forum-topic-page">
    <div class="inner">
      <StateLoading v-if="loading" :rows="8" />
      <StateError v-else-if="failed" description="主题加载失败" @retry="load" />
      <StateEmpty v-else-if="!topic" description="主题不存在或已删除" />
      <template v-else>
        <nav class="breadcrumb">
          <a @click="router.push({ name: 'forum' })">论坛</a>
          <template v-if="boardName">
            <span class="sep">/</span>
            <span>{{ boardName }}</span>
          </template>
          <span class="sep">/</span>
          <span class="current">{{ topic.title }}</span>
        </nav>

        <article class="topic-card glass-effect">
          <h1 class="topic-title">
            <span v-if="topic.isTop" class="badge badge-top">置顶</span>
            <span v-if="topic.status === 3" class="badge badge-closed">已关闭</span>
            {{ topic.title }}
          </h1>
          <div class="topic-meta">
            <UserBadge :user-id="topic.authorId" :size="24" />
            <span class="dot">·</span>
            <span>{{ formatRelativeTime(topic.createdAt) }}</span>
            <span class="dot">·</span>
            <span>{{ formatCount(topic.viewCount) }} 查看</span>
            <template v-if="isAuthor">
              <span class="dot">·</span>
              <button type="button" class="link-btn danger" @click="handleDeleteTopic">删除</button>
            </template>
          </div>
          <div class="topic-content">{{ topic.content }}</div>
          <div class="topic-actions">
            <button
              type="button"
              class="action-btn"
              :class="{ active: topic.liked }"
              :disabled="actionLoading"
              @click="handleLike"
            >
              <el-icon><Pointer /></el-icon>
              点赞 {{ formatCount(topic.likeCount) }}
            </button>
            <button
              type="button"
              class="action-btn"
              :class="{ active: topic.favorited }"
              :disabled="actionLoading"
              @click="handleFavorite"
            >
              <el-icon><Star /></el-icon>
              收藏 {{ formatCount(topic.favoriteCount) }}
            </button>
            <button
              v-if="!isAuthor"
              type="button"
              class="action-btn plain"
              @click="openReport({ type: 'forum', id: topic.id, title: topic.title })"
            >
              举报
            </button>
          </div>
        </article>

        <section class="reply-card glass-effect">
          <h2 class="reply-title">回复（{{ topic.replyCount }}）</h2>
          <CommentList
            :comments="replies"
            :readonly="topic.status === 3"
            @add="handleReplyAdd"
            @remove="handleReplyRemove"
            @report="handleReplyReport"
          />
          <div v-if="replies.length < replyTotal" class="reply-more">
            <el-button size="small" :loading="replyLoading" @click="loadReplies(false)">
              加载更多回复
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
.forum-topic-page {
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

.topic-card,
.reply-card {
  padding: 24px 28px;
  border: 1px solid var(--border-line);
  border-radius: 10px;
}

.topic-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
  display: flex;
  align-items: center;
  gap: 8px;
}

.badge {
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
}

.badge-top {
  background: rgba(255, 102, 102, 0.15);
  color: var(--el-color-danger);
}

.badge-closed {
  background: var(--bg-panel-subtle);
  color: var(--text-secondary);
}

.topic-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
  font-size: 12px;
  color: var(--text-secondary);
}

.topic-meta .dot {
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

.topic-content {
  margin-top: 20px;
  font-size: 14px;
  line-height: 1.8;
  color: var(--text-primary);
  white-space: pre-wrap;
  word-break: break-word;
}

.topic-actions {
  display: flex;
  justify-content: center;
  gap: 16px;
  margin-top: 28px;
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

.reply-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.reply-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.reply-more {
  display: flex;
  justify-content: center;
  padding-top: 8px;
}
</style>

