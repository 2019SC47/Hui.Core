<script setup lang="ts">
import PollCard from '@/components/PollCard.vue';
import { getForumTopicPollId } from '@/api/modules/poll';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { showConfirmDialog, showToast } from 'vant';

import * as forumApi from '@/api/modules/forum';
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
import type { ForumReplyDto, ForumTopicDetailDto } from '@/types/forum';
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

const topicId = route.params.id as string;
const topic = ref<ForumTopicDetailDto | null>(null);
const loading = ref(false);
const error = ref(false);
const draft = ref('');
const knownMentions = ref<KnownMention[]>([]);
const submitting = ref(false);
const liking = ref(false);
const favoriting = ref(false);
const replyTarget = ref<ForumReplyDto | null>(null);
const folderPickerOpen = ref(false);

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

// 回复目标展示的是被点那条的作者，与提交时写入的 replyUserId 保持一致
const replyTargetName = computed(() => {
  const target = replyTarget.value;
  if (!target) {
    return '';
  }
  const author = authors.pick(target.userId);
  return author?.nickname || author?.account || '用户';
});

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
    track(RECOMMEND_CONTENT_TYPE.forum, topicId, 'view');
    // 绑定查询随页面加载一起走：只挂在 mounted 时瞬时失败会让投票区消失且重试也无法找回
    void loadPollBinding();
    await reloadReplies();
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

const pollId = ref<string | null>(null);

async function loadPollBinding() {
  // 未绑定回 null；接口匿名可读，匿名也能看投票结果（投票在登录闸后）
  pollId.value = await getForumTopicPollId(topicId).catch(() => null);
}

onMounted(() => {
  void load();
});

useDwellTrack(RECOMMEND_CONTENT_TYPE.forum, () => (topic.value ? topicId : null));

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
  if (submitting.value) {
    return;
  }
  const content = draft.value.trim();
  if (!requireLogin()) {
    return;
  }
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
    await forumApi.addReply(topicId, {
      content,
      parentId: replyTarget.value?.parentId ?? replyTarget.value?.id ?? null,
      replyUserId: replyTarget.value?.userId ?? null,
      mentions,
    });
    track(RECOMMEND_CONTENT_TYPE.forum, topicId, 'comment');
    draft.value = '';
    knownMentions.value = [];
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
    if (result.active) {
      track(RECOMMEND_CONTENT_TYPE.forum, topicId, 'like');
    }
  } finally {
    liking.value = false;
  }
}

