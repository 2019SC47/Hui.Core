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
          <view class="article__author">
            <user-avatar :user-id="post.authorId" :size="68" />
            <view class="article__author-info">
              <text class="article__author-name">{{ users.nameOf(post.authorId) }}</text>
              <text class="article__author-time">{{ timeAgo(post.publishedAt ?? post.createdAt) }}</text>
            </view>
          </view>
          <text class="article__title">{{ post.title }}</text>
          <view class="article__meta">
            <text>{{ post.viewCount }} 阅读</text>
            <text>{{ post.likeCount }} 点赞</text>
            <text v-if="post.status !== 1" class="article__draft">草稿</text>
          </view>
          <image v-if="post.cover" class="article__cover" :src="toFileUrl(post.cover)" mode="widthFix" />
          <view class="article__content">
            <text v-for="(paragraph, index) in paragraphs" :key="index" class="article__p">{{
              paragraph
            }}</text>
          </view>
          <view v-if="post.tags.length" class="article__tags">
            <text v-for="tag in post.tags" :key="tag.id" class="article__tag">{{ tag.name }}</text>
          </view>

          <view v-if="isAuthor" class="article__author-ops">
            <text class="article__op" @tap="editPost">编辑</text>
            <text class="article__op article__op--danger" @tap="removePost">删除</text>
          </view>
        </view>

        <view class="comments">
          <view class="comments__head">
            <text class="comments__title">评论</text>
            <text class="comments__count">{{ post.commentCount }}</text>
          </view>

          <view v-if="!threads.length" class="comments__empty">还没有评论，占个沙发</view>

          <view v-for="thread in threads" :key="thread.id" class="comment">
            <view class="comment__row" @tap="replyTo(thread)">
              <user-avatar class="comment__avatar" :user-id="thread.userId" :size="56" />
              <view class="comment__main">
                <view class="comment__who">
                  <text class="comment__user">{{ users.nameOf(thread.userId) }}</text>
                  <text class="comment__time">{{ timeAgo(thread.createdAt) }}</text>
                  <text v-if="isMine(thread.userId)" class="comment__del" @tap.stop="removeComment(thread)">删除</text>
                </view>
                <text class="comment__content">{{ thread.content }}</text>
              </view>
            </view>

            <view v-if="thread.replies.length" class="comment__replies">
              <view
                v-for="reply in thread.replies"
                :key="reply.id"
                class="comment__reply"
                @tap="replyTo(reply, thread)"
              >
                <user-avatar class="comment__avatar" :user-id="reply.userId" :size="44" />
                <view class="comment__main">
                  <view class="comment__who">
                    <text class="comment__user">{{ users.nameOf(reply.userId) }}</text>
                    <text v-if="reply.replyUserId" class="comment__at">
                      回复 {{ users.nameOf(reply.replyUserId) }}
                    </text>
                    <text class="comment__time">{{ timeAgo(reply.createdAt) }}</text>
                    <text v-if="isMine(reply.userId)" class="comment__del" @tap.stop="removeComment(reply)">
                      删除
                    </text>
                  </view>
                  <text class="comment__content">{{ reply.content }}</text>
                </view>
              </view>
            </view>
          </view>
        </view>

        <view class="footer-space" />

        <view class="action-bar">
          <view class="action-bar__input" @tap="focusInput">写评论…</view>
          <view class="action-bar__btn" :class="{ 'action-bar__btn--on': post.liked }" @tap="toggle('like')">
            <text>赞 {{ post.likeCount }}</text>
          </view>
          <view
            class="action-bar__btn"
            :class="{ 'action-bar__btn--on': post.favorited }"
            @tap="toggle('favorite')"
          >
            <text>藏 {{ post.favoriteCount }}</text>
          </view>
        </view>

        <view v-if="inputFocused" class="composer">
          <view class="composer__head">
            <text class="composer__label">{{ replyLabel ? `回复 ${replyLabel}` : '新评论' }}</text>
            <text v-if="replyTarget" class="composer__cancel" @tap="clearReply">取消回复</text>
          </view>
          <textarea
            v-model="draft"
            class="composer__input"
            :focus="true"
            :maxlength="500"
            placeholder="友善发言"
            placeholder-class="composer__placeholder"
          />
          <view class="composer__foot">
            <text class="composer__ghost" @tap="closeInput">收起</text>
            <text class="composer__send" :class="{ 'composer__send--busy': submitting }" @tap="submitComment">
              发送
            </text>
          </view>
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onReachBottom } from '@dcloudio/uni-app';
import {
  addComment,
  deleteComment,
  deletePost,
  getPost,
  listComments,
  toggleFavorite,
  toggleLike,
  type BlogComment,
  type BlogPostDetail,
} from '@/api/blog';
import { navigateBack, navigateTo } from '@/utils/navigate';
import { showConfirm, toastError, showToast } from '@/utils/ui';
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

