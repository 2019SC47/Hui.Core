<template>
  <view class="detail">
    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="博客不存在或已删除"
      @retry="loadAll"
    >
      <view v-if="post" class="detail__body">
        <view class="article">
          <text class="article__title">{{ post.title }}</text>
          <view class="article__byline">
            <user-avatar class="article__avatar" :user-id="post.authorId" :size="56" />
            <text class="article__author-name">{{ users.nameOf(post.authorId) }}</text>
            <text class="article__dot">·</text>
            <text class="article__time">{{ timeAgo(post.publishedAt ?? post.createdAt) }}</text>
            <text class="article__dot">·</text>
            <view class="article__read">
              <view class="hui-icon is-xs hui-icon--view" />
              <text>{{ post.viewCount }}</text>
            </view>
            <text v-if="post.status !== 1" class="article__draft hui-chip is-warn">草稿</text>
          </view>
          <image v-if="post.cover" class="article__cover" :src="toFileUrl(post.cover)" mode="widthFix" />
          <view class="article__content">
            <markdown-body :content="post.content" />
          </view>
          <view v-if="post.tags.length" class="article__tags">
            <text v-for="tag in post.tags" :key="tag.id" class="article__tag hui-chip is-accent is-pill">{{ tag.name }}</text>
          </view>
          <topic-chips :topics="post.topics" />

          <view v-if="isAuthor" class="article__author-ops">
            <view class="article__op" hover-class="hui-press" @tap="editPost">
              <view class="hui-icon is-xs article__op-icon hui-icon--edit" />
              <text>编辑</text>
            </view>
            <view class="article__op article__op--danger" hover-class="hui-press" @tap="removePost">删除</view>
          </view>
        </view>

        <view class="comments">
          <view class="comments__head">
            <text class="comments__title">评论</text>
            <text class="comments__count">{{ post.commentCount }}</text>
          </view>

          <view v-if="!threads.length" class="comments__empty">还没有评论，占个沙发</view>

          <view v-for="thread in threads" :key="thread.id" class="comment">
            <view class="comment__row" hover-class="hui-press" @tap="replyTo(thread)">
              <user-avatar class="comment__avatar" :user-id="thread.userId" :size="64" />
              <view class="comment__main">
                <view class="comment__who">
                  <text class="comment__user">{{ users.nameOf(thread.userId) }}</text>
                  <text class="comment__time">{{ timeAgo(thread.createdAt) }}</text>
                  <view
                    v-if="isMine(thread.userId)"
                    class="comment__del"
                    hover-class="hui-press"
                    @tap.stop="removeComment(thread)"
                  >
                    删除
                  </view>
                </view>
                <mention-text class="comment__content" :content="thread.content" :mentions="thread.mentions" />
                <view class="comment__ops">
                  <view class="comment__like" :class="{ 'is-on': thread.liked }" hover-class="hui-press" @tap.stop="likeComment(thread.id)">
                    <view
                      class="hui-icon is-xs comment__like-icon hui-icon--like"
                      :class="{ 'is-on': thread.liked }"
                    />
                    <text class="comment__like-count">{{ thread.likeCount }}</text>
                  </view>
                </view>
              </view>
            </view>

            <view v-if="thread.replies.length" class="comment__replies">
              <view
                v-for="reply in thread.replies"
                :key="reply.id"
                class="comment__reply"
                hover-class="hui-press"
                @tap="replyTo(reply, thread)"
              >
                <user-avatar class="comment__avatar" :user-id="reply.userId" :size="48" />
                <view class="comment__main">
                  <view class="comment__who">
                    <text class="comment__user">{{ users.nameOf(reply.userId) }}</text>
                    <text v-if="reply.replyUserId" class="comment__at">
                      回复 {{ users.nameOf(reply.replyUserId) }}
                    </text>
                    <text class="comment__time">{{ timeAgo(reply.createdAt) }}</text>
                    <view v-if="isMine(reply.userId)" class="comment__del" hover-class="hui-press" @tap.stop="removeComment(reply)">
                      删除
                    </view>
                  </view>
                  <mention-text class="comment__content" :content="reply.content" :mentions="reply.mentions" />
                  <view class="comment__ops">
                    <view class="comment__like" :class="{ 'is-on': reply.liked }" hover-class="hui-press" @tap.stop="likeComment(reply.id)">
                      <view
                        class="hui-icon is-xs comment__like-icon hui-icon--like"
                        :class="{ 'is-on': reply.liked }"
                      />
                      <text class="comment__like-count">{{ reply.likeCount }}</text>
                    </view>
                  </view>
                </view>
              </view>
            </view>
          </view>
        </view>

        <view class="footer-space" />

        <view class="action-bar">
          <view class="action-bar__input" hover-class="hui-press" @tap="focusInput">
            <view class="hui-icon is-sm action-bar__input-icon hui-icon--edit" />
            <text>写评论…</text>
          </view>
          <state-icon name="comment" :count="post.commentCount" @tap="focusInput" />
          <state-icon name="like" :active="post.liked" :count="post.likeCount" @tap="toggle('like')" />
          <state-icon name="collect" :active="post.favorited" :count="post.favoriteCount" @tap="toggle('favorite')" />
          <view v-if="post.favorited" class="hui-folder-tag" hover-class="hui-press" @tap="folderOpen = true">
            <view class="hui-icon is-sm hui-icon--folder" />
            <text class="hui-folder-tag__text">归入夹</text>
          </view>
          <view class="hui-action-more" hover-class="hui-press" @tap="openReport">
            <view class="hui-glyph icon-gengduo" />
            <text class="hui-action-more__text">更多</text>
          </view>
        </view>

        <view v-if="inputFocused" class="composer">
          <view class="composer__head">
            <text class="composer__label">{{ replyLabel ? `回复 ${replyLabel}` : '新评论' }}</text>
            <view v-if="replyTarget" class="composer__cancel" hover-class="hui-press" @tap="clearReply">取消回复</view>
          </view>
          <textarea
            :value="draft"
            class="composer__input"
            :focus="true"
            :maxlength="500"
            placeholder="友善发言，输入 @ 提及某人"
            placeholder-class="composer__placeholder"
            @input="onDraftInput"
          />
          <mention-panel
            v-if="mentionOpen"
            :users="mentionCandidates"
            :loading="mentionSearching"
            :failed="mentionSearchFailed"
            :avatars="mentionAvatars"
            @pick="pickMention"
          />
          <view class="composer__foot">
            <view class="composer__ghost" hover-class="hui-press" @tap="closeInput">收起</view>
            <view
              class="composer__send"
              :class="{ 'composer__send--busy': submitting }"
              hover-class="hui-press-dark"
              @tap="submitComment"
            >
              {{ submitting ? '发送中' : '发送' }}
            </view>
          </view>
        </view>
      </view>
    </state-block>

    <report-sheet
      :open="reportOpen"
      :target-type="REPORT_TARGET_TYPE.blog"
      :target-id="postId"
      :title="post?.title"
      @close="reportOpen = false"
    />

    <folder-picker-sheet
      :open="folderOpen"
      :content-type="RECOMMEND_CONTENT_TYPE.blog"
      :content-id="postId"
      @close="folderOpen = false"
    />
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onHide, onLoad, onReachBottom, onShow, onUnload } from '@dcloudio/uni-app';
import {
  addComment,
  deleteComment,
  deletePost,
  getPost,
  listComments,
  toggleCommentLike,
  toggleFavorite,
  toggleLike,
  type BlogComment,
  type BlogPostDetail,
} from '@/api/blog';
import { ApiError } from '@/api/types';
import { REPORT_TARGET_TYPE } from '@/api/report';
import { RECOMMEND_CONTENT_TYPE, RECOMMEND_EVENT_TYPE } from '@/api/recommend';
import { flushRecommendEvents, trackRecommendEvent } from '@/composables/use-recommend-events';
import {
  createDwellTracker,
  pauseDwell,
  startDwell,
  takeDwellSeconds,
} from '@/utils/recommend-events';
import { canReport } from '@/utils/report';
import { navigateBack, navigateTo } from '@/utils/navigate';
import {
  MENTION_LIMIT_MESSAGE,
  MENTION_MAX_POSITIONS,
  rebuildMentions,
  toMentionDtos,
} from '@/utils/mention';
import { useMention } from '@/composables/use-mention';
import { showConfirm, toastError, showToast } from '@/utils/ui';
import { createWriteLock } from '@/utils/write-lock';
import { requireLogin, currentUserId } from '@/utils/auth-guard';
import { useUsersStore } from '@/stores/users';
import { timeAgo, toFileUrl } from '@/utils/format';
import { usePagedList, type ListState } from '@/composables/use-paged-list';

