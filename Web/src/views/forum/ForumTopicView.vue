<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import UserBadge from '@/components/UserBadge.vue';
import MentionInput from '@/components/MentionInput.vue';
import MentionText from '@/components/MentionText.vue';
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
import { formatCount, formatRelativeTime } from '@/utils/format';
import { useAuthStore } from '@/stores/auth';
import type { ForumReplyDto, ForumTopicDetailDto } from '@/types/forum';
import type { MentionInput as MentionInputDto } from '@/types/mention';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const topicId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''));
const topic = ref<ForumTopicDetailDto | null>(null);
const replies = ref<ForumReplyDto[]>([]);
const boards = ref<{ id: string; name: string }[]>([]);
const loading = ref(true);
const loadFailed = ref(false);
const actionLoading = ref(false);
const submitting = ref(false);
const replyContent = ref('');
const replyMentions = ref<MentionInputDto[]>([]);
const replyTarget = ref<ForumReplyDto | null>(null);
const REPLY_PAGE_SIZE = 20;
const replyPage = ref(1);
const replyTotal = ref(0);
const replyLoading = ref(false);

const boardName = computed(() => boards.value.find((b) => b.id === topic.value?.boardId)?.name ?? '');

const rootReplies = computed(() => replies.value.filter((r) => !r.parentId));

function childReplies(parentId: string) {
  return replies.value.filter((r) => r.parentId === parentId);
}

