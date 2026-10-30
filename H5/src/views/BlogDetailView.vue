<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showConfirmDialog, showToast } from 'vant';

import * as blogApi from '@/api/modules/blog';
import { createReport, REPORT_TARGET_TYPE } from '@/api/modules/report';
import * as socialApi from '@/api/modules/social';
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
import type { BlogCommentDto, BlogCommentSort, BlogPostDetailDto } from '@/types/blog';
import type { FollowStateDto } from '@/types/social';
import { formatTime } from '@/utils/format';
import {
  MENTION_LIMIT_MESSAGE,
  MENTION_MAX_POSITIONS,
  rebuildMentions,
  type KnownMention,
} from '@/utils/mention';
import { RECOMMEND_CONTENT_TYPE } from '@/utils/recommend-track';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const authors = useAuthorStore();
const goBack = useNavBack();
const requireLogin = useRequireLogin();

const postId = String(route.params.id);
const post = ref<BlogPostDetailDto | null>(null);
const loading = ref(false);
const error = ref(false);
const draft = ref('');
const knownMentions = ref<KnownMention[]>([]);
const submitting = ref(false);
const liking = ref(false);
const favoriting = ref(false);
const shareOpen = ref(false);
const folderPickerOpen = ref(false);
const reportOpen = ref(false);
/** 老项目 share_popup 的举报项；原因用固定文案，对应 Core 的 reason 自由文本（上限 500 字） */
const reportActions = [
  { name: '垃圾广告' },
  { name: '违法违规' },
  { name: '人身攻击' },
  { name: '内容不实' },
  { name: '其他' },
];
/** 老项目 replyPopup 的"回复某条"落到扁平输入框占位上 */
const replyTo = ref<BlogCommentDto | null>(null);
/** 楼层归属：回复楼中楼时挂到根评论，否则 Core 会按 ParentId 开出一个新楼层 */
const replyParentId = ref<string | null>(null);
const followState = ref<FollowStateDto | null>(null);
const followBusy = ref(false);

const isMine = computed(() => post.value?.authorId === auth.userId);

const followText = computed(() => {
  if (followState.value?.isFollowing && followState.value.isFollowedBy) {
    return '互相关注';
  }
  if (followState.value?.isFollowing) {
    return '已关注';
  }
  if (followState.value?.isFollowedBy) {
    return '被关注';
  }
  return '关注';
});

const replyName = computed(() => {
  const target = replyTo.value?.userId;
  if (!target) {
    return '';
  }
  const author = authors.pick(target);
  return author?.nickname || author?.account || '';
});

/** Core 的楼中楼要按 parentId 单独分页，展开过的楼层各记一份游标 */
type Floor = {
  open: boolean;
  items: BlogCommentDto[];
  pageIndex: number;
  loading: boolean;
  finished: boolean;
  error: boolean;
};

const FLOOR_PAGE_SIZE = 10;
const floors = ref<Record<string, Floor>>({});
/** 评论排序：oldest 是 Core 默认（升序），newest 新评论在前 */
const commentSort = ref<BlogCommentSort>('oldest');
const commentSorts: { value: BlogCommentSort; label: string }[] = [
  { value: 'oldest', label: '最早' },
  { value: 'newest', label: '最新' },
];
const authorOnly = ref(false);

function commentQuery(pageIndex: number, pageSize: number, parentId?: string) {
  return {
    pageIndex,
    pageSize,
    sortBy: commentSort.value,
    parentId,
    rootOnly: !parentId,
    authorOnly: authorOnly.value,
  };
}

const {
  items: comments,
  loading: commentsLoading,
  finished: commentsFinished,
  error: commentsError,
  loaded: commentsLoaded,
  load: loadComments,
  reload: reloadComments,
  drop: dropComment,
} = usePagedList<BlogCommentDto>((pageIndex, pageSize) =>
  blogApi.getComments(postId, commentQuery(pageIndex, pageSize)),
);

