<template>
  <view class="detail">
    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="主题不存在或已删除"
      @retry="loadAll"
    >
      <view v-if="topic" class="detail__body">
        <view class="article">
          <text v-if="topic.isTop" class="article__flag article__flag--top">置顶</text>
          <text v-if="isClosed" class="article__flag">已关闭回复</text>
          <text class="article__title">{{ topic.title }}</text>

          <view class="article__author">
            <user-avatar :user-id="topic.authorId" :size="68" />
            <view class="article__author-info">
              <text class="article__author-name">{{ users.nameOf(topic.authorId) }}</text>
              <text class="article__author-time">{{ timeAgo(topic.createdAt) }}</text>
            </view>
            <text v-if="boardName" class="article__board">{{ boardName }}</text>
          </view>

          <view class="article__meta">
            <text>{{ topic.viewCount }} 浏览</text>
            <text>{{ topic.replyCount }} 回复</text>
            <text>{{ topic.likeCount }} 点赞</text>
            <text>{{ topic.favoriteCount }} 收藏</text>
          </view>

          <view class="article__content">
            <text v-for="(paragraph, index) in paragraphs" :key="index" class="article__p">{{ paragraph }}</text>
          </view>

          <view v-if="isAuthor" class="article__author-ops">
            <text class="article__op" @tap="editTopic">编辑</text>
            <text class="article__op article__op--danger" @tap="removeTopic">删除</text>
          </view>
        </view>

        <view class="replies">
          <view class="replies__head">
            <text class="replies__title">回复</text>
            <text class="replies__count">{{ topic.replyCount }}</text>
          </view>

          <view v-if="!threads.length" class="replies__empty">还没有回复，来说两句</view>

          <view v-for="thread in threads" :key="thread.id" class="reply">
            <view class="reply__row" @tap="replyTo(thread)">
              <user-avatar class="reply__avatar" :user-id="thread.userId" :size="56" />
              <view class="reply__main">
                <view class="reply__who">
                  <text class="reply__user">{{ users.nameOf(thread.userId) }}</text>
                  <text class="reply__time">{{ timeAgo(thread.createdAt) }}</text>
                  <text v-if="isMine(thread.userId)" class="reply__del" @tap.stop="removeReply(thread)">删除</text>
                </view>
                <text class="reply__content">{{ thread.content }}</text>
              </view>
            </view>

            <view v-if="thread.children.length" class="reply__children">
              <view
                v-for="child in thread.children"
                :key="child.id"
                class="reply__row"
                @tap="replyTo(child, thread)"
              >
                <user-avatar class="reply__avatar" :user-id="child.userId" :size="44" />
                <view class="reply__main">
                  <view class="reply__who">
                    <text class="reply__user">{{ users.nameOf(child.userId) }}</text>
                    <text v-if="child.replyUserId" class="reply__at">
                      回复 {{ users.nameOf(child.replyUserId) }}
                    </text>
                    <text class="reply__time">{{ timeAgo(child.createdAt) }}</text>
                    <text v-if="isMine(child.userId)" class="reply__del" @tap.stop="removeReply(child)">删除</text>
                  </view>
                  <text class="reply__content">{{ child.content }}</text>
                </view>
              </view>
            </view>
          </view>
        </view>

        <view v-if="loadingReplies" class="detail__hint">加载更新的回复...</view>
        <view v-else-if="repliesFinished && replies.length" class="detail__hint">没有更多回复了</view>

        <view class="footer-space" />

        <view class="action-bar">
          <view v-if="isClosed" class="action-bar__closed">主题已关闭，仅可查看回复</view>
          <view v-else class="action-bar__input" @tap="focusInput">写回复…</view>
          <view class="action-bar__btn" :class="{ 'action-bar__btn--on': topic.liked }" @tap="toggle('like')">
            <text>赞 {{ topic.likeCount }}</text>
          </view>
          <view
            class="action-bar__btn"
            :class="{ 'action-bar__btn--on': topic.favorited }"
            @tap="toggle('favorite')"
          >
            <text>藏 {{ topic.favoriteCount }}</text>
          </view>
        </view>

        <view v-if="inputFocused && !isClosed" class="composer">
          <view class="composer__head">
            <text class="composer__label">{{ replyLabel ? `回复 ${replyLabel}` : '新回复' }}</text>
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
            <text class="composer__send" :class="{ 'composer__send--busy': submitting }" @tap="submitReply">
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
  FORUM_TOPIC_STATUS,
  addReply,
  deleteReply,
  deleteTopic,
  flattenBoards,
  getBoardTree,
  getTopic,
  listReplies,
  toggleFavorite,
  toggleLike,
  type FlatForumBoard,
  type ForumReply,
  type ForumTopicDetail,
} from '@/api/forum';
import { navigateBack, navigateTo } from '@/utils/navigate';
import { showConfirm, toastError, showToast } from '@/utils/ui';
import { requireLogin, currentUserId } from '@/utils/auth-guard';
import { useUsersStore } from '@/stores/users';
import { timeAgo } from '@/utils/format';
import { usePagedList, type ListState } from '@/composables/use-paged-list';

