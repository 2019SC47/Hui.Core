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
          <view v-if="topic.isTop || topic.isEssence || isClosed" class="article__flags">
            <text v-if="topic.isTop" class="hui-chip is-top">置顶</text>
            <text v-if="topic.isEssence" class="hui-chip is-warn">精华</text>
            <text v-if="isClosed" class="hui-chip is-outline">已关闭回复</text>
          </view>
          <text class="article__title">{{ topic.title }}</text>

          <view class="article__byline">
            <user-avatar :user-id="topic.authorId" :size="56" />
            <text class="article__author-name">{{ users.nameOf(topic.authorId) }}</text>
            <text class="article__dot">·</text>
            <text class="article__time">{{ timeAgo(topic.createdAt) }}</text>
            <text v-if="boardName" class="article__board hui-chip is-accent">{{ boardName }}</text>
          </view>

          <view class="article__meta">
            <view class="article__stat">
              <view class="hui-icon is-xs hui-icon--view" />
              <text>{{ topic.viewCount }}</text>
            </view>
            <view class="article__stat">
              <view class="hui-icon is-xs hui-icon--comment" />
              <text>{{ topic.replyCount }}</text>
            </view>
            <view class="article__stat">
              <view class="hui-icon is-xs hui-icon--like" />
              <text>{{ topic.likeCount }}</text>
            </view>
            <view class="article__stat">
              <view class="hui-icon is-xs hui-icon--collect" />
              <text>{{ topic.favoriteCount }}</text>
            </view>
          </view>

          <view class="article__content">
            <text v-for="(paragraph, index) in paragraphs" :key="index" class="article__p">{{ paragraph }}</text>
          </view>

          <topic-chips :topics="topic.topics" />

          <poll-card v-if="pollId" class="article__poll" :poll-id="pollId" />

          <view v-if="isAuthor" class="article__author-ops">
            <view class="article__op" hover-class="hui-press" @tap="editTopic">
              <view class="hui-icon is-xs article__op-icon hui-icon--edit" />
              <text>编辑</text>
            </view>
            <view class="article__op article__op--danger" hover-class="hui-press" @tap="removeTopic">删除</view>
          </view>
        </view>

        <view class="replies">
          <view class="replies__head">
            <text class="replies__title">回复</text>
            <text class="replies__count">{{ topic.replyCount }}</text>
          </view>

          <view v-if="!threads.length" class="replies__empty">还没有回复，来说两句</view>

          <view v-for="thread in threads" :key="thread.id" class="reply">
            <view class="reply__row" hover-class="hui-press" @tap="replyTo(thread)">
              <user-avatar class="reply__avatar" :user-id="thread.userId" :size="56" />
              <view class="reply__main">
                <view class="reply__who">
                  <text class="reply__user">{{ users.nameOf(thread.userId) }}</text>
                  <text class="reply__time">{{ timeAgo(thread.createdAt) }}</text>
                  <view
                    v-if="isMine(thread.userId)"
                    class="reply__del"
                    hover-class="hui-press"
                    @tap.stop="removeReply(thread)"
                  >
                    删除
                  </view>
                </view>
                <mention-text class="reply__content" :content="thread.content" :mentions="thread.mentions" />
              </view>
            </view>

            <view v-if="thread.children.length" class="reply__children">
              <view
                v-for="child in thread.children"
                :key="child.id"
                class="reply__row"
                hover-class="hui-press"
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
                    <view
                      v-if="isMine(child.userId)"
                      class="reply__del"
                      hover-class="hui-press"
                      @tap.stop="removeReply(child)"
                    >
                      删除
                    </view>
                  </view>
                  <mention-text class="reply__content" :content="child.content" :mentions="child.mentions" />
                </view>
              </view>
            </view>
          </view>
        </view>

        <view v-if="loadingReplies" class="detail__hint">加载更新的回复…</view>
        <view v-else-if="repliesFinished && replies.length" class="detail__hint">没有更多回复了</view>

        <view class="footer-space" />

        <view class="action-bar">
          <view v-if="isClosed" class="action-bar__closed">主题已关闭，仅可查看回复</view>
          <view v-else class="action-bar__input" hover-class="hui-press" @tap="focusInput">
            <view class="hui-icon is-sm action-bar__input-icon hui-icon--edit" />
            <text>写回复…</text>
          </view>
          <state-icon
            name="like"
            :active="topic.liked"
            :count="topic.likeCount"
            @tap="toggle('like')"
          />
          <state-icon
            name="collect"
            :active="topic.favorited"
            :count="topic.favoriteCount"
            @tap="toggle('favorite')"
          />
          <view v-if="topic.favorited" class="hui-folder-tag" hover-class="hui-press" @tap="folderOpen = true">
            <view class="hui-icon is-sm hui-icon--folder" />
            <text class="hui-folder-tag__text">归入夹</text>
          </view>
          <view class="hui-action-more" hover-class="hui-press" @tap="openReport">
            <view class="hui-glyph icon-gengduo" />
            <text class="hui-action-more__text">更多</text>
          </view>
        </view>

        <view v-if="inputFocused && !isClosed" class="composer">
          <view class="composer__head">
            <text class="composer__label">{{ replyLabel ? `回复 ${replyLabel}` : '新回复' }}</text>
            <view v-if="replyTarget" class="composer__cancel" hover-class="hui-press" @tap="clearReply">取消回复</view>
          </view>
          <textarea
            :value="draft"
            class="composer__input"
            :focus="true"
            :maxlength="1000"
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
              @tap="submitReply"
            >
              {{ submitting ? '发送中' : '发送' }}
            </view>
          </view>
        </view>
      </view>
    </state-block>

    <report-sheet
      :open="reportOpen"
      :target-type="REPORT_TARGET_TYPE.forum"
      :target-id="topicId"
      :title="topic?.title"
      @close="reportOpen = false"
    />

    <folder-picker-sheet
      :open="folderOpen"
      :content-type="RECOMMEND_CONTENT_TYPE.forum"
      :content-id="topicId"
      @close="folderOpen = false"
    />
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onHide, onLoad, onReachBottom, onShow, onUnload } from '@dcloudio/uni-app';
import {
  FORUM_TOPIC_STATUS,
  addReply,
  deleteReply,
  deleteTopic,
  getTopic,
  listReplies,
  toggleFavorite,
  toggleLike,
  type ForumReply,
  type ForumTopicDetail,
} from '@/api/forum';
import { ApiError } from '@/api/types';
import { getForumTopicPollId } from '@/api/poll';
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
import { timeAgo } from '@/utils/format';
import { usePagedList, type ListState } from '@/composables/use-paged-list';

