<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { showConfirmDialog, showToast } from 'vant';

import * as forumApi from '@/api/modules/forum';
import AuthorLine from '@/components/AuthorLine.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import { useRequireLogin } from '@/composables/useRequireLogin';
import { useAuthStore } from '@/stores/auth';
import { useAuthorStore } from '@/stores/authors';
import type { ForumReplyDto, ForumTopicDetailDto } from '@/types/forum';

const route = useRoute();
const goBack = useNavBack();
const requireLogin = useRequireLogin();
const auth = useAuthStore();
const authors = useAuthorStore();

const topicId = route.params.id as string;
const topic = ref<ForumTopicDetailDto | null>(null);
const loading = ref(false);
const error = ref(false);
const draft = ref('');
const submitting = ref(false);
const liking = ref(false);
const replyTarget = ref<ForumReplyDto | null>(null);

const {
  items: replies,
  loading: repliesLoading,
  finished: repliesFinished,
  error: repliesError,
  loaded: repliesLoaded,
  totalCount: replyTotal,
  load: loadReplies,
  reload: reloadReplies,
  drop: dropReply,
} = usePagedList<ForumReplyDto>((pageIndex, pageSize) =>
  forumApi.getReplies(topicId, pageIndex, pageSize),
);

const isMine = computed(() => topic.value?.authorId === auth.userId);

// 回复按时间升序分页，作者信息随页批量补齐
watch(
  replies,
  (list) => {
    void authors
      .ensure(list.flatMap((reply) => [reply.userId, reply.replyUserId ?? '']))
      .catch(() => undefined);
  },
  { deep: true },
);