interface ReplyThread extends ForumReply {
  children: ForumReply[];
}

const topicId = ref('');
const topic = ref<ForumTopicDetail | null>(null);
const boards = ref<FlatForumBoard[]>([]);
const state = ref<ListState>('loading');
const errorText = ref('加载失败');

/** 回复按页累积：接口按创建时间升序，父回复一定在更早的页里，所以已加载部分总能自成完整的树。 */
const {
  items: replies,
  loadingMore: loadingReplies,
  finished: repliesFinished,
  load: loadReplies,
  loadMore: loadMoreReplies,
} = usePagedList((pageIndex, pageSize) => listReplies(topicId.value, { pageIndex, pageSize }));

const inputFocused = ref(false);
const submitting = ref(false);
const draft = ref('');
const replyTarget = ref<ForumReply | null>(null);

const users = useUsersStore();

const isAuthor = computed(() => Boolean(topic.value?.authorId) && topic.value?.authorId === currentUserId());

/** 服务端允许作者查看自己已关闭的主题，客户端只按状态收敛回复入口。 */
const isClosed = computed(() => topic.value?.status === FORUM_TOPIC_STATUS.closed);

const boardName = computed(() => boards.value.find((board) => board.id === topic.value?.boardId)?.name ?? '');

const paragraphs = computed(() => topic.value?.content.split(/\n{2,}/).filter(Boolean) ?? []);

const replyLabel = computed(() => (replyTarget.value ? users.nameOf(replyTarget.value.userId) : ''));

const threads = computed<ReplyThread[]>(() => {
  const byId = new Map(replies.value.map((item) => [item.id, item]));
  const isRoot = (item: ForumReply) => !item.parentId || !byId.has(item.parentId);
  const roots = replies.value.filter(isRoot);
  const children = new Map<string, ForumReply[]>(roots.map((root) => [root.id, []]));

  for (const item of replies.value) {
    if (isRoot(item)) {
      continue;
    }

    // 回复的回复仍然挂在一级回复下展示，展示层级压平但 parentId 保持服务端语义。
    let ancestor = byId.get(item.parentId!)!;
    while (ancestor.parentId && byId.has(ancestor.parentId)) {
      ancestor = byId.get(ancestor.parentId)!;
    }

    children.get(ancestor.id)?.push(item);
  }

  return roots.map((root) => ({ ...root, children: children.get(root.id) ?? [] }));
});

/** 作者与回复人的昵称头像按一次批量请求获取；已查过的 ID 由缓存拦下。 */
function ensureUsers(): void {
  const ids: Array<string | undefined> = [];
  if (topic.value) {
    ids.push(topic.value.authorId);
  }

  replies.value.forEach((item) => {
    ids.push(item.userId, item.replyUserId);
  });

  users.ensure(ids);
}

async function loadAll(): Promise<void> {
  state.value = 'loading';
  try {
    topic.value = await getTopic(topicId.value);
    await loadReplies(true);
    state.value = 'ready';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = topic.value ? 'ready' : 'error';
  } finally {
    ensureUsers();
  }
}

function editTopic(): void {
  navigateTo(`/pages/forum/post?id=${topicId.value}`);
}