interface CommentThread extends BlogComment {
  replies: BlogComment[];
}

const postId = ref('');
const post = ref<BlogPostDetail | null>(null);
const state = ref<ListState>('loading');
const errorText = ref('加载失败');

const {
  items: comments,
  load: loadComments,
  loadMore: loadMoreComments,
} = usePagedList((pageIndex, pageSize) => listComments(postId.value, { pageIndex, pageSize }));

const inputFocused = ref(false);
const submitting = ref(false);
const draft = ref('');
const replyTarget = ref<BlogComment | null>(null);
const likingId = ref('');
const articleActions = createWriteLock();
const reportOpen = ref(false);

const {
  knownMentions,
  mentionCandidates,
  mentionOpen,
  mentionSearching,
  mentionSearchFailed,
  mentionAvatars,
  onInput: onDraftInput,
  pick: pickMention,
  reset: resetMentions,
} = useMention({
  get: () => draft.value,
  set: (value) => {
    draft.value = value;
  },
});
/** 收藏态下才出现的「归入收藏夹」浮层开关。 */
const folderOpen = ref(false);
/** dwell 只累计「页面可见」区间，与推荐行为埋点的真实停留语义一致。 */
const dwell = createDwellTracker();

const users = useUsersStore();

const isAuthor = computed(() => Boolean(post.value?.authorId) && post.value?.authorId === currentUserId());