const users = useUsersStore();

const isAuthor = computed(() => Boolean(post.value?.authorId) && post.value?.authorId === currentUserId());

const paragraphs = computed(() => post.value?.content.split(/\n{2,}/).filter(Boolean) ?? []);

const replyLabel = computed(() => (replyTarget.value ? users.nameOf(replyTarget.value.userId) : ''));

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

/** 作者与评论人的昵称头像按一次批量请求获取；已查过的 ID 由缓存拦下。 */
function ensureUsers(): void {
  const ids: Array<string | undefined> = [];
  if (post.value) {
    ids.push(post.value.authorId);
  }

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
  } catch (error) {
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

  submitting.value = true;
  try {
    const parent = replyTarget.value;
    const id = await addComment(postId.value, {
      parentId: parent ? parent.id : undefined,
      replyUserId: parent && parent.userId !== currentUserId() ? parent.userId : undefined,
      content,
    });
    if (post.value) {
      post.value.commentCount += 1;
    }
    draft.value = '';
    clearReply();
    inputFocused.value = false;
    comments.value.push({
      id,
      postId: postId.value,
      userId: currentUserId(),
      parentId: parent?.id,
      replyUserId: parent && parent.userId !== currentUserId() ? parent.userId : undefined,
      content,
      createdAt: new Date().toISOString(),
    });
    ensureUsers();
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

async function toggle(kind: 'like' | 'favorite'): Promise<void> {
  if (!post.value || !requireLogin()) {
    return;
  }

  const target = post.value;

  try {
    const result = kind === 'like' ? await toggleLike(target.id) : await toggleFavorite(target.id);
    target.liked = kind === 'like' ? result.active : target.liked;
    target.favorited = kind === 'favorite' ? result.active : target.favorited;

    if (kind === 'like') {
      target.likeCount = result.count;
    } else {
      target.favoriteCount = result.count;
    }
  } catch (error) {
    toastError(error, '操作失败');
  }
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
  padding: $hui-spacing-base;
  background: $hui-bg-color;

  &__author {
    display: flex;
    align-items: center;
    margin-bottom: $hui-spacing-sm;
  }

  &__author-info {
    display: flex;
    flex-direction: column;
    margin-left: 16rpx;
  }

  &__author-name {
    font-size: $hui-font-size-base;
    font-weight: 500;
    color: $hui-text-color;
  }

  &__author-time {
    margin-top: 4rpx;
    font-size: 22rpx;
    color: $hui-text-color-placeholder;
  }

  &__title {
    font-size: 44rpx;
    font-weight: 600;
    line-height: 1.35;
    color: $hui-text-color;
  }

  &__meta {
    display: flex;
    margin-top: 12rpx;

    text {
      margin-right: 28rpx;
      font-size: 24rpx;
      color: $hui-text-color-placeholder;
    }
  }

  &__cover {
    width: 100%;
    margin-top: $hui-spacing-base;
    border-radius: $hui-radius-sm;
    background: $hui-bg-color-page;
  }

  &__content {
    margin-top: $hui-spacing-base;
  }

  &__p {
    display: block;
    margin-bottom: 24rpx;
    font-size: 30rpx;
    line-height: 1.75;
    color: $hui-text-color;
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    margin-top: $hui-spacing-sm;
  }

  &__tag {
    margin: 0 12rpx 8rpx 0;
    padding: 2rpx 14rpx;
    font-size: 22rpx;
    color: $hui-color-primary;
    background: $hui-color-primary-light;
    border-radius: $hui-radius-sm;
  }

  &__draft {
    padding: 0 12rpx;
    font-size: 22rpx;
    color: $hui-color-warning;
    border: 2rpx solid rgba(245, 158, 11, 0.5);
    border-radius: $hui-radius-sm;
  }

  &__author-ops {
    display: flex;
    justify-content: flex-end;
    margin-top: $hui-spacing-sm;
    padding-top: $hui-spacing-sm;
    border-top: 2rpx solid $hui-bg-color-page;
  }

  &__op {
    margin-left: $hui-spacing-sm;
    padding: 8rpx 24rpx;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
    border: 2rpx solid $hui-border-color;
    border-radius: $hui-radius-sm;

    &--danger {
      color: $hui-color-danger;
      border-color: rgba(239, 68, 68, 0.4);
    }
  }
}

.comments {
  margin-top: $hui-spacing-sm;
  padding: $hui-spacing-base;
  background: $hui-bg-color;

  &__head {
    display: flex;
    align-items: baseline;
    margin-bottom: $hui-spacing-sm;
  }

  &__title {
    font-size: $hui-font-size-lg;
    font-weight: 600;
    color: $hui-text-color;
  }

  &__count {
    margin-left: 12rpx;
    font-size: 24rpx;
    color: $hui-text-color-placeholder;
  }

  &__empty {
    padding: 48rpx 0;
    font-size: $hui-font-size-base;
    text-align: center;
    color: $hui-text-color-placeholder;
  }
}

.comment {
  padding: $hui-spacing-sm 0;
  border-top: 2rpx solid $hui-bg-color-page;

  &__row {
    display: flex;
    align-items: flex-start;
  }

  &__avatar {
    margin-right: 16rpx;
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__who {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
  }

  &__user {
    font-size: $hui-font-size-sm;
    font-weight: 500;
    color: $hui-text-color-secondary;
  }

  &__at {
    margin-left: 12rpx;
    font-size: 22rpx;
    color: $hui-color-primary;
  }

  &__time {
    margin-left: auto;
    font-size: 22rpx;
    color: $hui-text-color-placeholder;
  }

  &__del {
    margin-left: $hui-spacing-sm;
    font-size: 22rpx;
    color: $hui-color-danger;
  }

  &__content {
    display: block;
    margin-top: 8rpx;
    font-size: 28rpx;
    line-height: 1.6;
    color: $hui-text-color;
  }

  &__replies {
    margin-top: 12rpx;
    padding: 8rpx $hui-spacing-sm;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-sm;
  }

  &__reply {
    display: flex;
    align-items: flex-start;
    padding: 8rpx 0;
  }
}

.footer-space {
  height: 140rpx;
}

.action-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  padding: 16rpx $hui-spacing-base;
  padding-bottom: calc(16rpx + #{$hui-spacing-sm} + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  border-top: 2rpx solid $hui-border-color;

  &__input {
    flex: 1;
    height: 72rpx;
    line-height: 72rpx;
    padding: 0 $hui-spacing-sm;
    font-size: $hui-font-size-base;
    color: $hui-text-color-placeholder;
    background: $hui-bg-color-page;
    border-radius: 36rpx;
  }

  &__btn {
    margin-left: $hui-spacing-base;
    padding: 10rpx 20rpx;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
    border-radius: $hui-radius-sm;

    &--on {
      color: $hui-color-primary;
      background: $hui-color-primary-light;
    }
  }
}

.composer {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 104rpx;
  z-index: 19;
  padding: $hui-spacing-sm $hui-spacing-base;
  background: $hui-bg-color;
  border-top: 2rpx solid $hui-border-color;

  &__head {
    display: flex;
    align-items: center;
    margin-bottom: 12rpx;
  }

  &__label {
    font-size: 24rpx;
    color: $hui-text-color-secondary;
  }

  &__cancel {
    margin-left: auto;
    font-size: 24rpx;
    color: $hui-color-primary;
  }

  &__input {
    width: 100%;
    height: 160rpx;
    padding: $hui-spacing-sm;
    font-size: $hui-font-size-base;
    line-height: 1.6;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-sm;
    box-sizing: border-box;
  }

  &__placeholder {
    color: $hui-text-color-placeholder;
  }

  &__foot {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    margin-top: 12rpx;
  }

  &__ghost {
    margin-right: $hui-spacing-base;
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;
  }

  &__send {
    padding: 12rpx 40rpx;
    font-size: $hui-font-size-base;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: 36rpx;

    &--busy {
      opacity: 0.6;
    }
  }
}
</style>
