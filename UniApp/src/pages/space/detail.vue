<template>
  <view class="detail">
    <state-block :state="state" :error-text="errorText" empty-text="动态不存在或已删除" @retry="loadAll">
      <view v-if="post" class="detail__body">
        <space-post-card :post="post" :clamp="false" @author="openAuthor" />

        <view v-if="post.images.length" class="gallery">
          <image
            v-for="(src, index) in post.images"
            :key="index"
            class="gallery__img"
            :src="toFileUrl(src)"
            mode="widthFix"
            @tap="preview(index)"
          />
        </view>

        <view v-if="isMine(post.userId)" class="detail__ops">
          <text class="detail__op" @tap="editPost">编辑</text>
          <text class="detail__op detail__op--danger" @tap="removePost">删除</text>
        </view>

        <view class="comments">
          <view class="comments__head">
            <text class="comments__title">评论</text>
            <text class="comments__count">{{ post.commentCount }}</text>
          </view>

          <view v-if="!threads.length" class="comments__empty">还没有评论</view>

          <view v-for="thread in threads" :key="thread.id" class="comment">
            <view class="comment__row" @tap="replyTo(thread)">
              <user-avatar class="comment__avatar" :user-id="thread.userId" :size="56" />
              <view class="comment__main">
                <view class="comment__who">
                  <text class="comment__user" @tap.stop="openAuthor(thread.userId)">
                    {{ users.nameOf(thread.userId) }}
                  </text>
                  <text class="comment__time">{{ timeAgo(thread.createdAt) }}</text>
                  <text v-if="isMine(thread.userId)" class="comment__del" @tap.stop="removeComment(thread)">
                    删除
                  </text>
                </view>
                <text class="comment__content">{{ thread.content }}</text>
              </view>
            </view>

            <view v-if="thread.children.length" class="comment__children">
              <view v-for="child in thread.children" :key="child.id" class="comment__row" @tap="replyTo(child, thread)">
                <user-avatar class="comment__avatar" :user-id="child.userId" :size="44" />
                <view class="comment__main">
                  <view class="comment__who">
                    <text class="comment__user" @tap.stop="openAuthor(child.userId)">
                      {{ users.nameOf(child.userId) }}
                    </text>
                    <text v-if="child.replyUserId" class="comment__at">回复 {{ users.nameOf(child.replyUserId) }}</text>
                    <text class="comment__time">{{ timeAgo(child.createdAt) }}</text>
                    <text v-if="isMine(child.userId)" class="comment__del" @tap.stop="removeComment(child)">
                      删除
                    </text>
                  </view>
                  <text class="comment__content">{{ child.content }}</text>
                </view>
              </view>
            </view>
          </view>
        </view>

        <view v-if="loadingComments" class="detail__hint">加载更新的评论...</view>
        <view v-else-if="commentsFinished && comments.length" class="detail__hint">没有更多评论了</view>

        <view class="footer-space" />

        <view class="action-bar">
          <view class="action-bar__input" @tap="focusInput">写评论…</view>
          <view class="action-bar__btn" :class="{ 'action-bar__btn--on': post.liked }" @tap="toggleLike">
            <text>赞 {{ post.likeCount }}</text>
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
            :maxlength="1000"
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
  toggleLike as requestLike,
  type SpaceComment,
  type SpacePostDetail,
} from '@/api/space';
import { navigateBack, navigateTo } from '@/utils/navigate';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { timeAgo, toFileUrl } from '@/utils/format';
import { showConfirm, showToast, toastError } from '@/utils/ui';
import { useUsersStore } from '@/stores/users';
import { usePagedList, type ListState } from '@/composables/use-paged-list';

interface CommentThread extends SpaceComment {
  children: SpaceComment[];
}

const users = useUsersStore();

const postId = ref('');
const post = ref<SpacePostDetail | null>(null);
const state = ref<ListState>('loading');
const errorText = ref('加载失败');

/** 评论按页累积：接口按创建时间升序，一级评论一定早于它的回复，已加载部分能自成完整的树。 */
const {
  items: comments,
  loadingMore: loadingComments,
  finished: commentsFinished,
  load: loadComments,
  loadMore: loadMoreComments,
} = usePagedList((pageIndex, pageSize) => listComments(postId.value, { pageIndex, pageSize }));

const inputFocused = ref(false);
const submitting = ref(false);
const draft = ref('');
const replyTarget = ref<SpaceComment | null>(null);

/** 「是否本人」只用于界面入口，权限仍由服务端判定。 */
function isMine(userId?: string): boolean {
  return Boolean(userId) && userId === currentUserId();
}
/** 服务端返回平铺评论，一级评论按 parentId 组装，回复的回复仍挂在一级评论下。 */
const threads = computed<CommentThread[]>(() => {
  const byId = new Map(comments.value.map((item) => [item.id, item]));
  const isRoot = (item: SpaceComment) => !item.parentId || !byId.has(item.parentId);
  const roots = comments.value.filter(isRoot);
  const children = new Map<string, SpaceComment[]>(roots.map((root) => [root.id, []]));

  for (const item of comments.value) {
    if (isRoot(item)) {
      continue;
    }

    let ancestor = byId.get(item.parentId!)!;
    while (ancestor.parentId && byId.has(ancestor.parentId)) {
      ancestor = byId.get(ancestor.parentId)!;
    }

    children.get(ancestor.id)?.push(item);
  }

  return roots.map((root) => ({ ...root, children: children.get(root.id) ?? [] }));
});

const replyLabel = computed(() => (replyTarget.value ? users.nameOf(replyTarget.value.userId) : ''));