const replyLabel = computed(() => (replyTarget.value ? users.nameOf(replyTarget.value.userId) : ''));

/** 举报入口只放在「更多」菜单里，不给每张卡片或正文区再铺按钮。 */
function openReport(): void {
  if (!canReport(postId.value) || !requireLogin()) {
    return;
  }

  uni.showActionSheet({
    itemList: ['举报该内容'],
    success: () => {
      reportOpen.value = true;
    },
  });
}

const threads = computed<CommentThread[]>(() => {
  const byId = new Map(comments.value.map((item) => [item.id, item]));
  const isRoot = (item: BlogComment) => !item.parentId || !byId.has(item.parentId);
  const roots = comments.value.filter(isRoot);
  const replies = new Map<string, BlogComment[]>(roots.map((root) => [root.id, []]));

  for (const item of comments.value) {
    if (isRoot(item)) {
      continue;
    }

    // 回复的回复仍然挂在一级评论下展示，展示层级压平但 parentId 保持服务端语义。
    let ancestor = byId.get(item.parentId!)!;
    while (ancestor.parentId && byId.has(ancestor.parentId)) {
      ancestor = byId.get(ancestor.parentId)!;
    }

    replies.get(ancestor.id)?.push(item);
  }

  return roots.map((root) => ({ ...root, replies: replies.get(root.id) ?? [] }));
});

/** 详情内联了作者昵称头像，评论人仍按一次批量请求获取；已查过的 ID 由缓存拦下。 */
function ensureUsers(): void {
  if (post.value) {
    users.seedAuthors([post.value]);
  }

  const ids: Array<string | undefined> = [];
  comments.value.forEach((item) => {
    ids.push(item.userId, item.replyUserId);
  });

  users.ensure(ids);
}

async function loadAll(): Promise<void> {
  state.value = 'loading';
  try {
    post.value = await getPost(postId.value);
    await loadComments(true);
    state.value = 'ready';
    startDwell(dwell, Date.now());
    trackRecommendEvent({
      contentType: RECOMMEND_CONTENT_TYPE.blog,
      contentId: postId.value,
      eventType: RECOMMEND_EVENT_TYPE.view,
    });
  } catch (error) {
    // 内容不存在统一跳兜底页，页面内错误态留给网络、权限等其它异常。
    if (error instanceof ApiError && error.status === 404 && !post.value) {
      uni.redirectTo({ url: '/pages/error/404' });
      return;
    }

    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = post.value ? 'ready' : 'error';
  } finally {
    ensureUsers();
  }
}

function editPost(): void {
  navigateTo(`/pages/blog/editor?id=${postId.value}`);
}