interface ReplyThread extends ForumReply {
  children: ForumReply[];
}

const topicId = ref('');
const topic = ref<ForumTopicDetail | null>(null);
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
const reportOpen = ref(false);
/** 主题绑定的投票 id，未绑定为 null，仅用于决定是否渲染 poll-card。 */
const pollId = ref('');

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
/** 收藏态下出现的「归入收藏夹」浮层开关。 */
const folderOpen = ref(false);
const topicActions = createWriteLock();
/** dwell 只累计「页面可见」区间，与推荐行为埋点的真实停留语义一致。 */
const dwell = createDwellTracker();

const users = useUsersStore();

const isAuthor = computed(() => Boolean(topic.value?.authorId) && topic.value?.authorId === currentUserId());

/** 服务端允许作者查看自己已关闭的主题，客户端只按状态收敛回复入口。 */
const isClosed = computed(() => topic.value?.status === FORUM_TOPIC_STATUS.closed);

/**
 * 版块名直接用主题详情内联的 `boardName`（`ForumService.cs:269` 详情也回填）。
 * 之前只为这一个标签整棵拉 `/forum/boards/tree` 再按 boardId 映射，多一次请求，且树接口失败时标签就空了。
 */
const boardName = computed(() => topic.value?.boardName ?? '');

const paragraphs = computed(() => topic.value?.content.split(/\n{2,}/).filter(Boolean) ?? []);

const replyLabel = computed(() => (replyTarget.value ? users.nameOf(replyTarget.value.userId) : ''));

/** 举报入口只放在「更多」菜单里，不给每张卡片或正文区再铺按钮。 */
function openReport(): void {
  if (!canReport(topicId.value) || !requireLogin()) {
    return;
  }

  uni.showActionSheet({
    itemList: ['举报该内容'],
    success: () => {
      reportOpen.value = true;
    },
  });
}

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

