<script setup lang="ts">
import PollCard from '@/components/PollCard.vue';
import { getSpacePostPollId } from '@/api/modules/poll';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { showConfirmDialog, showToast } from 'vant';

import * as spaceApi from '@/api/modules/space';
import AuthorLine from '@/components/AuthorLine.vue';
import FavoriteFolderPickerPopup from '@/components/FavoriteFolderPickerPopup.vue';
import MentionField from '@/components/MentionField.vue';
import MentionText from '@/components/MentionText.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import { track, useDwellTrack } from '@/composables/useRecommendTrack';
import { useRequireLogin } from '@/composables/useRequireLogin';
import { useAuthStore } from '@/stores/auth';
import { useAuthorStore } from '@/stores/authors';
import type { SpaceCommentDto, SpacePostDetailDto } from '@/types/space';
import { formatTime } from '@/utils/format';
import {
  MENTION_LIMIT_MESSAGE,
  MENTION_MAX_POSITIONS,
  rebuildMentions,
  type KnownMention,
} from '@/utils/mention';
import { RECOMMEND_CONTENT_TYPE } from '@/utils/recommend-track';

const route = useRoute();
const goBack = useNavBack();
const requireLogin = useRequireLogin();
const auth = useAuthStore();
const authors = useAuthorStore();

const postId = route.params.id as string;
const post = ref<SpacePostDetailDto | null>(null);
const loading = ref(false);
const error = ref(false);
const draft = ref('');
const knownMentions = ref<KnownMention[]>([]);
const submitting = ref(false);
const liking = ref(false);
const favoriting = ref(false);
const folderPickerOpen = ref(false);

const isMine = ref(false);

const visibilityLabel = computed(() => {
  const visibility = post.value?.visibility;
  if (visibility === 1) {
    return '仅自己可见';
  }
  return visibility === 2 ? '好友可见' : '';
});

const {
  items: comments,
  loading: commentsLoading,
  finished: commentsFinished,
  error: commentsError,
  loaded: commentsLoaded,
  totalCount: commentTotal,
  load: loadComments,
  reload: reloadComments,
  drop: dropComment,
} = usePagedList<SpaceCommentDto>((pageIndex, pageSize) =>
  spaceApi.getComments(postId, pageIndex, pageSize),
);

// 评论按时间升序分页，作者信息随页批量补齐
watch(
  comments,
  (list) => {
    void authors
      .ensure(list.flatMap((comment) => [comment.userId, comment.replyUserId ?? '']))
      .catch(() => undefined);
  },
  { deep: true },
);