async function load() {
  loading.value = true;
  loadFailed.value = false;
  try {
    // 版块名仅用于面包屑，失败不影响正文
    try {
      boards.value = await getBoards();
    } catch {
      boards.value = [];
    }
    topic.value = await getTopic(topicId.value);
    await loadReplies(true);
  } catch {
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

async function loadReplies(reset = false) {
  if (replyLoading.value) return;
  if (!reset && replies.value.length >= replyTotal.value) return;

  replyLoading.value = true;
  try {
    const pageIndex = reset ? 1 : replyPage.value + 1;
    const result = await getReplies(topicId.value, pageIndex, REPLY_PAGE_SIZE);
    replies.value = reset ? [...result.items] : replies.value.concat(result.items);
    replyPage.value = pageIndex;
    replyTotal.value = result.totalCount;
  } finally {
    replyLoading.value = false;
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
  if (!requireLogin() || !topic.value || actionLoading.value) return;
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
  if (!requireLogin() || !topic.value || actionLoading.value) return;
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
  if (!topic.value || auth.userId !== topic.value.authorId) return;
  try {
    await ElMessageBox.confirm('删除后无法恢复，确定删除该主题吗？', '删除主题', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  await deleteTopic(topic.value.id);
  ElMessage.success('已删除');
  router.replace(`/forum/board/${topic.value.boardId}`);
}

function setReplyTarget(reply: ForumReplyDto) {
  replyTarget.value = reply;
}

function clearReplyTarget() {
  replyTarget.value = null;
}

async function submitReply() {
  if (!topic.value || submitting.value) return;
  const content = replyContent.value.trim();
  if (!content) {
    ElMessage.warning('请输入回复内容');
    return;
  }
  submitting.value = true;
  try {
    // 两层回复结构：parentId 恒指根回复，replyUserId 指被回复人
    await addReply(topic.value.id, {
      parentId: replyTarget.value ? (replyTarget.value.parentId ?? replyTarget.value.id) : null,
      replyUserId: replyTarget.value?.userId ?? null,
      content,
      mentions: replyMentions.value,
    });
    ElMessage.success('回复成功');
    replyContent.value = '';
    replyMentions.value = [];
    replyTarget.value = null;
    await loadReplies(true);
    topic.value.replyCount = replyTotal.value;
  } finally {
    submitting.value = false;
  }
}

async function handleDeleteReply(reply: ForumReplyDto) {
  if (auth.userId !== reply.userId) return;
  try {
    await ElMessageBox.confirm('确定删除该回复吗？', '删除回复', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  await deleteReply(reply.id);
  // 删除根回复会级联删子回复，本地计数不可靠，直接整页重载
  await load();
}
</script>

<template>
  <PageContainer>
    <StateLoading v-if="loading" :rows="10" />
    <StateError v-else-if="loadFailed" @retry="load" />
    <div v-else-if="topic" class="topic-page-layout">
      <nav class="breadcrumb">
        <router-link to="/forum">论坛</router-link>
        <template v-if="boardName">
          <span class="crumb-sep">/</span>
          <router-link :to="`/forum/board/${topic.boardId}`">{{ boardName }}</router-link>
        </template>
        <span class="crumb-sep">/</span>
        <span class="crumb-current ellipsis-1">{{ topic.title }}</span>
      </nav>

      <article class="topic-card">
        <h1 class="topic-title">
          <span v-if="topic.isTop" class="tag tag-top">置顶</span>
          <span v-if="topic.status === 3" class="tag tag-closed">已关闭</span>
          {{ topic.title }}
        </h1>
        <div class="topic-meta">
          <UserBadge :user-id="topic.authorId" :size="26" />
          <span class="meta-item">{{ formatRelativeTime(topic.createdAt) }}</span>
          <span class="meta-item">{{ formatCount(topic.viewCount) }} 查看</span>
          <button
            v-if="auth.userId === topic.authorId"
            type="button"
            class="link-btn danger"
            @click="handleDeleteTopic"
          >
            删除
          </button>
        </div>
        <div class="topic-content">{{ topic.content }}</div>
        <div class="topic-actions">
          <button type="button" class="action-btn" :class="{ active: topic.liked }" @click="handleLike">
            点赞 {{ formatCount(topic.likeCount) }}
          </button>
          <button type="button" class="action-btn" :class="{ active: topic.favorited }" @click="handleFavorite">
            收藏 {{ formatCount(topic.favoriteCount) }}
          </button>
        </div>
      </article>

      <section class="reply-card">
        <h2 class="reply-title">回复（{{ topic.replyCount }}）</h2>

        <StateEmpty v-if="!replies.length" description="还没有回复，抢个沙发" />

        <ul v-else class="reply-list">
          <li v-for="reply in rootReplies" :key="reply.id" class="reply-root">
            <div class="reply-item">
              <UserBadge :user-id="reply.userId" :size="30" />
              <div class="reply-main">
                <div class="reply-content">
                  <MentionText :content="reply.content" :mentions="reply.mentions" @click-mention="(id) => router.push(`/space/${id}`)" />
                </div>
                <div class="reply-meta">
                  <span>{{ formatRelativeTime(reply.createdAt) }}</span>
                  <button type="button" class="link-btn" @click="setReplyTarget(reply)">回复</button>
                  <button
                    v-if="auth.userId === reply.userId"
                    type="button"
                    class="link-btn danger"
                    @click="handleDeleteReply(reply)"
                  >
                    删除
                  </button>
                </div>
              </div>
            </div>
            <div v-if="childReplies(reply.id).length" class="reply-children">
              <div v-for="child in childReplies(reply.id)" :key="child.id" class="reply-item">
                <UserBadge :user-id="child.userId" :size="26" />
                <div class="reply-main">
                  <div class="reply-content">
                    <template v-if="child.replyUserId">
                      <span class="reply-to">回复</span>
                      <UserBadge :user-id="child.replyUserId" :size="18" />
                      <span class="reply-to">：</span>
                    </template>
                    <MentionText :content="child.content" :mentions="child.mentions" @click-mention="(id) => router.push(`/space/${id}`)" />
                  </div>
                  <div class="reply-meta">
                    <span>{{ formatRelativeTime(child.createdAt) }}</span>
                    <button type="button" class="link-btn" @click="setReplyTarget(child)">回复</button>
                    <button
                      v-if="auth.userId === child.userId"
                      type="button"
                      class="link-btn danger"
                      @click="handleDeleteReply(child)"
                    >
                      删除
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </li>
        </ul>

        <div v-if="replies.length < replyTotal" class="reply-more">
          <button type="button" class="more-btn" :disabled="replyLoading" @click="loadReplies(false)">
            {{ replyLoading ? '加载中…' : '加载更多回复' }}
          </button>
        </div>

        <div v-if="topic.status === 3" class="reply-closed">主题已关闭，禁止回复</div>
        <div v-else class="reply-editor">
          <div v-if="replyTarget" class="reply-target">
            <span>回复</span>
            <UserBadge :user-id="replyTarget.userId" :size="20" />
            <button type="button" class="link-btn" @click="clearReplyTarget">取消</button>
          </div>
          <MentionInput
            v-model="replyContent"
            v-model:mentions="replyMentions"
            type="textarea"
            :rows="3"
            :maxlength="1000"
            show-word-limit
            placeholder="写下你的回复"
          />
          <div class="editor-actions">
            <el-button type="primary" :loading="submitting" @click="submitReply">发布回复</el-button>
          </div>
        </div>
      </section>
    </div>
  </PageContainer>
</template>

<style scoped>
.topic-page-layout {
  max-width: 960px;
  margin: 0 auto;
}

.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-size: 13px;
  color: var(--text-secondary);
}

.crumb-current {
  color: var(--text-secondary);
}

.breadcrumb a {
  color: var(--text-regular);
}

.breadcrumb a:hover {
  color: var(--el-color-primary);
}

.crumb-sep {
  color: var(--text-placeholder);
}

.topic-card,
.reply-card {
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  padding: 24px 28px;
}

.reply-card {
  margin-top: 16px;
}

.topic-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 14px;
  font-size: 22px;
  line-height: 1.4;
  color: var(--text-primary);
}

.tag {
  flex-shrink: 0;
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 11px;
  line-height: 18px;
  font-weight: 400;
}

.tag-top {
  background: var(--el-color-primary);
  color: #fff;
}

.tag-closed {
  background: var(--el-fill-color);
  color: var(--text-secondary);
}

.topic-meta {
  display: flex;
  align-items: center;
  gap: 14px;
  font-size: 13px;
  color: var(--text-secondary);
}

.meta-item {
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

.link-btn.danger {
  margin-left: auto;
}

.link-btn.danger:hover {
  color: var(--el-color-danger);
}

.topic-content {
  margin-top: 18px;
  font-size: 15px;
  line-height: 1.8;
  color: var(--text-primary);
  white-space: pre-wrap;
  word-break: break-word;
}

.topic-actions {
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

.reply-title {
  margin: 0 0 8px;
  font-size: 16px;
  color: var(--text-primary);
}

.reply-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.reply-root {
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.reply-root:last-child {
  border-bottom: none;
}

.reply-children {
  margin-left: 42px;
  padding: 2px 0 6px;
  border-left: 2px solid var(--el-border-color-lighter);
  padding-left: 14px;
}

.reply-item {
  display: flex;
  gap: 12px;
  padding: 14px 0;
}

.reply-main {
  flex: 1;
  min-width: 0;
}

.reply-content {
  font-size: 14px;
  line-height: 1.7;
  color: var(--text-primary);
  white-space: pre-wrap;
  word-break: break-word;
}

.reply-to {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin: 0 2px;
  font-size: 12px;
  color: var(--text-secondary);
  vertical-align: -2px;
}

.reply-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 6px;
  font-size: 12px;
  color: var(--text-secondary);
}

.reply-more {
  padding: 16px 0 0;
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

.reply-closed {
  padding: 16px 0 8px;
  text-align: center;
  font-size: 13px;
  color: var(--text-secondary);
}

.reply-editor {
  margin-top: 8px;
  padding-top: 16px;
  border-top: 1px solid var(--el-border-color-lighter);
}

.reply-target {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  font-size: 12px;
  color: var(--text-secondary);
}

.editor-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