// 楼层根评论 + 已展开的楼内回复只有 userId，作者信息批量补齐；文章作者由接口内联
watch(
  [comments, floors],
  () => {
    const list = [...comments.value, ...Object.values(floors.value).flatMap((floor) => floor.items)];
    void authors
      .ensure(list.flatMap((comment) => [comment.userId, comment.replyUserId ?? '']))
      .catch(() => undefined);
  },
  { deep: true },
);

watch([commentSort, authorOnly], () => {
  floors.value = {};
  void reloadComments();
});

function floorOf(rootId: string) {
  const existing = floors.value[rootId];
  if (existing) {
    return existing;
  }
  const created: Floor = { open: false, items: [], pageIndex: 0, loading: false, finished: false, error: false };
  floors.value[rootId] = created;
  return created;
}

async function loadFloor(root: BlogCommentDto) {
  const floor = floorOf(root.id);
  if (floor.loading || floor.finished) {
    return;
  }
  floor.loading = true;
  floor.error = false;
  try {
    const page = await blogApi.getComments(
      postId,
      commentQuery(floor.pageIndex + 1, FLOOR_PAGE_SIZE, root.id),
    );
    floor.items.push(...page.items);
    floor.pageIndex = page.pageIndex;
    floor.finished = page.items.length === 0 || floor.items.length >= page.totalCount;
  } catch {
    floor.error = true;
  } finally {
    floor.loading = false;
  }
}

/** 收起时保留已加载的回复，再次展开不重复请求 */
function toggleFloor(root: BlogCommentDto) {
  const floor = floorOf(root.id);
  floor.open = !floor.open;
  if (floor.open && !floor.items.length) {
    void loadFloor(root);
  }
}

async function resetFloor(root: BlogCommentDto) {
  const floor = floorOf(root.id);
  floor.items = [];
  floor.pageIndex = 0;
  floor.finished = false;
  floor.error = false;
  await loadFloor(root);
}