async function load() {
  loading.value = true;
  error.value = false;
  try {
    post.value = await spaceApi.getPost(postId);
    isMine.value = post.value.userId === auth.userId;
    track(RECOMMEND_CONTENT_TYPE.space, postId, 'view');
    await reloadComments();
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

useDwellTrack(RECOMMEND_CONTENT_TYPE.space, () => (post.value ? postId : null));

const pollId = ref<string | null>(null);

async function loadPollBinding() {
  pollId.value = await getSpacePostPollId(postId).catch(() => null);
}

onMounted(() => {
  void load();
  void loadPollBinding();
});

function replyName(comment: SpaceCommentDto): string {
  const target = comment.replyUserId ? authors.pick(comment.replyUserId) : undefined;
  return target?.nickname || target?.account || '';
}

async function submitComment() {
  if (submitting.value || !requireLogin()) {
    return;
  }
  const content = draft.value.trim();
  if (!content) {
    showToast('说点什么吧');
    return;
  }
  const mentions = rebuildMentions(content, knownMentions.value);
  if (mentions.length > MENTION_MAX_POSITIONS) {
    showToast(MENTION_LIMIT_MESSAGE);
    return;
  }
  submitting.value = true;
  try {
    await spaceApi.addComment(postId, { content, mentions });
    track(RECOMMEND_CONTENT_TYPE.space, postId, 'comment');
    draft.value = '';
    knownMentions.value = [];
    await reloadComments({ keepDepth: true });
    if (post.value) {
      post.value.commentCount = commentTotal.value;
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
    if (result.active) {
      track(RECOMMEND_CONTENT_TYPE.space, postId, 'like');
    }
  } finally {
    liking.value = false;
  }
}

/** Core 的收藏计数不在动态 DTO 里，只翻转图标状态，不显示总数 */
async function toggleFavorite() {
  if (!post.value || favoriting.value || !requireLogin()) {
    return;
  }
  favoriting.value = true;
  try {
    const result = await spaceApi.toggleFavorite(postId);
    post.value.favorited = result.active;
    if (result.active) {
      track(RECOMMEND_CONTENT_TYPE.space, postId, 'favorite');
    }
    showToast(result.active ? '已收藏' : '已取消收藏');
  } finally {
    favoriting.value = false;
  }
}

function openFolderPicker() {
  if (!requireLogin()) {
    return;
  }
  folderPickerOpen.value = true;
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
  dropComment((item) => item.id === comment.id);
  if (post.value) {
    post.value.commentCount = commentTotal.value;
  }
}
</script>

<template>
  <div class="detail-page">
    <van-nav-bar title="动态" left-arrow fixed placeholder safe-area-inset-left>
      <template #right>
        <span v-if="isMine" class="nav-action nav-action--muted" @click="removePost">删除</span>
      </template>
    </van-nav-bar>
    <PollCard v-if="pollId" :poll-id="pollId" class="feed-poll" />

    <StateBlock :loading="loading" :error="error" :empty="!post" @retry="load" empty-text="这条动态已无法查看">
      <article v-if="post" class="detail-body">
        <header class="detail-card card">
          <div class="detail-head">
            <AuthorLine
              :user-id="post.userId"
              :name="post.authorName"
              :avatar="post.authorAvatar"
              :created-at="post.createdAt"
            />
            <span v-if="visibilityLabel" class="chip detail-visibility">{{ visibilityLabel }}</span>
          </div>
          <p class="detail-content"><MentionText :content="post.content" :mentions="post.mentions" /></p>
          <div v-if="post.topics.length" class="detail-topics">
            <router-link
              v-for="topic in post.topics"
              :key="topic.id"
              class="detail-topic"
              :to="{ name: 'hashtag-detail', params: { id: topic.id } }"
            >
              #{{ topic.name }}
            </router-link>
          </div>
          <div v-if="post.images.length" class="detail-images">
            <van-image
              v-for="image in post.images"
              :key="image"
              :src="image"
              fit="cover"
            />
          </div>
          <div class="tools detail-tools">
            <span class="metric">
              <van-icon name="like-o" />
              <span class="num">{{ post.likeCount }}</span>
            </span>
            <span class="metric">
              <van-icon name="chat-o" />
              <span class="num">{{ post.commentCount }}</span>
            </span>
            <span class="metric detail-time">{{ formatTime(post.createdAt) }}</span>
          </div>
        </header>

        <section class="comment-section">
          <h2 class="section-head">
            评论
            <small class="num">共 {{ post.commentCount }} 条</small>
          </h2>
          <div class="detail-card card">
            <p
              v-if="commentsLoaded && !commentsLoading && !comments.length && !commentsError"
              class="comment-empty"
            >
              还没有评论，来说两句
            </p>
            <van-list
              v-else
              v-model:loading="commentsLoading"
              v-model:error="commentsError"
              :immediate-check="false"
              :finished="commentsFinished"
              error-text="加载失败，点击重试"
              @load="loadComments"
            >
              <ul class="comment-list">
                <li v-for="comment in comments" :key="comment.id" class="comment-item">
                  <div class="comment-head">
                    <AuthorLine :user-id="comment.userId" :created-at="comment.createdAt" :link="false" />
                    <button
                      v-if="comment.userId === auth.userId"
                      class="comment-delete"
                      type="button"
                      @click="removeComment(comment)"
                    >
                      删除
                    </button>
                  </div>
                  <p class="comment-text">
                    <span v-if="comment.replyUserId" class="comment-reply">
                      回复 {{ replyName(comment) }}：
                    </span>
                    <MentionText :content="comment.content" :mentions="comment.mentions" />
                  </p>
                </li>
              </ul>
            </van-list>
          </div>
        </section>
      </article>
    </StateBlock>

    <div v-if="post" class="detail-bar">
      <MentionField
        v-model="draft"
        v-model:known="knownMentions"
        class="detail-input"
        panel-up
        placeholder="写评论，输入 @ 提及某人"
        :maxlength="500"
        @enter="submitComment"
      />
      <button class="detail-like" :class="{ 'detail-like--on': post.liked }" type="button" @click="toggleLike">
        <van-icon :name="post.liked ? 'like' : 'like-o'" size="20" />
        <span class="num">{{ post.likeCount }}</span>
      </button>
      <button
        class="detail-like"
        :class="{ 'detail-like--on': post.favorited }"
        type="button"
        :aria-label="post.favorited ? '取消收藏' : '收藏'"
        @click="toggleFavorite"
      >
        <van-icon :name="post.favorited ? 'star' : 'star-o'" size="20" />
      </button>
      <button class="detail-like" type="button" aria-label="归入收藏夹" @click="openFolderPicker">
        <van-icon name="records-o" size="20" />
      </button>
      <van-button class="detail-send" round type="primary" :loading="submitting" @click="submitComment">
        发送
      </van-button>
    </div>

    <FavoriteFolderPickerPopup
      v-model:show="folderPickerOpen"
      :content-type="RECOMMEND_CONTENT_TYPE.space"
      :content-id="postId"
    />
  </div>
</template>

<style scoped>
.detail-page {
  min-height: 100%;
  background: var(--h5-bg);
}

.detail-body {
  padding: var(--h5-gap-md) var(--h5-gap-lg) 96px;
}

.detail-card {
  padding: var(--h5-gap-md);
}

.detail-head {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
}

.detail-head :deep(.author-line) {
  flex: 1;
  min-width: 0;
}

.detail-visibility {
  flex: none;
}

.detail-content {
  margin: var(--h5-gap-sm) 0 0;
  font-size: 16px;
  line-height: 28px;
  white-space: pre-wrap;
  word-break: break-word;
}

.detail-topics {
  display: flex;
  flex-wrap: wrap;
  gap: var(--h5-gap-sm);
  margin-top: var(--h5-gap-sm);
}

.detail-topic {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  overflow: hidden;
  padding: 0 var(--h5-gap-sm);
  border-radius: var(--h5-radius-chip);
  background: var(--h5-primary-soft);
  color: var(--h5-primary);
  font-size: 12px;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.detail-images {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--h5-gap-xs);
  margin-top: var(--h5-gap-sm);
}

.detail-images :deep(.van-image) {
  overflow: hidden;
  aspect-ratio: 1;
  border-radius: var(--h5-radius-chip);
}

.detail-tools {
  margin-top: var(--h5-gap-md);
  padding-top: var(--h5-gap-sm);
  border-top: 1px solid var(--h5-hairline);
}

.detail-time {
  margin-left: auto;
}

.comment-section {
  margin-top: var(--h5-gap-lg);
}

.comment-empty {
  margin: 0;
  padding: var(--h5-gap-xl) 0;
  color: var(--h5-text-tertiary);
  font-size: 13px;
  text-align: center;
}

.comment-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.comment-item {
  padding: var(--h5-gap-md) 0;
  border-bottom: 1px solid var(--h5-hairline);
}

.comment-item:first-child {
  padding-top: 0;
}

.comment-item:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}

.comment-head {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
}

.comment-head :deep(.author-line) {
  flex: 1;
}

.comment-delete {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  min-width: 44px;
  height: 44px;
  margin: -10px -13px -10px 0;
  border: 0;
  background: none;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.comment-delete:active {
  color: var(--h5-primary);
}

.comment-text {
  margin: var(--h5-gap-xs) 0 0;
  /* 正文与作者名左对齐（头像 28px + 间距 8px），对齐老项目回复层级 */
  padding-left: calc(var(--h5-avatar-sm) + var(--h5-gap-sm));
  font-size: 14px;
  line-height: 22px;
  word-break: break-word;
}

.comment-reply {
  color: var(--h5-primary);
}

.detail-bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  align-items: center;
  gap: var(--h5-gap-xs);
  padding: var(--h5-gap-sm) var(--h5-gap-md) calc(var(--h5-gap-sm) + env(safe-area-inset-bottom));
  border-top: 1px solid var(--h5-border);
  background: var(--h5-card);
}

.detail-input {
  flex: 1;
  min-width: 0;
  border-radius: var(--h5-radius-card);
  background: var(--h5-fill);
}

/* 输入框内部是 Vant 单元格，圆角要落在它自己身上：外层用 overflow 裁切会连 @ 候选面板一起裁掉 */
.detail-input :deep(.van-cell) {
  border-radius: var(--h5-radius-card);
}

.detail-like {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-width: 44px;
  height: 44px;
  border: 0;
  background: none;
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.detail-like:active {
  opacity: 0.7;
}

.detail-like--on {
  color: var(--h5-primary);
}

.detail-send {
  flex: none;
  padding: 0 var(--h5-gap-lg);
}
</style>
