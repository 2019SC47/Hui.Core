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

        <topic-chips :topics="post.topics" />

        <poll-card v-if="pollId" class="detail__poll" :poll-id="pollId" />

        <view v-if="isMine(post.userId)" class="detail__ops">
          <view class="detail__op" hover-class="hui-press" @tap="editPost">
            <view class="hui-icon is-xs detail__op-icon hui-icon--edit" />
            <text>编辑</text>
          </view>
          <view class="detail__op detail__op--danger" hover-class="hui-press" @tap="removePost">删除</view>
        </view>

        <view class="comments">
          <view class="comments__head">
            <text class="comments__title">评论</text>
            <text class="comments__count">{{ post.commentCount }}</text>
          </view>

          <view v-if="!threads.length" class="comments__empty">还没有评论</view>

          <view v-for="thread in threads" :key="thread.id" class="comment">
            <view class="comment__row" hover-class="hui-press" @tap="replyTo(thread)">
              <user-avatar class="comment__avatar" :user-id="thread.userId" :size="56" />
              <view class="comment__main">
                <view class="comment__who">
                  <view class="comment__user" hover-class="hui-press" @tap.stop="openAuthor(thread.userId)">
                    {{ users.nameOf(thread.userId) }}
                  </view>
                  <text class="comment__time">{{ timeAgo(thread.createdAt) }}</text>
                  <view v-if="isMine(thread.userId)" class="comment__del" hover-class="hui-press" @tap.stop="removeComment(thread)">
                    删除
                  </view>
                </view>
                <mention-text class="comment__content" :content="thread.content" :mentions="thread.mentions" />
              </view>
            </view>

            <view v-if="thread.children.length" class="comment__children">
              <view v-for="child in thread.children" :key="child.id" class="comment__row" hover-class="hui-press" @tap="replyTo(child, thread)">
                <user-avatar class="comment__avatar" :user-id="child.userId" :size="44" />
                <view class="comment__main">
                  <view class="comment__who">
                    <view class="comment__user" hover-class="hui-press" @tap.stop="openAuthor(child.userId)">
                      {{ users.nameOf(child.userId) }}
                    </view>
                    <text v-if="child.replyUserId" class="comment__at">回复 {{ users.nameOf(child.replyUserId) }}</text>
                    <text class="comment__time">{{ timeAgo(child.createdAt) }}</text>
                    <view v-if="isMine(child.userId)" class="comment__del" hover-class="hui-press" @tap.stop="removeComment(child)">
                      删除
                    </view>
                  </view>
                  <mention-text class="comment__content" :content="child.content" :mentions="child.mentions" />
                </view>
              </view>
            </view>
          </view>
        </view>

        <view v-if="loadingComments" class="detail__hint">加载更新的评论…</view>
        <view v-else-if="commentsFinished && comments.length" class="detail__hint">没有更多评论了</view>

        <view class="footer-space" />

        <view class="action-bar">
          <view class="action-bar__input" hover-class="hui-press" @tap="focusInput">
            <view class="hui-icon is-sm action-bar__input-icon hui-icon--edit" />
            <text>写评论…</text>
          </view>
          <state-icon name="comment" :count="post.commentCount" @tap="focusInput" />
          <state-icon name="like" :active="post.liked" :count="post.likeCount" @tap="toggleLike" />
          <state-icon name="collect" :active="post.favorited" :count="favoriteCount" @tap="toggleFavorite" />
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
              @tap="submitComment"
            >
              {{ submitting ? '发送中…' : '发送' }}
            </view>
          </view>
        </view>
      </view>
    </state-block>

    <report-sheet
      :open="reportOpen"
      :target-type="REPORT_TARGET_TYPE.space"
      :target-id="postId"
      :title="post?.content"
      @close="reportOpen = false"
    />

    <folder-picker-sheet
      :open="folderOpen"
      :content-type="RECOMMEND_CONTENT_TYPE.space"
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
  toggleFavorite as requestFavorite,
  toggleLike as requestLike,
  type SpaceComment,
  type SpacePostDetail,
} from '@/api/space';
import { ApiError } from '@/api/types';
import { getSpacePostPollId } from '@/api/poll';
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
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { timeAgo, toFileUrl } from '@/utils/format';
import { showConfirm, showToast, toastError } from '@/utils/ui';
import { createWriteLock } from '@/utils/write-lock';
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
/** 动态绑定的投票 id，未绑定为 null，仅用于决定是否渲染 poll-card。 */
const pollId = ref('');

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
const reportOpen = ref(false);
/** 点赞与收藏互不阻塞，但同一动作在途时不接受第二次触发。 */
const postActions = createWriteLock();
/** 收藏态下出现的「归入收藏夹」浮层开关。 */
const folderOpen = ref(false);
/** 详情接口只给 `favorited` 不给收藏数，所以收藏数在用户点过一次之后才显示。 */
const favoriteCount = ref<number>();
/** dwell 只累计「页面可见」区间，与推荐行为埋点的真实停留语义一致。 */
const dwell = createDwellTracker();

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