async function load() {
  loading.value = true;
  error.value = false;
  try {
    post.value = await blogApi.getPost(postId);
    track(RECOMMEND_CONTENT_TYPE.blog, postId, 'view');
    if (!isMine.value && auth.isLogin) {
      followState.value = await socialApi.getFollowState(post.value.authorId).catch(() => null);
    }
    await reloadComments();
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

useDwellTrack(RECOMMEND_CONTENT_TYPE.blog, () => (post.value ? postId : null));

function commentName(comment: BlogCommentDto) {
  const target = comment.replyUserId ? authors.pick(comment.replyUserId) : undefined;
  return target?.nickname || target?.account || '';
}

function startReply(comment: BlogCommentDto, root?: BlogCommentDto) {
  if (!requireLogin()) {
    return;
  }
  replyTo.value = comment;
  replyParentId.value = root?.id ?? comment.id;
}

function cancelReply() {
  replyTo.value = null;
  replyParentId.value = null;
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
  const parentFloorId = replyParentId.value;
  const mentions = rebuildMentions(content, knownMentions.value);
  if (mentions.length > MENTION_MAX_POSITIONS) {
    showToast(MENTION_LIMIT_MESSAGE);
    return;
  }
  submitting.value = true;
  try {
    await blogApi.addComment(postId, {
      content,
      parentId: parentFloorId,
      replyUserId: replyTo.value?.userId ?? null,
      mentions,
    });
    track(RECOMMEND_CONTENT_TYPE.blog, postId, 'comment');
    draft.value = '';
    knownMentions.value = [];
    replyTo.value = null;
    replyParentId.value = null;
    if (post.value) {
      // Core 的 addComment 只回 Id，评论数按本地增量维护，避免重新请求详情把浏览量也加一次
      post.value.commentCount += 1;
    }
    await reloadComments({ keepDepth: true });
    const floor = parentFloorId ? floors.value[parentFloorId] : undefined;
    const root = parentFloorId ? comments.value.find((item) => item.id === parentFloorId) : undefined;
    if (floor?.open && root) {
      await resetFloor(root);
    }
  } finally {
    submitting.value = false;
  }
}

/** 点赞按 id 记忙态，防止连点；Core 返回翻转后的状态与总数，本地直接覆写 */
const commentLikeBusy = ref('');

async function toggleCommentLike(comment: BlogCommentDto) {
  if (!requireLogin() || commentLikeBusy.value) {
    return;
  }
  commentLikeBusy.value = comment.id;
  try {
    const result = await blogApi.toggleCommentLike(comment.id);
    comment.liked = result.active;
    comment.likeCount = result.count;
  } finally {
    commentLikeBusy.value = '';
  }
}

async function toggleLike() {
  if (!post.value || liking.value || !requireLogin()) {
    return;
  }
  liking.value = true;
  try {
    const result = await blogApi.toggleLike(postId);
    post.value.liked = result.active;
    post.value.likeCount = result.count;
    if (result.active) {
      track(RECOMMEND_CONTENT_TYPE.blog, postId, 'like');
    }
  } finally {
    liking.value = false;
  }
}

async function toggleFavorite() {
  if (!post.value || favoriting.value || !requireLogin()) {
    return;
  }
  favoriting.value = true;
  shareOpen.value = false;
  try {
    const result = await blogApi.toggleFavorite(postId);
    post.value.favorited = result.active;
    post.value.favoriteCount = result.count;
    if (result.active) {
      track(RECOMMEND_CONTENT_TYPE.blog, postId, 'favorite');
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
  shareOpen.value = false;
  folderPickerOpen.value = true;
}

async function copyLink() {
  shareOpen.value = false;
  const link = window.location.href;
  try {
    await navigator.clipboard.writeText(link);
    track(RECOMMEND_CONTENT_TYPE.blog, postId, 'share');
    showToast('链接已复制');
  } catch {
    showToast(link);
  }
}

function editPost() {
  void router.push({ name: 'blog-edit', params: { id: postId } });
}

function openReport() {
  if (!requireLogin()) {
    return;
  }
  shareOpen.value = false;
  reportOpen.value = true;
}

async function submitReport(action: { name?: string }) {
  reportOpen.value = false;
  await createReport({
    targetType: REPORT_TARGET_TYPE.blog,
    targetId: postId,
    reason: action.name ?? '其他',
  });
  track(RECOMMEND_CONTENT_TYPE.blog, postId, 'report');
  showToast('举报已提交');
}

async function removePost() {
  try {
    await showConfirmDialog({ title: '删除文章', message: '删除后不可恢复。' });
  } catch {
    return;
  }
  await blogApi.deletePost(postId);
  showToast('已删除');
  goBack();
}

async function removeComment(comment: BlogCommentDto, root?: BlogCommentDto) {
  try {
    await showConfirmDialog({ title: '删除评论', message: '删除后不可恢复。' });
  } catch {
    return;
  }
  await blogApi.deleteComment(comment.id);
  if (root) {
    const floor = floorOf(root.id);
    floor.items = floor.items.filter((item) => item.id !== comment.id);
    root.replyCount = Math.max(0, root.replyCount - 1);
    floor.finished = root.replyCount <= floor.items.length;
  } else {
    dropComment((item) => item.id === comment.id);
    delete floors.value[comment.id];
  }
  if (post.value) {
    // Core 删除根评论会连带整棵子楼，本地按已知的直接回复数一起扣
    post.value.commentCount = Math.max(0, post.value.commentCount - 1 - comment.replyCount);
  }
}

async function toggleFollow() {
  if (!post.value || followBusy.value || !requireLogin()) {
    return;
  }
  const target = post.value.authorId;
  followBusy.value = true;
  try {
    if (followState.value?.isFollowing) {
      await socialApi.unfollow(target);
    } else {
      await socialApi.follow(target);
    }
    followState.value = await socialApi.getFollowState(target).catch(() => followState.value);
  } finally {
    followBusy.value = false;
  }
}

function openAuthor() {
  if (post.value) {
    void router.push({ name: 'user-home', params: { userId: post.value.authorId } });
  }
}

function openList(scope: 'mine' | 'favorites') {
  void router.push({ name: 'blog', query: { scope } });
}
</script>

<template>
  <div class="post-page">
    <van-nav-bar title="文章" left-arrow fixed placeholder @click-left="goBack">
      <template #right>
        <van-icon name="ellipsis" class="nav-action" @click="shareOpen = true" />
      </template>
    </van-nav-bar>

    <StateBlock :loading="loading" :error="error" :empty="!post" @retry="load" empty-text="文章不存在或已被删除">
      <article v-if="post" class="post-body">
        <header class="post-card card">
          <div class="post-head">
            <AuthorLine
              :user-id="post.authorId"
              :name="post.authorName"
              :avatar="post.authorAvatar"
              :created-at="post.publishedAt ?? post.createdAt"
              :link="false"
            />
            <button
              v-if="!isMine"
              type="button"
              class="post-follow"
              :class="{ 'post-follow--on': followState?.isFollowing }"
              @click="toggleFollow"
            >
              {{ followText }}
            </button>
          </div>

          <h1 class="post-title">{{ post.title }}</h1>
          <p v-if="post.summary" class="post-summary">{{ post.summary }}</p>
          <van-image v-if="post.cover" class="post-cover" :src="post.cover" fit="cover" />
          <!-- Core 存的是原始正文，不做 HTML 注入，按纯文本换行呈现 -->
          <div class="post-content">{{ post.content }}</div>

          <div v-if="post.tags.length" class="post-tags">
            <span v-for="tag in post.tags" :key="tag.id" class="chip">{{ tag.name }}</span>
          </div>

          <div v-if="post.topics.length" class="post-topics">
            <router-link
              v-for="topic in post.topics"
              :key="topic.id"
              class="post-topic"
              :to="{ name: 'hashtag-detail', params: { id: topic.id } }"
            >
              #{{ topic.name }}
            </router-link>
          </div>

          <div class="tools post-meta">
            <span class="metric">
              <van-icon name="eye-o" />
              <span class="num">{{ post.viewCount }}</span>
            </span>
            <span class="metric">
              <van-icon name="comment-o" />
              <span class="num">{{ post.commentCount }}</span>
            </span>
            <span class="metric">
              <van-icon name="like-o" />
              <span class="num">{{ post.likeCount }}</span>
            </span>
            <span class="metric post-time">{{ formatTime(post.publishedAt ?? post.createdAt) }}</span>
          </div>
        </header>

        <section class="comment-section">
          <h2 class="section-head">
            评论
            <small class="num">共 {{ post.commentCount }} 条</small>
          </h2>
          <div class="post-card card">
            <div class="comment-filters">
              <button
                v-for="item in commentSorts"
                :key="item.value"
                type="button"
                class="chip comment-filter"
                :class="{ 'chip--accent': commentSort === item.value }"
                @click="commentSort = item.value"
              >
                {{ item.label }}
              </button>
              <button
                type="button"
                class="chip comment-filter comment-filter--right"
                :class="{ 'chip--accent': authorOnly }"
                @click="authorOnly = !authorOnly"
              >
                只看作者
              </button>
            </div>
            <p
              v-if="commentsLoaded && !commentsLoading && !comments.length && !commentsError"
              class="comment-empty"
            >
              {{ authorOnly ? '作者还没有回复过评论' : '还没有评论，来说两句' }}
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
                    <span v-if="comment.replyUserId" class="comment-reply">回复 {{ commentName(comment) }}：</span>
                    <MentionText :content="comment.content" :mentions="comment.mentions" />
                  </p>
                  <div class="comment-tools">
                    <button type="button" class="comment-reply-btn" @click="startReply(comment)">回复</button>
                    <button
                      type="button"
                      class="comment-like"
                      :class="{ 'comment-like--on': comment.liked }"
                      @click="toggleCommentLike(comment)"
                    >
                      <van-icon :name="comment.liked ? 'like' : 'like-o'" size="14" />
                      <span v-if="comment.likeCount" class="num">{{ comment.likeCount }}</span>
                    </button>
                    <button
                      v-if="comment.replyCount"
                      type="button"
                      class="comment-floor-btn"
                      @click="toggleFloor(comment)"
                    >
                      {{ floors[comment.id]?.open ? '收起回复' : `查看 ${comment.replyCount} 条回复` }}
                    </button>
                    <span class="comment-time">{{ formatTime(comment.createdAt) }}</span>
                  </div>

                  <ul v-if="floors[comment.id]?.open" class="comment-sub">
                    <li v-for="reply in floors[comment.id]?.items" :key="reply.id" class="comment-sub-item">
                      <div class="comment-head">
                        <AuthorLine :user-id="reply.userId" :created-at="reply.createdAt" :link="false" />
                        <button
                          v-if="reply.userId === auth.userId"
                          class="comment-delete"
                          type="button"
                          @click="removeComment(reply, comment)"
                        >
                          删除
                        </button>
                      </div>
                      <p class="comment-text">
                        <span v-if="reply.replyUserId" class="comment-reply">回复 {{ commentName(reply) }}：</span>
                        <MentionText :content="reply.content" :mentions="reply.mentions" />
                      </p>
                      <div class="comment-tools">
                        <button type="button" class="comment-reply-btn" @click="startReply(reply, comment)">
                          回复
                        </button>
                        <button
                          type="button"
                          class="comment-like"
                          :class="{ 'comment-like--on': reply.liked }"
                          @click="toggleCommentLike(reply)"
                        >
                          <van-icon :name="reply.liked ? 'like' : 'like-o'" size="14" />
                          <span v-if="reply.likeCount" class="num">{{ reply.likeCount }}</span>
                        </button>
                        <span class="comment-time">{{ formatTime(reply.createdAt) }}</span>
                      </div>
                    </li>
                    <li v-if="floors[comment.id]?.loading" class="comment-sub-foot">加载中…</li>
                    <li v-else-if="floors[comment.id]?.error" class="comment-sub-foot">
                      <button type="button" @click="loadFloor(comment)">回复加载失败，点击重试</button>
                    </li>
                    <li v-else-if="!floors[comment.id]?.finished" class="comment-sub-foot">
                      <button type="button" @click="loadFloor(comment)">查看更多回复</button>
                    </li>
                  </ul>
                </li>
              </ul>
            </van-list>
          </div>
        </section>

        <div class="post-more">
          <button type="button" class="post-more-btn" @click="openList('mine')">我的文章</button>
          <button type="button" class="post-more-btn" @click="openList('favorites')">我的收藏</button>
          <button type="button" class="post-more-btn" @click="openFolderPicker">归入收藏夹</button>
          <button v-if="isMine" type="button" class="post-more-btn" @click="editPost">编辑文章</button>
          <button v-if="isMine" type="button" class="post-more-btn post-more-btn--danger" @click="removePost">
            删除文章
          </button>
        </div>
      </article>
    </StateBlock>

    <div v-if="post" class="post-bar">
      <MentionField
        v-model="draft"
        v-model:known="knownMentions"
        class="post-input"
        panel-up
        :placeholder="replyTo ? `回复 ${replyName}：` : '写评论，输入 @ 提及某人'"
        :maxlength="500"
        @enter="submitComment"
      >
        <template v-if="replyTo" #left-icon>
          <button type="button" class="post-cancel-reply" @click="cancelReply">×</button>
        </template>
      </MentionField>
      <button class="post-action" :class="{ 'post-action--on': post.liked }" type="button" @click="toggleLike">
        <van-icon :name="post.liked ? 'like' : 'like-o'" size="20" />
        <span class="num">{{ post.likeCount }}</span>
      </button>
      <button class="post-action" :class="{ 'post-action--on': post.favorited }" type="button" @click="toggleFavorite">
        <van-icon :name="post.favorited ? 'star' : 'star-o'" size="20" />
        <span class="num">{{ post.favoriteCount }}</span>
      </button>
      <van-button class="post-send" round type="primary" :loading="submitting" @click="submitComment">
        发送
      </van-button>
    </div>

    <van-share-sheet
      v-model:show="shareOpen"
      :options="[{ name: '复制链接', icon: 'link' }]"
      @select="copyLink"
    >
      <template #description>
        <div class="share-extra">
          <button type="button" class="share-extra-btn" @click="toggleFavorite">
            <i class="iconfont share-extra-icon"
              :class="post?.favorited ? 'icon-xiangqingye-shoucangchenggong' : 'icon-shoucang'" />
            <span>{{ post?.favorited ? '已收藏' : '收藏' }}</span>
          </button>
          <button type="button" class="share-extra-btn" @click="openAuthor">
            <i class="iconfont share-extra-icon icon-yonghu" />
            <span>作者主页</span>
          </button>
          <button type="button" class="share-extra-btn share-extra-btn--danger" @click="openReport">
            <i class="iconfont share-extra-icon icon-jubao" />
            <span>举报</span>
          </button>
        </div>
      </template>
    </van-share-sheet>

    <van-action-sheet
      v-model:show="reportOpen"
      :actions="reportActions"
      title="举报原因"
      cancel-text="取消"
      close-on-click-action
      @select="submitReport"
    />

    <FavoriteFolderPickerPopup
      v-model:show="folderPickerOpen"
      :content-type="RECOMMEND_CONTENT_TYPE.blog"
      :content-id="postId"
    />
  </div>
</template>

<style scoped>
.post-page {
  min-height: 100%;
  background: var(--h5-bg);
}

.post-body {
  padding: var(--h5-gap-md) var(--h5-gap-lg) 96px;
}

.post-card {
  padding: var(--h5-gap-md);
}

.post-head {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
}

.post-head :deep(.author-line) {
  flex: 1;
  min-width: 0;
}

/* 老项目文章头部右侧那颗关注按钮 */
.post-follow {
  flex: none;
  min-width: 72px;
  height: 28px;
  padding: 0 var(--h5-gap-md);
  border: 0;
  border-radius: var(--h5-radius-pill);
  background: var(--h5-primary);
  color: var(--h5-on-cover);
  font-size: 12px;
}

.post-follow--on {
  background: var(--h5-fill);
  color: var(--h5-text-secondary);
}

.post-follow:active {
  opacity: 0.85;
}

.post-title {
  margin: var(--h5-gap-md) 0 0;
  color: var(--h5-text);
  font-size: 20px;
  font-weight: 600;
  line-height: 30px;
}

.post-summary {
  margin: var(--h5-gap-sm) 0 0;
  padding: var(--h5-gap-sm) var(--h5-gap-md);
  border-left: 2px solid var(--h5-primary);
  background: var(--h5-fill);
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
}

.post-cover {
  margin-top: var(--h5-gap-md);
  overflow: hidden;
  width: 100%;
  border-radius: var(--h5-radius-chip);
}

.post-content {
  margin: var(--h5-gap-md) 0 0;
  color: var(--h5-text);
  font-size: 15px;
  line-height: 28px;
  white-space: pre-wrap;
  word-break: break-word;
}

.post-tags {
  display: flex;
  flex-wrap: wrap;
  gap: var(--h5-gap-xs);
  margin-top: var(--h5-gap-md);
}

.post-topics {
  display: flex;
  flex-wrap: wrap;
  gap: var(--h5-gap-sm);
  margin-top: var(--h5-gap-sm);
}

.post-topic {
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

.post-meta {
  margin-top: var(--h5-gap-md);
  padding-top: var(--h5-gap-sm);
  border-top: 1px solid var(--h5-hairline);
}

.post-time {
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

/* 评论筛选条：对应 Core 的 sortBy 与 authorOnly */
.comment-filters {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  padding-bottom: var(--h5-gap-md);
  border-bottom: 1px solid var(--h5-hairline);
}

.comment-filter {
  min-height: 32px;
  padding: 3px 12px;
  border: 0;
  font-size: 12px;
  line-height: 18px;
}

.comment-filter:active {
  opacity: 0.7;
}

.comment-filter--right {
  margin-left: auto;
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
  padding-left: calc(var(--h5-avatar-sm) + var(--h5-gap-sm));
  font-size: 14px;
  line-height: 22px;
  word-break: break-word;
}

.comment-reply {
  color: var(--h5-primary);
}

.comment-tools {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  padding-left: calc(var(--h5-avatar-sm) + var(--h5-gap-sm));
  margin-top: var(--h5-gap-xs);
}

.comment-reply-btn {
  border: 0;
  background: none;
  padding: 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.comment-reply-btn:active {
  color: var(--h5-primary);
}

/* 评论点赞：数量只在有点赞时出现，避免整排 0 */
.comment-like {
  display: flex;
  align-items: center;
  gap: 2px;
  border: 0;
  background: none;
  padding: 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.comment-like:active {
  opacity: 0.7;
}

.comment-like--on {
  color: var(--h5-primary);
}

.comment-time {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

/* 楼层入口：只有 Core 回了 replyCount 才出现 */
.comment-floor-btn {
  border: 0;
  background: none;
  padding: 0;
  color: var(--h5-primary);
  font-size: 12px;
}

.comment-floor-btn:active {
  opacity: 0.7;
}

.comment-sub {
  margin: var(--h5-gap-sm) 0 0;
  padding: var(--h5-gap-xs) var(--h5-gap-md);
  list-style: none;
  border-radius: var(--h5-radius-chip);
  background: var(--h5-fill);
}

.comment-sub-item {
  padding: var(--h5-gap-sm) 0;
}

.comment-sub-item + .comment-sub-item {
  border-top: 1px solid var(--h5-hairline);
}

.comment-sub-item .comment-text,
.comment-sub-item .comment-tools {
  padding-left: 0;
}

.comment-sub-foot {
  padding: var(--h5-gap-xs) 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  text-align: center;
}

.comment-sub-foot button {
  border: 0;
  background: none;
  padding: 0;
  color: var(--h5-primary);
  font-size: 12px;
}

.post-more {
  display: flex;
  gap: var(--h5-gap-sm);
  margin-top: var(--h5-gap-lg);
}

.post-more-btn {
  flex: 1;
  height: 36px;
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-pill);
  background: var(--h5-card);
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.post-more-btn--danger {
  color: var(--h5-danger);
}

.post-bar {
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

.post-input {
  flex: 1;
  min-width: 0;
  border-radius: var(--h5-radius-card);
  background: var(--h5-fill);
}

/* 输入框内部是 Vant 单元格，圆角要落在它自己身上：外层用 overflow 裁切会连 @ 候选面板一起裁掉 */
.post-input :deep(.van-cell) {
  border-radius: var(--h5-radius-card);
}

.post-cancel-reply {
  border: 0;
  background: none;
  color: var(--h5-text-tertiary);
  font-size: 16px;
}

.post-action {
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

.post-action:active {
  opacity: 0.7;
}

.post-action--on {
  color: var(--h5-primary);
}

.post-send {
  flex: none;
  padding: 0 var(--h5-gap-lg);
}

/* 分享面板里的收藏、作者主页与举报入口 */
.share-extra {
  display: flex;
  gap: var(--h5-gap-lg);
  padding: var(--h5-gap-md) 0 0;
  border-top: 1px solid var(--h5-hairline);
}

.share-extra-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--h5-gap-xs);
  border: 0;
  background: none;
  color: var(--h5-text-secondary);
  font-size: 12px;
}

.share-extra-btn:active {
  opacity: 0.7;
}

.share-extra-btn--danger {
  color: var(--h5-danger);
}

.share-extra-icon {
  font-size: 20px;
}
</style>