async function removePost(): Promise<void> {
  if (!(await showConfirm('删除后该博客的评论、点赞和收藏关系会一并清除。', '删除博客'))) {
    return;
  }

  try {
    await deletePost(postId.value);
    showToast('已删除', 'success');
    navigateBack();
  } catch (error) {
    toastError(error, '删除失败');
  }
}

function focusInput(): void {
  if (!requireLogin()) {
    return;
  }
  inputFocused.value = true;
}

function closeInput(): void {
  inputFocused.value = false;
  clearReply();
  draft.value = '';
  // 草稿都丢了，已选清单留着会把下一次手打的 @名字 认成上一个人。
  resetMentions();
}

function replyTo(target: BlogComment, root?: BlogComment): void {
  if (!requireLogin()) {
    return;
  }
  replyTarget.value = root ?? target;
  inputFocused.value = true;
}

function clearReply(): void {
  replyTarget.value = null;
}

async function submitComment(): Promise<void> {
  if (submitting.value) {
    return;
  }
  const content = draft.value.trim();
  if (!content) {
    showToast('评论内容不能为空');
    return;
  }
  if (!requireLogin()) {
    return;
  }

  const mentions = rebuildMentions(content, knownMentions.value);
  if (mentions.length > MENTION_MAX_POSITIONS) {
    showToast(MENTION_LIMIT_MESSAGE);
    return;
  }

  submitting.value = true;
  try {
    const parent = replyTarget.value;
    const id = await addComment(postId.value, {
      parentId: parent ? parent.id : undefined,
      replyUserId: parent && parent.userId !== currentUserId() ? parent.userId : undefined,
      content,
      mentions,
    });
    if (post.value) {
      post.value.commentCount += 1;
    }
    draft.value = '';
    resetMentions();
    clearReply();
    inputFocused.value = false;
    comments.value.push({
      id,
      postId: postId.value,
      userId: currentUserId(),
      parentId: parent?.id,
      replyUserId: parent && parent.userId !== currentUserId() ? parent.userId : undefined,
      content,
      replyCount: 0,
      // 新评论还没有人回复，也还没被任何人点赞。
      likeCount: 0,
      liked: false,
      createdAt: new Date().toISOString(),
      mentions: toMentionDtos(mentions),
    });
    ensureUsers();
    trackRecommendEvent({
      contentType: RECOMMEND_CONTENT_TYPE.blog,
      contentId: postId.value,
      eventType: RECOMMEND_EVENT_TYPE.comment,
    });
    showToast('评论成功');
  } catch (error) {
    toastError(error, '评论失败');
  } finally {
    submitting.value = false;
  }
}

function isMine(userId: string): boolean {
  return Boolean(userId) && userId === currentUserId();
}

/** 服务端删除一级评论时连带整棵回复树，评论数按同样范围扣减。 */
function collectSubtreeIds(rootId: string): Set<string> {
  const ids = new Set([rootId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const item of comments.value) {
      if (item.parentId && ids.has(item.parentId) && !ids.has(item.id)) {
        ids.add(item.id);
        grew = true;
      }
    }
  }
  return ids;
}

async function removeComment(target: BlogComment): Promise<void> {
  if (!(await showConfirm('删除后其下的回复会一并删除。', '删除评论'))) {
    return;
  }

  try {
    await deleteComment(target.id);
    const removed = collectSubtreeIds(target.id);
    comments.value = comments.value.filter((item) => !removed.has(item.id));
    if (post.value) {
      post.value.commentCount = Math.max(0, post.value.commentCount - removed.size);
    }
    showToast('已删除', 'success');
  } catch (error) {
    toastError(error, '删除失败');
  }
}

/** 点赞结果一律用服务端返回值，本地不自加自减；threads 是计算属性里的拷贝，所以只改 comments.value 的原对象。 */
async function likeComment(commentId: string): Promise<void> {
  if (!requireLogin() || likingId.value) {
    return;
  }

  const target = comments.value.find((item) => item.id === commentId);
  if (!target) {
    return;
  }

  likingId.value = commentId;
  try {
    const result = await toggleCommentLike(commentId);
    target.liked = result.active;
    target.likeCount = result.count;
  } catch (error) {
    toastError(error, '点赞失败');
  } finally {
    likingId.value = '';
  }
}