async function removeTopic(): Promise<void> {
  if (!(await showConfirm('删除后该主题的回复、点赞和收藏关系会一并清除。', '删除主题'))) {
    return;
  }

  try {
    await deleteTopic(topicId.value);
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

function replyTo(target: ForumReply, root?: ForumReply): void {
  if (!requireLogin()) {
    return;
  }
  replyTarget.value = root ?? target;
  inputFocused.value = true;
}

function clearReply(): void {
  replyTarget.value = null;
}

async function submitReply(): Promise<void> {
  if (submitting.value) {
    return;
  }
  const content = draft.value.trim();
  if (!content) {
    showToast('回复内容不能为空');
    return;
  }
  if (!requireLogin()) {
    return;
  }

  submitting.value = true;
  try {
    const parent = replyTarget.value;
    const replyUserId = parent && parent.userId !== currentUserId() ? parent.userId : undefined;
    const id = await addReply(topicId.value, {
      parentId: parent ? parent.id : undefined,
      replyUserId,
      content,
    });
    if (topic.value) {
      topic.value.replyCount += 1;
      topic.value.lastReplyAt = new Date().toISOString();
    }
    draft.value = '';
    clearReply();
    inputFocused.value = false;
    // 回复按页累积，重取第一页会丢掉已翻到的后面的页，所以直接把新回复接到末尾。
    replies.value.push({
      id,
      topicId: topicId.value,
      userId: currentUserId(),
      parentId: parent?.id,
      replyUserId,
      content,
      createdAt: new Date().toISOString(),
    });
    ensureUsers();
    showToast('回复成功');
  } catch (error) {
    toastError(error, '回复失败');
  } finally {
    submitting.value = false;
  }
}

function isMine(userId: string): boolean {
  return Boolean(userId) && userId === currentUserId();
}

/** 服务端删除一级回复时连带整棵回复树，客户端按同样范围本地移除并重算回复数。 */
function collectSubtreeIds(rootId: string): Set<string> {
  const ids = new Set([rootId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const item of replies.value) {
      if (item.parentId && ids.has(item.parentId) && !ids.has(item.id)) {
        ids.add(item.id);
        grew = true;
      }
    }
  }

  return ids;
}

async function removeReply(target: ForumReply): Promise<void> {
  if (!(await showConfirm('删除后其下的回复会一并删除。', '删除回复'))) {
    return;
  }

  try {
    await deleteReply(target.id);
    const removed = collectSubtreeIds(target.id);
    replies.value = replies.value.filter((item) => !removed.has(item.id));
    if (topic.value) {
      topic.value.replyCount = Math.max(0, topic.value.replyCount - removed.size);
    }
    showToast('已删除', 'success');
  } catch (error) {
    toastError(error, '删除失败');
  }
}

async function toggle(kind: 'like' | 'favorite'): Promise<void> {
  if (!topic.value || !requireLogin()) {
    return;
  }

  const target = topic.value;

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
  topicId.value = query?.id ?? '';

  if (!topicId.value) {
    state.value = 'empty';
    return;
  }

  void loadAll();

  getBoardTree()
    .then((tree) => {
      boards.value = flattenBoards(tree);
    })
    .catch(() => {
      /* 版块名只是标识，失败时不阻塞正文 */
    });
});

onReachBottom(() => {
  void loadMoreReplies();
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

  &__hint {
    padding: $hui-spacing-sm 0;
    font-size: $hui-font-size-sm;
    text-align: center;
    color: $hui-text-color-placeholder;
  }
}

.article {
  padding: $hui-spacing-base;
  background: $hui-bg-color;

  &__flag {
    display: inline-block;
    margin-bottom: 12rpx;
    margin-right: 12rpx;
    padding: 2rpx 14rpx;
    font-size: 22rpx;
    color: $hui-text-color-secondary;
    border: 2rpx solid $hui-border-color;
    border-radius: $hui-radius-sm;

    &--top {
      color: $hui-color-danger;
      border-color: rgba(239, 68, 68, 0.4);
    }
  }

  &__title {
    display: block;
    font-size: 44rpx;
    font-weight: 600;
    line-height: 1.35;
    color: $hui-text-color;
  }

  &__author {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-sm;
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

  &__board {
    margin-left: auto;
    padding: 4rpx 16rpx;
    font-size: 22rpx;
    color: $hui-color-primary;
    background: $hui-color-primary-light;
    border-radius: $hui-radius-sm;
  }

  &__meta {
    display: flex;
    margin-top: $hui-spacing-sm;

    text {
      margin-right: 28rpx;
      font-size: 24rpx;
      color: $hui-text-color-placeholder;
    }
  }

  &__content {
    margin-top: $hui-spacing-base;
    padding-top: $hui-spacing-sm;
    border-top: 2rpx solid $hui-bg-color-page;
  }

  &__p {
    display: block;
    margin-bottom: 24rpx;
    font-size: 30rpx;
    line-height: 1.75;
    color: $hui-text-color;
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

.replies {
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

.reply {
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

  &__children {
    margin-top: 12rpx;
    padding: 8rpx $hui-spacing-sm;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-sm;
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

  &__closed {
    flex: 1;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-placeholder;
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