function ensureUsers(): void {
  const ids: Array<string | undefined> = [];
  if (post.value) {
    ids.push(post.value.userId);
  }

  comments.value.forEach((item) => ids.push(item.userId, item.replyUserId));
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

function preview(index: number): void {
  if (!post.value) {
    return;
  }

  uni.previewImage({
    urls: post.value.images.map(toFileUrl),
    current: index,
  });
}

function openAuthor(userId: string): void {
  navigateTo(`/pages/space/user?userId=${userId}`);
}

function editPost(): void {
  navigateTo(`/pages/space/post?id=${postId.value}`);
}

async function removePost(): Promise<void> {
  if (!(await showConfirm('删除后该动态的评论与点赞会一并清除。', '删除动态'))) {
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

async function toggleLike(): Promise<void> {
  if (!requireLogin() || !post.value) {
    return;
  }

  try {
    const result = await requestLike(postId.value);
    post.value.liked = result.active;
    post.value.likeCount = result.count;
  } catch (error) {
    toastError(error, '操作失败');
  }
}

function focusInput(): void {
  if (requireLogin()) {
    inputFocused.value = true;
  }
}

function closeInput(): void {
  inputFocused.value = false;
  clearReply();
  draft.value = '';
}

function replyTo(target: SpaceComment, root?: SpaceComment): void {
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
    const replyUserId = parent && parent.userId !== currentUserId() ? parent.userId : undefined;
    const id = await addComment(postId.value, {
      parentId: parent ? parent.id : undefined,
      replyUserId,
      content,
    });
    if (post.value) {
      post.value.commentCount += 1;
    }
    draft.value = '';
    clearReply();
    // 重取第一页会丢掉已翻到的后面的页，新评论直接按服务端语义接到末尾。
    comments.value.push({
      id,
      postId: postId.value,
      userId: currentUserId(),
      parentId: parent?.id,
      replyUserId,
      content,
      createdAt: new Date().toISOString(),
    });
    ensureUsers();
  } catch (error) {
    toastError(error, '发送失败');
  } finally {
    submitting.value = false;
  }
}

/** 服务端删除一级评论时连带整棵子树，客户端按同样范围本地移除并重算评论数。 */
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

async function removeComment(target: SpaceComment): Promise<void> {
  if (!(await showConfirm('删除评论会连带它下面的回复。', '删除评论'))) {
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

onReachBottom(() => {
  void loadMoreComments();
});

onLoad((options) => {
  const id = options?.id;
  if (!id) {
    state.value = 'empty';
    return;
  }

  postId.value = String(id);
  void loadAll();
});
</script>

<style lang="scss" scoped>
.detail {
  min-height: 100vh;
  padding: $hui-spacing-sm $hui-spacing-base 0;
  background: $hui-bg-color-page;
  box-sizing: border-box;

  &__body {
    display: flex;
    flex-direction: column;
    gap: $hui-spacing-sm;
  }

  &__hint {
    padding: $hui-spacing-sm 0;
    font-size: $hui-font-size-sm;
    text-align: center;
    color: $hui-text-color-placeholder;
  }

  &__ops {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    padding: 0 $hui-spacing-sm;
    gap: $hui-spacing-base;
  }

  &__op {
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;

    &--danger {
      color: $hui-color-danger;
    }
  }
}

.gallery {
  display: flex;
  flex-direction: column;
  padding: $hui-spacing-sm $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-base;
  gap: $hui-spacing-sm;

  &__img {
    width: 100%;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-sm;
  }
}

.comments {
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-base;

  &__head {
    display: flex;
    align-items: center;
    margin-bottom: $hui-spacing-sm;
  }

  &__title {
    font-size: $hui-font-size-base;
    font-weight: 600;
    color: $hui-text-color;
  }

  &__count {
    margin-left: 8rpx;
    font-size: 22rpx;
    color: $hui-text-color-placeholder;
  }

  &__empty {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-placeholder;
  }
}

.comment {
  &__row {
    display: flex;
    align-items: flex-start;
    padding: 12rpx 0;
  }

  &__avatar {
    margin-right: 12rpx;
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
    margin-right: 12rpx;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary;
  }

  &__at {
    margin-right: 12rpx;
    font-size: 22rpx;
    color: $hui-text-color-secondary;
  }

  &__time {
    font-size: 22rpx;
    color: $hui-text-color-placeholder;
  }

  &__del {
    margin-left: auto;
    padding-left: $hui-spacing-sm;
    font-size: 22rpx;
    color: $hui-text-color-placeholder;
  }

  &__content {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-sm;
    line-height: 1.6;
    color: $hui-text-color;
    word-break: break-all;
  }

  &__children {
    padding-left: 68rpx;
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
    padding: 0 $hui-spacing-sm;
    line-height: 72rpx;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-placeholder;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-sm;
  }

  &__btn {
    flex-shrink: 0;
    height: 72rpx;
    margin-left: $hui-spacing-sm;
    padding: 0 $hui-spacing-sm;
    line-height: 72rpx;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-sm;

    &--on {
      color: $hui-text-color-inverse;
      background: $hui-color-primary;
    }
  }
}

.composer {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 30;
  padding: $hui-spacing-base;
  padding-bottom: calc(#{$hui-spacing-base} + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  border-top: 2rpx solid $hui-border-color;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12rpx;
  }

  &__label {
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__cancel {
    font-size: $hui-font-size-sm;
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
    align-items: center;
    justify-content: flex-end;
    margin-top: $hui-spacing-sm;
    gap: $hui-spacing-base;
  }

  &__ghost {
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;
  }

  &__send {
    padding: 12rpx 40rpx;
    font-size: $hui-font-size-base;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-sm;

    &--busy {
      opacity: 0.6;
    }
  }
}
</style>