async function toggleFavorite() {
  if (!topic.value || favoriting.value || !requireLogin()) {
    return;
  }
  favoriting.value = true;
  try {
    const result = await forumApi.toggleFavorite(topicId);
    topic.value.favorited = result.active;
    topic.value.favoriteCount = result.count;
    if (result.active) {
      track(RECOMMEND_CONTENT_TYPE.forum, topicId, 'favorite');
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
        <span v-if="isMine" class="nav-action nav-action--muted" @click="removeTopic">删除</span>
      </template>
    </van-nav-bar>

    <StateBlock :loading="loading" :error="error" :empty="!topic" @retry="load" empty-text="该主题已无法查看">
      <article v-if="topic" class="topic-body">
        <header class="topic-card card">
          <div v-if="topic.isTop || topic.isEssence" class="topic-flags">
            <span v-if="topic.isTop" class="chip chip--accent">置顶</span>
            <span v-if="topic.isEssence" class="chip chip--accent">精华</span>
          </div>
          <h1 class="topic-h1">{{ topic.title }}</h1>
          <AuthorLine
            :user-id="topic.authorId"
            :name="topic.authorName"
            :avatar="topic.authorAvatar"
            :created-at="topic.createdAt"
          />
          <div class="topic-content">{{ topic.content }}</div>
          <PollCard v-if="pollId" :poll-id="pollId" class="topic-poll" />
          <div class="tools topic-meta">
            <span class="metric">
              <van-icon name="eye-o" />
              <span class="num">{{ topic.viewCount }}</span>
            </span>
            <span class="metric">
              <van-icon name="chat-o" />
              <span class="num">{{ topic.replyCount }}</span>
            </span>
            <span class="metric">
              <van-icon name="star-o" />
              <span class="num">{{ topic.favoriteCount }}</span>
            </span>
            <span class="metric topic-time">{{ formatTime(topic.createdAt) }}</span>
          </div>
        </header>

        <section class="reply-section">
          <h2 class="section-head">
            全部回复
            <small class="num">共 {{ topic.replyCount }} 条</small>
          </h2>
          <div class="reply-card card">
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
                  <div class="reply-head">
                    <AuthorLine
                      :user-id="reply.userId"
                      :created-at="reply.createdAt"
                      :link="false"
                    />
                    <button
                      v-if="reply.userId === auth.userId"
                      class="reply-delete"
                      type="button"
                      @click.stop="removeReply(reply)"
                    >
                      删除
                    </button>
                  </div>
                  <p class="reply-text">
                    <span v-if="reply.replyUserId" class="reply-at">回复 {{ replyName(reply) }}：</span>
                    <MentionText :content="reply.content" :mentions="reply.mentions" />
                  </p>
                </li>
              </ul>
            </van-list>
          </div>
        </section>
      </article>
    </StateBlock>

    <div v-if="topic" class="detail-bar">
      <MentionField
        v-model="draft"
        v-model:known="knownMentions"
        class="detail-input"
        panel-up
        :placeholder="replyTarget ? `回复 ${replyTargetName}` : '写回复，输入 @ 提及某人'"
        :maxlength="1000"
        @enter="submitReply"
      >
        <template v-if="replyTarget" #label>
          <span class="bar-reply-tag" @click="cancelReply">回复 {{ replyTargetName }} ✕</span>
        </template>
      </MentionField>
      <button class="bar-action" :class="{ 'bar-action--on': topic.liked }" type="button" @click="toggleLike">
        <van-icon :name="topic.liked ? 'like' : 'like-o'" size="20" />
        <span class="num">{{ topic.likeCount }}</span>
      </button>
      <button
        class="bar-action"
        :class="{ 'bar-action--on': topic.favorited }"
        type="button"
        @click="toggleFavorite"
      >
        <van-icon :name="topic.favorited ? 'star' : 'star-o'" size="20" />
      </button>
      <button class="bar-action" type="button" aria-label="归入收藏夹" @click="openFolderPicker">
        <van-icon name="records-o" size="20" />
      </button>
      <van-button class="bar-send" round type="primary" :loading="submitting" @click="submitReply">
        发送
      </van-button>
    </div>

    <FavoriteFolderPickerPopup
      v-model:show="folderPickerOpen"
      :content-type="RECOMMEND_CONTENT_TYPE.forum"
      :content-id="topicId"
    />
  </div>
</template>

<style scoped>
.detail-page {
  min-height: 100%;
  background: var(--h5-bg);
}

.topic-body {
  padding: var(--h5-gap-md) var(--h5-gap-lg) 96px;
}

.topic-card,
.reply-card {
  padding: var(--h5-gap-md);
}

.topic-flags {
  display: flex;
  gap: var(--h5-gap-sm);
  margin-bottom: var(--h5-gap-sm);
}

.topic-h1 {
  margin: 0 0 var(--h5-gap-md);
  font-size: 20px;
  font-weight: 600;
  line-height: 30px;
}

.topic-content {
  margin-top: var(--h5-gap-md);
  font-size: 16px;
  line-height: 28px;
  white-space: pre-wrap;
  word-break: break-word;
}

.topic-meta {
  margin-top: var(--h5-gap-lg);
  padding-top: var(--h5-gap-sm);
  border-top: 1px solid var(--h5-hairline);
}

.topic-time {
  margin-left: auto;
}

.reply-section {
  margin-top: var(--h5-gap-lg);
}

.reply-empty {
  margin: 0;
  padding: var(--h5-gap-xl) 0;
  color: var(--h5-text-tertiary);
  font-size: 13px;
  text-align: center;
}

.reply-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.reply-item {
  padding: var(--h5-gap-md) 0;
  border-bottom: 1px solid var(--h5-hairline);
}

.reply-item:first-child {
  padding-top: 0;
}

.reply-item:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}

.reply-item--child {
  margin-left: var(--h5-gap-md);
  padding-left: var(--h5-gap-sm);
  border-left: 2px solid var(--h5-primary-soft);
}

.reply-head {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
}

.reply-head :deep(.author-line) {
  flex: 1;
}

.reply-delete {
  flex: none;
  display: flex;
  align-items: center;
  min-width: 44px;
  height: 44px;
  margin: -10px -13px -10px 0;
  border: 0;
  background: none;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.reply-delete:active {
  color: var(--h5-primary);
}

.reply-text {
  margin: var(--h5-gap-xs) 0 0;
  /* 正文与作者名左对齐（头像 28px + 间距 8px），对齐老项目回复层级 */
  padding-left: calc(var(--h5-avatar-sm) + var(--h5-gap-sm));
  font-size: 14px;
  line-height: 22px;
  word-break: break-word;
}

.reply-at {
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
  /* 回复目标提示是动态文本，标签宽度按内容收缩 */
  --van-field-label-width: auto;

  flex: 1;
  min-width: 0;
  border-radius: var(--h5-radius-card);
  background: var(--h5-fill);
}

/* 输入框内部是 Vant 单元格，圆角要落在它自己身上：外层用 overflow 裁切会连 @ 候选面板一起裁掉 */
.detail-input :deep(.van-cell) {
  border-radius: var(--h5-radius-card);
}

.detail-input :deep(.van-field__label) {
  margin-right: var(--h5-gap-xs);
}

.bar-reply-tag {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding-left: var(--h5-gap-md);
  color: var(--h5-primary);
  font-size: 12px;
}

.bar-action {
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

.bar-action:active {
  opacity: 0.7;
}

.bar-action--on {
  color: var(--h5-primary);
}

.bar-send {
  flex: none;
  padding: 0 var(--h5-gap-lg);
}
</style>