async function toggle(kind: 'like' | 'favorite'): Promise<void> {
  if (!post.value || !requireLogin()) {
    return;
  }

  const target = post.value;
  await articleActions.run(kind, async () => {
    try {
      const result = kind === 'like' ? await toggleLike(target.id) : await toggleFavorite(target.id);
      target.liked = kind === 'like' ? result.active : target.liked;
      target.favorited = kind === 'favorite' ? result.active : target.favorited;

      if (result.active) {
        // 只在真实点亮时记事件：取消动作没有对应 eventType，不伪造。
        trackRecommendEvent({
          contentType: RECOMMEND_CONTENT_TYPE.blog,
          contentId: target.id,
          eventType: kind === 'like' ? RECOMMEND_EVENT_TYPE.like : RECOMMEND_EVENT_TYPE.favorite,
        });
      }

      if (kind === 'like') {
        target.likeCount = result.count;
      } else {
        target.favoriteCount = result.count;
      }
    } catch (error) {
      toastError(error, '操作失败');
    }
  });
}

onLoad((query) => {
  postId.value = query?.id ?? '';

  if (!postId.value) {
    state.value = 'empty';
    return;
  }

  void loadAll();
});

onReachBottom(() => {
  void loadMoreComments();
});

/** 离页带走埋点队列；dwell 只在真正离开页面时结算一次，切后台不算读完。 */
onShow(() => {
  if (post.value) {
    startDwell(dwell, Date.now());
  }
});

onHide(() => {
  pauseDwell(dwell, Date.now());
  void flushRecommendEvents();
});

onUnload(() => {
  const seconds = takeDwellSeconds(dwell, Date.now());
  if (seconds >= 5) {
    trackRecommendEvent({
      contentType: RECOMMEND_CONTENT_TYPE.blog,
      contentId: postId.value,
      eventType: RECOMMEND_EVENT_TYPE.dwell,
      value: seconds,
    });
  }
  void flushRecommendEvents();
});
</script>

<style lang="scss" scoped>
.detail {
  min-height: 100vh;
  background: $hui-bg-color-page;

  &__body {
    display: flex;
    flex-direction: column;
  }
}