/** 详情内联了作者昵称头像，回复人仍按一次批量请求获取；已查过的 ID 由缓存拦下。 */
function ensureUsers(): void {
  if (topic.value) {
    users.seedAuthors([topic.value]);
  }

  const ids: Array<string | undefined> = [];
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
    startDwell(dwell, Date.now());
    trackRecommendEvent({
      contentType: RECOMMEND_CONTENT_TYPE.forum,
      contentId: topicId.value,
      eventType: RECOMMEND_EVENT_TYPE.view,
    });
    // 投票是主题的附属信息，取不到只影响投票卡片，正文与回复照常展示。
    try {
      pollId.value = (await getForumTopicPollId(topicId.value)) ?? '';
    } catch {
      pollId.value = '';
    }
  } catch (error) {
    // 内容不存在统一跳兜底页，页面内错误态留给网络、权限等其它异常。
    if (error instanceof ApiError && error.status === 404 && !topic.value) {
      uni.redirectTo({ url: '/pages/error/404' });
      return;
    }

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
  // 草稿都丢了，已选清单留着会把下一次手打的 @名字 认成上一个人。
  resetMentions();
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

  const mentions = rebuildMentions(content, knownMentions.value);
  if (mentions.length > MENTION_MAX_POSITIONS) {
    showToast(MENTION_LIMIT_MESSAGE);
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
      mentions,
    });
    if (topic.value) {
      topic.value.replyCount += 1;
      topic.value.lastReplyAt = new Date().toISOString();
    }
    draft.value = '';
    resetMentions();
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
      mentions: toMentionDtos(mentions),
    });
    ensureUsers();
    trackRecommendEvent({
      contentType: RECOMMEND_CONTENT_TYPE.forum,
      contentId: topicId.value,
      eventType: RECOMMEND_EVENT_TYPE.comment,
    });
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
  await topicActions.run(kind, async () => {
    try {
      const result = kind === 'like' ? await toggleLike(target.id) : await toggleFavorite(target.id);
      target.liked = kind === 'like' ? result.active : target.liked;
      target.favorited = kind === 'favorite' ? result.active : target.favorited;

      if (result.active) {
        // 只在真实点亮时记事件：取消动作没有对应 eventType，不伪造。
        trackRecommendEvent({
          contentType: RECOMMEND_CONTENT_TYPE.forum,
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
  topicId.value = query?.id ?? '';

  if (!topicId.value) {
    state.value = 'empty';
    return;
  }

  void loadAll();
});

onReachBottom(() => {
  void loadMoreReplies();
});

/** 离页带走埋点队列；dwell 只在真正离开页面时结算一次，切后台不算读完。 */
onShow(() => {
  if (topic.value) {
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
      contentType: RECOMMEND_CONTENT_TYPE.forum,
      contentId: topicId.value,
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

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}

.article {
  padding: $hui-spacing-md $hui-gap-page-x;
  background: $hui-bg-color;

  &__flags {
    display: flex;
    flex-wrap: wrap;
    margin-bottom: $hui-spacing-xs;

    .hui-chip {
      margin-right: $hui-spacing-xs;
    }
  }

  &__title {
    display: block;
    font-size: $hui-font-size-title;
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

  &__author-name {
    margin-left: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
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

  &__board {
    margin-left: $hui-spacing-sm;
  }

  &__meta {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-sm;
  }

  &__stat {
    display: flex;
    align-items: center;
    margin-right: $hui-spacing-md;

    text {
      margin-left: 6rpx;
      font-size: $hui-font-size-xs;
      color: $hui-text-color-secondary;
    }
  }

  &__content {
    margin-top: $hui-spacing-md;
    padding-top: $hui-spacing-base;
    border-top: $hui-hairline;
  }

  &__p {
    display: block;
    margin-bottom: $hui-spacing-base;
    font-size: $hui-font-size-md;
    line-height: $hui-line-height-loose;
    color: $hui-text-color;
  }

  &__poll {
    margin-top: $hui-spacing-base;
    padding-top: $hui-spacing-base;
    border-top: $hui-hairline;
  }

  &__author-ops {
    display: flex;
    justify-content: flex-end;
    margin-top: $hui-spacing-base;
    padding-top: $hui-spacing-sm;
    border-top: $hui-hairline;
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
      border-color: $hui-color-danger-light;
    }
  }

  &__op-icon {
    margin-right: $hui-spacing-xs;
  }
}

.replies {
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

.reply {
  padding: $hui-spacing-sm 0;

  & + & {
    border-top: $hui-hairline;
  }

  &__row {
    display: flex;
    align-items: flex-start;
    border-radius: $hui-radius-sm;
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
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-base;
    line-height: $hui-line-height-base;
    color: $hui-text-color;
  }

  // 二级回复只用左侧缩进加浅色面板表达层级，不再叠加边框和阴影
  &__children {
    margin: $hui-spacing-sm 0 0 $hui-spacing-md;
    padding: $hui-spacing-xs $hui-spacing-sm;
    background: $hui-bg-color-subtle;
    border-radius: $hui-radius-base;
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

  &__closed {
    display: flex;
    align-items: center;
    flex: 1;
    min-height: $hui-tap-height;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
    background: $hui-bg-color-subtle;
    border-radius: $hui-radius-pill;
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
    height: 240rpx;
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