async function load() {
  loading.value = true;
  error.value = false;
  try {
    topic.value = await forumApi.getTopic(topicId);
    void authors.ensure([topic.value.authorId]).catch(() => undefined);
    await reloadReplies();
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function replyName(reply: ForumReplyDto): string {
  const target = reply.replyUserId ? authors.pick(reply.replyUserId) : undefined;
  return target?.nickname || target?.account || '';
}

function startReply(reply: ForumReplyDto) {
  if (!topic.value || reply.userId === topic.value.authorId) {
    replyTarget.value = null;
    return;
  }
  replyTarget.value = reply;
}

function cancelReply() {
  replyTarget.value = null;
}

async function submitReply() {
  const content = draft.value.trim();
  if (!requireLogin()) {
    return;
  }
  if (!content) {
    showToast('说点什么吧');
    return;
  }
  submitting.value = true;
  try {
    await forumApi.addReply(topicId, {
      content,
      parentId: replyTarget.value?.parentId ?? replyTarget.value?.id ?? null,
      replyUserId: replyTarget.value?.userId ?? null,
    });
    draft.value = '';
    replyTarget.value = null;
    await reloadReplies({ keepDepth: true });
    if (topic.value) {
      topic.value.replyCount = replyTotal.value;
    }
  } finally {
    submitting.value = false;
  }
}

async function toggleLike() {
  if (!topic.value || liking.value || !requireLogin()) {
    return;
  }
  liking.value = true;
  try {
    const result = await forumApi.toggleLike(topicId);
    topic.value.liked = result.active;
    topic.value.likeCount = result.count;
  } finally {
    liking.value = false;
  }
}

async function toggleFavorite() {
  if (!topic.value || !requireLogin()) {
    return;
  }
  const result = await forumApi.toggleFavorite(topicId);
  topic.value.favorited = result.active;
  topic.value.favoriteCount = result.count;
  showToast(result.active ? '已收藏' : '已取消收藏');
}

async function removeTopic() {
  try {
    await showConfirmDialog({ title: '删除主题', message: '删除后主题与回复不可恢复。' });
  } catch {
    return;
  }
  await forumApi.deleteTopic(topicId);
  showToast('已删除');
  goBack();
}

async function removeReply(reply: ForumReplyDto) {
  try {
    await showConfirmDialog({ title: '删除回复', message: '删除后不可恢复。' });
  } catch {
    return;
  }
  await forumApi.deleteReply(reply.id);
  dropReply((item) => item.id === reply.id);
  if (topic.value) {
    topic.value.replyCount = replyTotal.value;
  }
}
</script>

<template>
  <div class="detail-page">
    <van-nav-bar title="主题详情" left-arrow fixed placeholder>
      <template #right>
        <span v-if="isMine" class="nav-delete" @click="removeTopic">删除</span>
      </template>
    </van-nav-bar>

    <StateBlock :loading="loading" :error="error" :empty="!topic" @retry="load">
      <article v-if="topic" class="topic-body">
        <h1 class="topic-h1">{{ topic.title }}</h1>
        <AuthorLine :user-id="topic.authorId" :created-at="topic.createdAt" />
        <div class="topic-content">{{ topic.content }}</div>
        <p class="topic-meta">
          {{ topic.viewCount }} 浏览 · {{ topic.replyCount }} 回复 · {{ topic.favoriteCount }} 收藏
        </p>

        <section class="reply-section">
          <h2 class="reply-title">全部回复 {{ topic.replyCount }}</h2>
          <p v-if="repliesLoaded && !replies.length && !repliesError && !repliesLoading" class="reply-empty">
            还没有回复，来抢沙发
          </p>
          <van-list
            v-else
            v-model:loading="repliesLoading"
            v-model:error="repliesError"
            :immediate-check="false"
            :finished="repliesFinished"
            error-text="加载失败，点击重试"
            @load="loadReplies"
          >
            <ul class="reply-list">
              <li
                v-for="reply in replies"
                :key="reply.id"
                class="reply-item"
                :class="{ 'reply-item--child': reply.parentId }"
                @click="startReply(reply)"
              >
                <AuthorLine
                  :user-id="reply.userId"
                  :created-at="reply.createdAt"
                  :link="false"
                />
                <p class="reply-text">
                  <span v-if="reply.replyUserId" class="reply-at">回复 {{ replyName(reply) }}：</span>
                  {{ reply.content }}
                </p>
                <button
                  v-if="reply.userId === auth.userId"
                  class="reply-delete"
                  type="button"
                  @click.stop="removeReply(reply)"
                >
                  删除
                </button>
              </li>
            </ul>
          </van-list>
        </section>
      </article>
    </StateBlock>

    <div v-if="topic" class="detail-bar safe-bottom">
      <van-field
        v-model="draft"
        class="detail-input"
        :placeholder="replyTarget ? `回复 ${replyName(replyTarget) || '用户'}` : '写回复'"
        maxlength="1000"
        @keydown.enter.prevent="submitReply"
      >
        <template v-if="replyTarget" #label>
          <span class="bar-reply-tag" @click="cancelReply">回复 {{ replyName(replyTarget) }} ✕</span>
        </template>
      </van-field>
      <button class="bar-action" :class="{ 'bar-action--on': topic.liked }" type="button" @click="toggleLike">
        <van-icon :name="topic.liked ? 'like' : 'like-o'" size="20" />
        <span>{{ topic.likeCount }}</span>
      </button>
      <button
        class="bar-action"
        :class="{ 'bar-action--on': topic.favorited }"
        type="button"
        @click="toggleFavorite"
      >
        <van-icon :name="topic.favorited ? 'star' : 'star-o'" size="20" />
      </button>
      <van-button class="bar-send" round type="primary" :loading="submitting" @click="submitReply">
        发送
      </van-button>
    </div>
  </div>
</template>

<style scoped>
.detail-page {
  min-height: 100%;
  background: var(--h5-card);
}

.nav-delete {
  color: var(--h5-text-secondary);
  font-size: 14px;
}

.topic-body {
  padding: 12px 16px 96px;
}

.topic-h1 {
  margin: 0 0 12px;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.4;
}

.topic-content {
  margin-top: 12px;
  font-size: 16px;
  line-height: 1.8;
  white-space: pre-wrap;
  word-break: break-word;
}

.topic-meta {
  margin: 16px 0 0;
  color: var(--h5-text-secondary);
  font-size: 12px;
}

.reply-section {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 8px solid var(--h5-bg);
}

.reply-title {
  margin: 0 0 8px;
  font-size: 16px;
  font-weight: 600;
}

.reply-empty {
  margin: 8px 0 0;
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.reply-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.reply-item {
  position: relative;
  padding: 12px 0;
  border-bottom: 1px solid var(--h5-border);
}

.reply-item--child {
  margin-left: 16px;
  padding-left: 12px;
  border-left: 2px solid var(--h5-bg);
}

.reply-text {
  margin: 6px 0 0;
  font-size: 14px;
  line-height: 1.6;
  word-break: break-word;
}

.reply-at {
  color: var(--h5-primary);
}

.reply-delete {
  position: absolute;
  top: 12px;
  right: 0;
  padding: 4px;
  border: 0;
  background: none;
  color: var(--h5-text-secondary);
  font-size: 12px;
}

.detail-bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px 12px;
  border-top: 1px solid var(--h5-border);
  background: var(--h5-card);
}

.detail-input {
  flex: 1;
  min-width: 0;
  padding: 0;
  border-radius: 18px;
  background: var(--h5-bg);
  overflow: hidden;
}

.bar-reply-tag {
  color: var(--h5-primary);
  font-size: 12px;
}

.bar-action {
  display: flex;
  flex: none;
  align-items: center;
  gap: 2px;
  padding: 8px 4px;
  border: 0;
  background: none;
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.bar-action--on {
  color: var(--h5-primary);
}

.bar-send {
  flex: none;
  height: 36px;
  padding: 0 14px;
}
</style>