.article {
  padding: $hui-spacing-md $hui-gap-page-x;
  background: $hui-bg-color;

  &__title {
    display: block;
    font-size: $hui-font-size-xl;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__byline {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    margin-top: $hui-spacing-sm;
  }

  &__avatar {
    margin-right: $hui-spacing-xs;
  }

  &__author-name {
    font-size: $hui-font-size-xs;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-secondary;
  }

  &__dot {
    margin: 0 $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__time {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__read {
    display: flex;
    align-items: center;

    text {
      margin-left: $hui-spacing-xs;
      font-size: $hui-font-size-xs;
      color: $hui-text-color-secondary;
    }
  }

  &__draft {
    margin-left: $hui-spacing-sm;
  }

  &__cover {
    width: 100%;
    margin-top: $hui-spacing-base;
    border-radius: $hui-radius-base;
    background: $hui-bg-color-page;
  }

  &__content {
    margin-top: $hui-spacing-md;
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    margin-top: $hui-spacing-sm;
  }

  &__tag {
    margin: 0 $hui-spacing-xs $hui-spacing-xs 0;
  }

  &__author-ops {
    display: flex;
    justify-content: flex-end;
    margin-top: $hui-spacing-base;
    padding-top: $hui-spacing-sm;
    border-top: 2rpx solid $hui-border-color;
  }

  &__op {
    display: flex;
    align-items: center;
    height: $hui-tap-height;
    margin-left: $hui-spacing-sm;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
    border: 2rpx solid $hui-border-color-strong;
    border-radius: $hui-radius-pill;

    &--danger {
      color: $hui-color-danger;
      border-color: rgba(220, 38, 38, 0.35);
    }
  }

  &__op-icon {
    margin-right: $hui-spacing-xs;
  }
}

.comments {
  margin-top: $hui-spacing-sm;
  padding: $hui-spacing-md $hui-gap-page-x $hui-spacing-sm;
  background: $hui-bg-color;

  &__head {
    position: sticky;
    top: 0;
    z-index: 5;
    display: flex;
    align-items: baseline;
    margin: -$hui-spacing-md (-$hui-gap-page-x) $hui-spacing-sm;
    padding: $hui-spacing-sm $hui-gap-page-x;
    background: $hui-bg-color;
    border-bottom: $hui-hairline;
  }

  &__title {
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__count {
    margin-left: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__empty {
    padding: $hui-spacing-xl 0;
    font-size: $hui-font-size-sm;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}

.comment {
  padding: $hui-spacing-sm 0;

  & + & {
    border-top: $hui-hairline;
  }

  &__row {
    display: flex;
    align-items: flex-start;
    border-radius: $hui-radius-base;
  }

  &__avatar {
    margin-right: $hui-spacing-sm;
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__who {
    display: flex;
    align-items: center;
    min-height: $hui-tap-height;
    flex-wrap: wrap;
  }

  &__user {
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-secondary;
  }

  &__at {
    margin-left: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-color-primary-text;
  }

  &__time {
    margin-left: auto;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__del {
    display: flex;
    align-items: center;
    height: $hui-tap-height;
    margin-left: $hui-spacing-sm;
    padding: 0 $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-color-danger;
    border-radius: $hui-radius-sm;
  }

  &__content {
    display: block;
    margin-bottom: $hui-spacing-sm;
    font-size: $hui-font-size-base;
    line-height: $hui-line-height-base;
    color: $hui-text-color;
  }

  &__ops {
    display: flex;
    align-items: center;
    margin-bottom: $hui-spacing-sm;
  }

  &__like {
    display: flex;
    align-items: center;
    /* 点赞是可以独立按的控件，按高度够 88rpx，不跟正文抢点击区域。 */
    min-height: $hui-tap-height;
    padding: 0 $hui-spacing-xs;
    margin-left: -$hui-spacing-xs;
    border-radius: $hui-radius-sm;

    /* 图标的实心强调态由全局 .hui-icon--like.is-on 负责，这里只把数字跟着变色。 */
    &.is-on .comment__like-count {
      color: $hui-color-primary-text;
      font-weight: $hui-font-weight-medium;
    }
  }

  &__like-icon {
    margin-right: $hui-spacing-xs;
  }

  &__like-count {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__replies {
    margin: 0 0 $hui-spacing-sm $hui-spacing-xl;
    padding: $hui-spacing-xs $hui-spacing-sm;
    background: $hui-bg-color-subtle;
    border-radius: $hui-radius-base;
  }

  &__reply {
    display: flex;
    align-items: flex-start;
    padding: $hui-spacing-xs 0;
    border-radius: $hui-radius-sm;
  }
}

.footer-space {
  height: 200rpx;
}

.action-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  padding: $hui-spacing-sm $hui-gap-page-x;
  padding-bottom: calc(#{$hui-spacing-sm} + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  box-shadow: $hui-shadow-bar;

  &__input {
    display: flex;
    align-items: center;
    flex: 1;
    height: $hui-tap-height;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-base;
    color: $hui-text-color-placeholder;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-pill;
  }

  &__input-icon {
    margin-right: $hui-spacing-xs;
  }
}

.composer {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 21;
  padding: $hui-spacing-base $hui-gap-page-x;
  padding-bottom: calc(#{$hui-spacing-base} + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  border-radius: $hui-radius-xl $hui-radius-xl 0 0;
  box-shadow: $hui-shadow-pop;

  &__head {
    display: flex;
    align-items: center;
    margin-bottom: $hui-spacing-sm;
  }

  &__label {
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__cancel {
    display: flex;
    align-items: center;
    min-height: $hui-tap-height;
    margin-left: auto;
    padding: 0 0 0 $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary-text;
  }

  &__input {
    width: 100%;
    height: 200rpx;
    padding: $hui-spacing-sm;
    font-size: $hui-font-size-base;
    line-height: $hui-line-height-base;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-base;
    box-sizing: border-box;
  }

  &__placeholder {
    color: $hui-text-color-placeholder;
  }

  &__foot {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    margin-top: $hui-spacing-sm;
  }

  &__ghost {
    display: flex;
    align-items: center;
    height: $hui-tap-height;
    margin-right: $hui-spacing-base;
    padding: 0 $hui-spacing-sm;
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;
    border-radius: $hui-radius-pill;
  }

  &__send {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    min-width: 200rpx;
    padding: 0 $hui-spacing-lg;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;

    &--busy {
      background: $hui-color-primary-dark;
    }
  }
}
</style>
