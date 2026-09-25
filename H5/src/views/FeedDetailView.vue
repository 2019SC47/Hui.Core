<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { showConfirmDialog, showToast } from 'vant';

import * as spaceApi from '@/api/modules/space';
import AuthorLine from '@/components/AuthorLine.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { useRequireLogin } from '@/composables/useRequireLogin';
import { useAuthStore } from '@/stores/auth';
import { useAuthorStore } from '@/stores/authors';
import type { SpaceCommentDto, SpacePostDetailDto } from '@/types/space';
import { formatTime } from '@/utils/format';

const route = useRoute();
const goBack = useNavBack();
const requireLogin = useRequireLogin();
const auth = useAuthStore();
const authors = useAuthorStore();

const postId = route.params.id as string;
const post = ref<SpacePostDetailDto | null>(null);
const comments = ref<SpaceCommentDto[]>([]);
const loading = ref(false);
const error = ref(false);
const draft = ref('');
const submitting = ref(false);
const liking = ref(false);

const isMine = ref(false);

async function load() {
  loading.value = true;
  error.value = false;
  try {
    post.value = await spaceApi.getPost(postId);
    comments.value = await spaceApi.getComments(postId);
    isMine.value = post.value.userId === auth.userId;
    void authors
      .ensure([
        post.value.userId,
        ...comments.value.map((comment) => comment.userId),
        ...comments.value.map((comment) => comment.replyUserId ?? ''),
      ])
      .catch(() => undefined);
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function replyName(comment: SpaceCommentDto): string {
  const target = comment.replyUserId ? authors.pick(comment.replyUserId) : undefined;
  return target?.nickname || target?.account || '';
}

async function submitComment() {
  if (!requireLogin()) {
    return;
  }
  const content = draft.value.trim();
  if (!content) {
    showToast('说点什么吧');
    return;
  }
  submitting.value = true;
  try {
    await spaceApi.addComment(postId, { content });
    draft.value = '';
    comments.value = await spaceApi.getComments(postId);
    if (post.value) {
      post.value.commentCount += 1;
    }
  } finally {
    submitting.value = false;
  }
}

async function toggleLike() {
  if (!post.value || liking.value || !requireLogin()) {
    return;
  }
  liking.value = true;
  try {
    const result = await spaceApi.toggleLike(postId);
    post.value.liked = result.active;
    post.value.likeCount = result.count;
  } finally {
    liking.value = false;
  }
}

async function removePost() {
  try {
    await showConfirmDialog({ title: '删除动态', message: '删除后不可恢复。' });
  } catch {
    return;
  }
  await spaceApi.deletePost(postId);
  showToast('已删除');
  goBack();
}

async function removeComment(comment: SpaceCommentDto) {
  try {
    await showConfirmDialog({ title: '删除评论', message: '删除后不可恢复。' });
  } catch {
    return;
  }
  await spaceApi.deleteComment(comment.id);
  comments.value = comments.value.filter((item) => item.id !== comment.id);
}
</script>

<template>
  <div class="detail-page">
    <van-nav-bar title="动态" left-arrow fixed placeholder safe-area-inset-left>
      <template #right>
        <span v-if="isMine" class="nav-delete" @click="removePost">删除</span>
      </template>
    </van-nav-bar>

    <StateBlock :loading="loading" :error="error" :empty="!post" @retry="load">
      <article v-if="post" class="detail-body">
        <AuthorLine :user-id="post.userId" :created-at="post.createdAt" />
        <p class="detail-content">{{ post.content }}</p>
        <div v-if="post.images.length" class="detail-images">
          <van-image
            v-for="image in post.images"
            :key="image"
            width="104"
            height="104"
            :src="image"
            fit="cover"
            radius="4"
          />
        </div>
        <p class="detail-meta">{{ formatTime(post.createdAt) }} · {{ post.likeCount }} 赞</p>

        <section class="comment-section">
          <h2 class="comment-title">评论 {{ comments.length }}</h2>
          <p v-if="!comments.length" class="comment-empty">还没有评论，来说两句</p>
          <ul v-else class="comment-list">
            <li v-for="comment in comments" :key="comment.id" class="comment-item">
              <AuthorLine :user-id="comment.userId" :created-at="comment.createdAt" :link="false" />
              <p class="comment-text">
                <span v-if="comment.replyUserId" class="comment-reply">
                  回复 {{ replyName(comment) }}：
                </span>
                {{ comment.content }}
              </p>
              <button
                v-if="comment.userId === auth.userId"
                class="comment-delete"
                type="button"
                @click="removeComment(comment)"
              >
                删除
              </button>
            </li>
          </ul>
        </section>
      </article>
    </StateBlock>

    <div v-if="post" class="detail-bar safe-bottom">
      <van-field
        v-model="draft"
        class="detail-input"
        placeholder="写评论"
        maxlength="500"
        @keydown.enter.prevent="submitComment"
      />
      <button class="detail-like" :class="{ 'detail-like--on': post.liked }" type="button" @click="toggleLike">
        <van-icon :name="post.liked ? 'like' : 'like-o'" size="20" />
        <span>{{ post.likeCount }}</span>
      </button>
      <van-button class="detail-send" round type="primary" :loading="submitting" @click="submitComment">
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

.detail-body {
  padding: 12px 16px 96px;
}

.detail-content {
  margin: 12px 0 0;
  font-size: 16px;
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-word;
}

.detail-images {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.detail-meta {
  margin: 12px 0 0;
  color: var(--h5-text-secondary);
  font-size: 12px;
}

.comment-section {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 8px solid var(--h5-bg);
}

.comment-title {
  margin: 0 0 8px;
  font-size: 16px;
  font-weight: 600;
}

.comment-empty {
  margin: 8px 0 0;
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.comment-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.comment-item {
  position: relative;
  padding: 12px 0;
  border-bottom: 1px solid var(--h5-border);
}

.comment-text {
  margin: 6px 0 0;
  font-size: 14px;
  line-height: 1.6;
  word-break: break-word;
}

.comment-reply {
  color: var(--h5-primary);
}

.comment-delete {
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
  gap: 8px;
  padding: 8px 16px;
  border-top: 1px solid var(--h5-border);
  background: var(--h5-card);
}

.detail-input {
  flex: 1;
  padding: 0;
  border-radius: 18px;
  background: var(--h5-bg);
  overflow: hidden;
}

.detail-like {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
  padding: 8px 4px;
  border: 0;
  background: none;
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.detail-like--on {
  color: var(--h5-primary);
}

.detail-send {
  flex: none;
  height: 36px;
  padding: 0 16px;
}
</style>