/** 举报入口只放在「更多」菜单里，不给每张卡片再铺按钮。 */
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

/** 详情内联了作者昵称头像，评论人仍按一次批量请求获取；已查过的 ID 由缓存拦下。 */
function ensureUsers(): void {
  if (post.value) {
    users.seedAuthors([post.value]);
  }

  const ids: Array<string | undefined> = [];
  comments.value.forEach((item) => ids.push(item.userId, item.replyUserId));
  users.ensure(ids);
}

async function loadAll(): Promise<void> {
  state.value = 'loading';
  favoriteCount.value = undefined;
  pollId.value = '';
  try {
    post.value = await getPost(postId.value);
    await loadComments(true);
    state.value = 'ready';
    startDwell(dwell, Date.now());
    trackRecommendEvent({
      contentType: RECOMMEND_CONTENT_TYPE.space,
      contentId: postId.value,
      eventType: RECOMMEND_EVENT_TYPE.view,
    });
    // 投票是动态的附属信息，取不到只影响投票卡片，正文与评论照常展示。
    try {
      pollId.value = (await getSpacePostPollId(postId.value)) ?? '';
    } catch {
      pollId.value = '';
    }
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

  const target = post.value;
  await postActions.run('like', async () => {
    try {
      const result = await requestLike(target.id);
      target.liked = result.active;
      target.likeCount = result.count;
      if (result.active) {
        // 只在真实点亮时记事件：取消动作没有对应 eventType，不伪造。
        trackRecommendEvent({
          contentType: RECOMMEND_CONTENT_TYPE.space,
          contentId: target.id,
          eventType: RECOMMEND_EVENT_TYPE.like,
        });
      }
    } catch (error) {
      toastError(error, '操作失败');
    }
  });
}

async function toggleFavorite(): Promise<void> {
  if (!requireLogin() || !post.value) {
    return;
  }

  const target = post.value;
  await postActions.run('favorite', async () => {
    try {
      const result = await requestFavorite(target.id);
      target.favorited = result.active;
      favoriteCount.value = result.count;
      if (result.active) {
        trackRecommendEvent({
          contentType: RECOMMEND_CONTENT_TYPE.space,
          contentId: target.id,
          eventType: RECOMMEND_EVENT_TYPE.favorite,
        });
      }
      showToast(result.active ? '已收藏' : '已取消收藏', 'success');
    } catch (error) {
      toastError(error, '操作失败');
    }
  });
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
  // 草稿都丢了，已选清单留着会把下一次手打的 @名字 认成上一个人。
  resetMentions();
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

  const mentions = rebuildMentions(content, knownMentions.value);
  if (mentions.length > MENTION_MAX_POSITIONS) {
    showToast(MENTION_LIMIT_MESSAGE);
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
      mentions,
    });
    if (post.value) {
      post.value.commentCount += 1;
    }
    draft.value = '';
    resetMentions();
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
      mentions: toMentionDtos(mentions),
    });
    ensureUsers();
    trackRecommendEvent({
      contentType: RECOMMEND_CONTENT_TYPE.space,
      contentId: postId.value,
      eventType: RECOMMEND_EVENT_TYPE.comment,
    });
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
      contentType: RECOMMEND_CONTENT_TYPE.space,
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
    padding: $hui-spacing-sm $hui-gap-page-x 0;
    gap: $hui-spacing-sm;
  }

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }

  &__poll {
    padding: $hui-spacing-base;
    background: $hui-bg-color;
    border-radius: $hui-radius-base;
  }

  &__ops {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    padding: 0 $hui-spacing-base;
    background: $hui-bg-color;
    border-radius: $hui-radius-base;
    gap: $hui-spacing-sm;
  }

  &__op {
    display: flex;
    align-items: center;
    height: $hui-tap-height;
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

.gallery {
  display: flex;
  flex-direction: column;
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-base;
  gap: $hui-spacing-xs;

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
    align-items: baseline;
    margin-bottom: $hui-spacing-sm;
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
  padding: $hui-spacing-xs 0;

  & + & {
    border-top: $hui-hairline;
  }

  &__row {
    display: flex;
    align-items: flex-start;
    padding: $hui-spacing-xs 0;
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
    margin-right: $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-color-primary-text;
    border-radius: $hui-radius-sm;
  }

  &__at {
    margin-right: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__time {
    margin-left: auto;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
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
    word-break: break-all;
  }

  &__children {
    margin-top: $hui-spacing-sm;
    padding: $hui-spacing-xs $hui-spacing-sm $hui-spacing-xs $hui-spacing-lg;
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
}

.composer {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 30;
  padding: $hui-spacing-base $hui-gap-page-x;
  padding-bottom: calc(#{$hui-spacing-base} + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  border-radius: $hui-radius-xl $hui-radius-xl 0 0;
  box-shadow: $hui-shadow-pop;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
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
    height: $hui-tap-height;
    padding: 0 0 0 $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary-text;
    border-radius: $hui-radius-pill;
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
    align-items: center;
    justify-content: flex-end;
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
