<template>
  <view class="page">
    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="视频不存在或已删除"
      @retry="loadAll"
    >
      <view v-if="video" class="body">
        <view class="player">
          <!-- 原生 video 双端同一标签；弹幕层绝对定位叠加在画面上，不吃指针事件 -->
          <video
            id="video-player"
            class="player__video"
            :src="playUrl"
            :poster="posterUrl"
            controls
            object-fit="contain"
            show-center-play-btn
            @timeupdate="onTimeUpdate"
            @play="onPlay"
            @pause="onPause"
            @ended="onEnded"
          />
          <view v-if="danmakuVisible" class="player__danmaku">
            <text
              v-for="row in flying"
              :key="row.key"
              class="danmaku"
              :class="danmakuModeClass(row.mode)"
              :style="danmakuStyle(row)"
            >{{ row.content }}</text>
          </view>
        </view>

        <!-- 续播轻提示：行内文本条，点按或超时收起，不打断观看 -->
        <view v-if="resumeHint" class="resume-hint" hover-class="hui-press" @tap="resumeHint = ''">
          <text class="resume-hint__text">{{ resumeHint }}</text>
          <text class="resume-hint__close">知道了</text>
        </view>

        <view class="dm-bar">
          <input
            v-model="danmakuDraft"
            class="dm-bar__input"
            type="text"
            :maxlength="100"
            placeholder="发个弹幕呗"
            placeholder-class="dm-bar__placeholder"
            confirm-type="send"
            @confirm="submitDanmaku"
          />
          <!-- 观者侧的弹幕显隐，与 UP 主的 danmakuEnabled 是两个层面 -->
          <view
            class="hui-chip is-pill dm-bar__toggle"
            :class="{ 'is-accent': showDanmaku }"
            hover-class="hui-press"
            @tap="showDanmaku = !showDanmaku"
          >
            {{ showDanmaku ? '弹幕开' : '弹幕关' }}
          </view>
          <view
            class="dm-bar__send"
            :class="{ 'dm-bar__send--busy': danmakuSending }"
            hover-class="hui-press-dark"
            @tap="submitDanmaku"
          >
            {{ danmakuSending ? '发送中' : '发送' }}
          </view>
        </view>

        <view class="info">
          <view class="info__who">
            <user-avatar
              class="info__avatar"
              :user-id="video.authorId"
              :src="toFileUrl(video.authorAvatar)"
              :name="video.authorName || ''"
              :size="64"
            />
            <text class="info__author hui-ellipsis">{{ video.authorName || '未知用户' }}</text>
            <text v-if="video.publishedAt" class="info__time">{{ formatTime(video.publishedAt) }}</text>
          </view>
          <text class="info__title">{{ video.title }}</text>
          <view class="info__meta">
            <view class="info__metric">
              <view class="hui-icon is-xs hui-icon--play" />
              <text>{{ formatCount(video.playCount) }} 播放</text>
            </view>
            <text class="info__metric">{{ formatCount(video.danmakuCount) }} 弹幕</text>
            <text v-if="video.durationSeconds > 0" class="info__metric">
              {{ formatDuration(video.durationSeconds) }}
            </text>
          </view>
          <text v-if="video.description" class="info__desc">{{ video.description }}</text>
          <view v-if="video.tags.length" class="info__tags">
            <text v-for="tag in video.tags" :key="tag" class="hui-chip is-accent is-pill info__tag">{{ tag }}</text>
          </view>
          <view v-if="video.status !== 1" class="info__status">
            <text class="hui-chip is-warn">{{ statusText }}</text>
            <text class="info__status-hint">仅你可见，播放量与弹幕统计不会上报</text>
          </view>
          <view class="info__ops">
            <state-icon name="like" :active="video.liked" :count="video.likeCount" @tap="toggle('like')" />
            <state-icon name="collect" :active="video.favorited" :count="video.favoriteCount" @tap="toggle('favorite')" />
          </view>
        </view>

        <view class="comments">
          <view class="comments__head">
            <text class="comments__title">评论</text>
            <text class="comments__count">{{ commentTotal }}</text>
          </view>

          <view v-if="replyTarget" class="comments__reply-bar">
            <text class="comments__reply-text">回复 {{ replyTarget.authorName || '未知用户' }}</text>
            <view class="comments__reply-cancel" hover-class="hui-press" @tap="clearReply">取消</view>
          </view>
          <view class="comments__editor">
            <input
              v-model="draft"
              class="comments__input"
              type="text"
              :maxlength="1000"
              placeholder="友善发言"
              placeholder-class="comments__placeholder"
              confirm-type="send"
              @confirm="submitComment"
            />
            <view
              class="comments__send"
              :class="{ 'comments__send--busy': submitting }"
              hover-class="hui-press-dark"
              @tap="submitComment"
            >
              {{ submitting ? '发送中' : '发送' }}
            </view>
          </view>

          <view v-if="commentsState === 'empty'" class="comments__empty">还没有评论，来说两句</view>
          <view
            v-else-if="commentsState === 'error'"
            class="comments__empty"
            hover-class="hui-press"
            @tap="loadComments(true).catch(() => undefined)"
          >
            {{ commentsErrorText }}，点击重试
          </view>
          <view v-else>
            <view
              v-for="comment in comments"
              :key="comment.id"
              class="comment"
              hover-class="hui-press"
              @tap="replyTo(comment)"
            >
              <user-avatar
                class="comment__avatar"
                :user-id="comment.userId"
                :src="toFileUrl(comment.authorAvatar)"
                :name="comment.authorName || ''"
                :size="64"
              />
              <view class="comment__main">
                <view class="comment__who">
                  <text class="comment__user">{{ comment.authorName || '未知用户' }}</text>
                  <text v-if="comment.isTop" class="hui-chip is-top comment__flag">置顶</text>
                  <text v-if="comment.isAuthor" class="hui-chip is-accent comment__flag">UP</text>
                  <text class="comment__time">{{ timeAgo(comment.createdAt) }}</text>
                </view>
                <text class="comment__content">
                  <text v-if="comment.replyUserId" class="comment__at">回复 {{ comment.replyUserName || '未知用户' }}：</text>
                  {{ comment.content }}
                </text>
                <view class="comment__ops">
                  <view
                    class="comment__like"
                    :class="{ 'is-on': comment.liked }"
                    hover-class="hui-press"
                    @tap.stop="likeComment(comment)"
                  >
                    <view class="hui-icon is-xs comment__like-icon hui-icon--like" :class="{ 'is-on': comment.liked }" />
                    <text class="comment__like-count">{{ comment.likeCount }}</text>
                  </view>
                  <view
                    v-if="isMine(comment.userId)"
                    class="comment__del"
                    hover-class="hui-press"
                    @tap.stop="removeComment(comment)"
                  >
                    删除
                  </view>
                </view>
              </view>
            </view>
            <view v-if="commentsLoadingMore" class="comments__hint">加载中…</view>
            <view v-else-if="commentsFinished && comments.length" class="comments__hint">没有更多了</view>
          </view>
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onHide, onLoad, onPullDownRefresh, onReachBottom, onUnload } from '@dcloudio/uni-app';
import {
  addDanmaku,
  addVideoComment,
  addVideoPlay,
  deleteVideoComment,
  getVideo,
  listDanmaku,
  listVideoComments,
  saveVideoProgress,
  toggleVideoCommentLike,
  toggleVideoFavorite,
  toggleVideoLike,
  VIDEO_STATUS_TEXT,
  type VideoComment,
  type VideoDanmaku,
  type VideoDetail,
} from '@/api/video';
import { ApiError } from '@/api/types';
import { usePagedList, type ListState } from '@/composables/use-paged-list';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { formatCount, formatDuration, formatTime, timeAgo, toFileUrl } from '@/utils/format';
import { showConfirm, showToast, toastError } from '@/utils/ui';
import {
  applyCommentLikeResult,
  applyToggleResult,
  collectDueDanmaku,
  isTimelineJump,
  removeCommentSubtree,
  resolveResumeSeconds,
  seekDanmakuCursor,
  shouldCountPlay,
  shouldReportOnStop,
  shouldReportProgress,
} from '@/utils/video';

/** 滚动弹幕轨道：5 行、每行 44rpx，与 H5 端同一密度 */
const LANES = 5;
const LANE_HEIGHT_RPX = 44;
const SCROLL_SECONDS = 8;
const STATIC_SECONDS = 4;

/** createVideoContext 按 id 在页面作用域定位播放器，双端同一写法。 */
const PLAYER_ID = 'video-player';
/** 续播提示条的停留时长。 */
const RESUME_HINT_MS = 5000;

/** 内联样式要写 px：rpx 只在样式表里由构建期换算，JS 拼的 style 在 H5 端不会被转换。 */
function rpxToPx(value: number): number {
  return Math.round((uni.getSystemInfoSync().windowWidth / 750) * value);
}

interface FlyingDanmaku {
  key: string;
  content: string;
  color: string;
  mode: number;
  /** 只有滚动弹幕需要指定轨道行；顶部 / 底部由样式类定位 */
  top: number | null;
  seconds: number;
}

const videoId = ref('');
const video = ref<VideoDetail | null>(null);
const state = ref<ListState>('loading');
const errorText = ref('加载失败');
/** 同一页只计一次播放：下拉刷新、返回再进不该刷计数。 */
const counted = new Set<string>();

const showDanmaku = ref(true);
const danmakuDraft = ref('');
const danmakuSending = ref(false);
const pool = ref<VideoDanmaku[]>([]);
const flying = ref<FlyingDanmaku[]>([]);
/** 播放进度由 timeupdate 事件维护，发弹幕也取它作为时间点。 */
const lastTime = ref(0);
let poolCursor = 0;
let laneCursor = 0;
let spawnSeq = 0;
const timers = new Set<number>();

/** 待消费的续播时间点：详情返回后在 play / 首个 timeupdate 上 seek 一次，同一视频只判定一次。 */
const pendingResume = ref<number | null>(null);
const resumeHint = ref('');
let resumeResolved = false;
let resumeHintTimer: number | undefined;
/** 上次上报的整数秒；null = 还没开始上报。timeupdate 按阈值节流，暂停 / 离开补报一次。 */
let lastReportedSeconds: number | null = null;

const liking = ref(false);
const favoriting = ref(false);

const draft = ref('');
const submitting = ref(false);
const replyTarget = ref<VideoComment | null>(null);
const likingId = ref('');

const {
  items: comments,
  state: commentsState,
  errorText: commentsErrorText,
  loadingMore: commentsLoadingMore,
  finished: commentsFinished,
  totalCount: commentTotal,
  load: loadComments,
  loadMore: loadMoreComments,
} = usePagedList<VideoComment>((pageIndex, pageSize) =>
  listVideoComments(videoId.value, pageIndex, pageSize)
);

const playUrl = computed(() => toFileUrl(video.value?.videoUrl ?? ''));
const posterUrl = computed(() => toFileUrl(video.value?.cover ?? ''));
const danmakuVisible = computed(
  () => showDanmaku.value && Boolean(video.value?.danmakuEnabled) && video.value?.status === 1
);
const statusText = computed(() =>
  video.value ? VIDEO_STATUS_TEXT[video.value.status] ?? '' : ''
);

function isMine(userId: string): boolean {
  return Boolean(userId) && userId === currentUserId();
}

/** uni 各端把 video 标签按 HTML 类型收口，事件负载仍是 uni 的 { detail } 结构，读时统一转一次型。 */
interface TimeUpdateEvent {
  detail?: { currentTime?: number };
}

/** 全量弹幕按 timeSec 升序，播放进度推进时把到点的放进轨道；进度上报与弹幕共用本事件，互不打断。 */
function onTimeUpdate(event: Event): void {
  const payload = event as unknown as TimeUpdateEvent;
  const current = Number(payload.detail?.currentTime ?? 0);
  applyPendingResume(current);
  if (isTimelineJump(lastTime.value, current)) {
    // 拖动进度条后旧弹幕不再属于当前时间轴，清空并从新位置重新起播。
    poolCursor = seekDanmakuCursor(pool.value, current);
    clearFlying();
  }
  lastTime.value = current;

  if (lastReportedSeconds !== null && shouldReportProgress(lastReportedSeconds, current)) {
    submitProgress(current);
  }

  if (!danmakuVisible.value) {
    return;
  }

  const due = collectDueDanmaku(pool.value, poolCursor, current);
  poolCursor = due.cursor;
  due.items.forEach((row) => spawn(row));
}

function onPlay(): void {
  applyPendingResume(lastTime.value);
}

function onPause(): void {
  flushProgress();
}

/** 播完按服务端时长记满，忽略阈值判定；时长缺失时退回最后播放位置。 */
function onEnded(): void {
  if (!reportProgressEnabled()) {
    return;
  }

  const duration = Math.floor(video.value?.durationSeconds || lastTime.value);
  if (lastReportedSeconds !== duration) {
    submitProgress(duration);
  }
}

function applyPendingResume(current: number): void {
  const target = pendingResume.value;
  if (target === null) {
    return;
  }

  pendingResume.value = null;
  // 用户已经手动拖过进度条（当前位置越过续播点）就不再跳回去打断。
  if (current < target - 1) {
    uni.createVideoContext(PLAYER_ID).seek(target);
    resumeHint.value = `已从 ${formatDuration(target)} 继续播放`;
    clearTimeout(resumeHintTimer);
    resumeHintTimer = setTimeout(() => {
      resumeHint.value = '';
    }, RESUME_HINT_MS) as unknown as number;
  }
}

/** 匿名与非已发布不报：端点 [Authorize]，草稿上报也必然被服务端拒绝。 */
function reportProgressEnabled(): boolean {
  return Boolean(currentUserId()) && video.value?.status === 1;
}

function submitProgress(seconds: number): void {
  if (!reportProgressEnabled()) {
    return;
  }

  const value = Math.max(0, Math.floor(seconds));
  lastReportedSeconds = value;
  saveVideoProgress(videoId.value, {
    seconds: value,
    durationSeconds: Math.max(0, video.value?.durationSeconds ?? 0),
  }).catch(() => undefined);
}

function flushProgress(): void {
  if (shouldReportOnStop(lastReportedSeconds, lastTime.value)) {
    submitProgress(lastTime.value);
  }
}

function spawn(row: { content: string; color: string; mode: number }): void {
  const mode = row.mode === 1 || row.mode === 2 ? row.mode : 0;
  const item: FlyingDanmaku = {
    key: `danmaku-${spawnSeq++}`,
    content: row.content,
    color: row.color || '#ffffff',
    mode,
    top: mode === 0 ? (laneCursor++ % LANES) * LANE_HEIGHT_RPX + 8 : null,
    seconds: mode === 0 ? SCROLL_SECONDS : STATIC_SECONDS,
  };

  flying.value.push(item);
  const timer = setTimeout(() => {
    flying.value = flying.value.filter((r) => r.key !== item.key);
    timers.delete(timer);
  }, item.seconds * 1000) as unknown as number;
  timers.add(timer);
}

function clearFlying(): void {
  timers.forEach((timer) => clearTimeout(timer));
  timers.clear();
  flying.value = [];
}

function danmakuModeClass(mode: number): string {
  return mode === 1 ? 'danmaku--top' : mode === 2 ? 'danmaku--bottom' : 'danmaku--scroll';
}

function danmakuStyle(item: FlyingDanmaku): Record<string, string> {
  const style: Record<string, string> = {
    color: item.color,
    animationDuration: `${item.seconds}s`,
  };

  if (item.top !== null) {
    style.top = `${rpxToPx(item.top)}px`;
  }

  return style;
}

/** 发送即自绘一条；成功后计数 +1，失败只提示，不打断观看。 */
async function submitDanmaku(): Promise<void> {
  if (!requireLogin() || danmakuSending.value) {
    return;
  }

  const content = danmakuDraft.value.trim();
  if (!content) {
    showToast('弹幕不能为空');
    return;
  }

  danmakuSending.value = true;
  danmakuDraft.value = '';
  if (danmakuVisible.value) {
    spawn({ content, color: '#ffffff', mode: 0 });
  }

  try {
    await addDanmaku(videoId.value, { timeSec: lastTime.value, content });
    if (video.value) {
      video.value.danmakuCount += 1;
    }
  } catch (error) {
    toastError(error, '弹幕发送失败');
  } finally {
    danmakuSending.value = false;
  }
}

async function loadAll(): Promise<void> {
  if (!videoId.value) {
    state.value = 'empty';
    return;
  }

  state.value = 'loading';
  resetDanmakuTimeline();
  try {
    video.value = await getVideo(videoId.value);
    state.value = 'ready';
    await loadComments(true).catch(() => undefined);

    if (!resumeResolved) {
      resumeResolved = true;
      pendingResume.value = reportProgressEnabled()
        ? resolveResumeSeconds(video.value.progressSeconds, video.value.durationSeconds)
        : null;
    }
    // 从 0 起算节流基准：首个 timeupdate 不该立刻打一次 0 秒上报，下拉刷新重置基准也不打断续播判定。
    lastReportedSeconds = 0;

    if (video.value.status === 1) {
      // 播放计数与弹幕都只在已发布状态下有效，草稿预览不打点。
      if (shouldCountPlay(counted, videoId.value)) {
        addVideoPlay(videoId.value).catch(() => undefined);
      }
      pool.value = await listDanmaku(videoId.value).catch(() => []);
    }
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      uni.redirectTo({ url: '/pages/error/404' });
      return;
    }

    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

function resetDanmakuTimeline(): void {
  pool.value = [];
  poolCursor = 0;
  laneCursor = 0;
  lastTime.value = 0;
  clearFlying();
}

function replyTo(comment: VideoComment): void {
  if (!requireLogin()) {
    return;
  }

  replyTarget.value = comment;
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
    showToast('说点什么吧');
    return;
  }
  if (!requireLogin()) {
    return;
  }

  submitting.value = true;
  try {
    // Core 的 AddVideoCommentInput 只认 parentId，回复目标由服务端从父评论推导。
    const created = await addVideoComment(videoId.value, {
      content,
      parentId: replyTarget.value ? replyTarget.value.id : undefined,
    });
    draft.value = '';
    clearReply();
    comments.value.push(created);
    showToast('评论成功');
  } catch (error) {
    toastError(error, '评论失败');
  } finally {
    submitting.value = false;
  }
}

async function removeComment(comment: VideoComment): Promise<void> {
  if (!(await showConfirm('删除后其下的回复会一并删除。', '删除评论'))) {
    return;
  }

  try {
    await deleteVideoComment(comment.id);
    comments.value = removeCommentSubtree(comments.value, comment.id);
    showToast('已删除', 'success');
  } catch (error) {
    toastError(error, '删除失败');
  }
}

/** 点赞结果一律用服务端返回值覆写本地，不重拉详情。 */
async function toggle(kind: 'like' | 'favorite'): Promise<void> {
  if (!video.value) {
    return;
  }

  const busy = kind === 'like' ? liking : favoriting;
  if (busy.value || !requireLogin()) {
    return;
  }

  busy.value = true;
  try {
    const result =
      kind === 'like' ? await toggleVideoLike(videoId.value) : await toggleVideoFavorite(videoId.value);
    applyToggleResult(video.value, kind, result);
    if (kind === 'favorite') {
      showToast(result.active ? '已收藏' : '已取消收藏');
    }
  } catch (error) {
    toastError(error, '操作失败');
  } finally {
    busy.value = false;
  }
}

async function likeComment(comment: VideoComment): Promise<void> {
  if (!requireLogin() || likingId.value) {
    return;
  }

  likingId.value = comment.id;
  try {
    const result = await toggleVideoCommentLike(comment.id);
    applyCommentLikeResult(comment, result);
  } catch (error) {
    toastError(error, '点赞失败');
  } finally {
    likingId.value = '';
  }
}

onLoad((query) => {
  videoId.value = query?.id ?? '';
  void loadAll();
});

onPullDownRefresh(async () => {
  await loadAll();
  uni.stopPullDownRefresh();
});

onReachBottom(() => {
  void loadMoreComments().catch(() => undefined);
});

/** 切后台 / 跳走时补报一次进度；离开页面清掉弹幕与提示定时器，避免回调打在已卸载的响应式数组上。 */
onHide(() => {
  flushProgress();
});

onUnload(() => {
  flushProgress();
  clearTimeout(resumeHintTimer);
  clearFlying();
});
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  padding: $hui-spacing-md 0 $hui-spacing-xl;
  background: $hui-bg-color-page;
}

.body {
  margin: 0 $hui-gap-page-x;
}

/* 播放器：黑底 16:9，弹幕层只覆盖顶部轨道区域且不吃点击 */
.player {
  position: relative;
  overflow: hidden;
  background: #000;
  border-radius: $hui-radius-lg;

  &__video {
    width: 100%;
    height: 396rpx;
  }

  &__danmaku {
    position: absolute;
    top: 0;
    right: 0;
    left: 0;
    height: 240rpx;
    overflow: hidden;
    pointer-events: none;
  }
}

.danmaku {
  position: absolute;
  left: 100%;
  font-size: $hui-font-size-xs;
  white-space: nowrap;
  color: $hui-text-color-inverse;
  text-shadow: 0 2rpx 4rpx rgba(0, 0, 0, 0.8);

  &--scroll {
    animation-name: video-danmaku-scroll;
    animation-timing-function: linear;
    animation-fill-mode: forwards;
  }

  &--top,
  &--bottom {
    right: 0;
    left: 0;
    text-align: center;
  }

  &--top {
    top: 8rpx;
  }

  &--bottom {
    top: auto;
    bottom: 8rpx;
  }
}

/* left 用容器宽百分比位移，双端 webview 都支持，不依赖 CSS 变量与 transform 计算 */
@keyframes video-danmaku-scroll {
  from {
    left: 100%;
  }

  to {
    left: -100%;
  }
}

/* 续播提示：播放器下方的行内文本条，弱存在感，可点「知道了」立即收起 */
.resume-hint {
  display: flex;
  align-items: center;
  margin-top: $hui-spacing-sm;
  padding: $hui-spacing-xs $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-base;

  &__text {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__close {
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-color-primary-text;
  }
}

.dm-bar {
  display: flex;
  align-items: center;
  margin-top: $hui-spacing-sm;
  padding: $hui-spacing-sm $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__input {
    flex: 1;
    min-width: 0;
    height: $hui-control-height;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-pill;
  }

  &__placeholder {
    color: $hui-text-color-placeholder;
  }

  &__toggle {
    flex-shrink: 0;
    height: 64rpx;
    margin: 0 $hui-spacing-sm 0 $hui-spacing-sm;
    padding: 0 $hui-spacing-base;
  }

  &__send {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    height: 64rpx;
    padding: 0 $hui-spacing-md;
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;

    &--busy {
      background: $hui-color-primary-dark;
    }
  }
}

.info {
  margin-top: $hui-spacing-sm;
  padding: $hui-spacing-md;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__who {
    display: flex;
    align-items: center;
    min-width: 0;
  }

  &__avatar {
    margin-right: $hui-spacing-sm;
  }

  &__author {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__time {
    flex-shrink: 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__title {
    display: block;
    margin-top: $hui-spacing-base;
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__meta {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    margin-top: $hui-spacing-sm;
  }

  &__metric {
    display: flex;
    align-items: center;
    margin-right: $hui-spacing-base;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;

    text {
      margin-left: $hui-spacing-xs;
    }
  }

  &__desc {
    display: block;
    margin-top: $hui-spacing-base;
    font-size: $hui-font-size-sm;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
    word-break: break-word;
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    margin-top: $hui-spacing-base;
  }

  &__tag {
    margin: 0 $hui-spacing-xs $hui-spacing-xs 0;
    height: 52rpx;
  }

  &__status {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-base;
    padding-top: $hui-spacing-sm;
    border-top: $hui-hairline;
  }

  &__status-hint {
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__ops {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: $hui-spacing-xl;
    margin-top: $hui-spacing-sm;
    padding-top: $hui-spacing-sm;
    border-top: $hui-hairline;
  }
}

.comments {
  margin-top: $hui-spacing-sm;
  padding: $hui-spacing-md;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__head {
    display: flex;
    align-items: baseline;
    margin-bottom: $hui-spacing-sm;
  }

  &__title {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__count {
    margin-left: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__reply-bar {
    display: flex;
    align-items: center;
    padding: $hui-spacing-xs $hui-spacing-sm;
    margin-bottom: $hui-spacing-sm;
    background: $hui-bg-color-subtle;
    border-radius: $hui-radius-base;
  }

  &__reply-text {
    flex: 1;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__reply-cancel {
    display: flex;
    align-items: center;
    min-height: $hui-tap-height;
    padding: 0 $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-color-primary-text;
  }

  &__editor {
    display: flex;
    align-items: center;
    padding-bottom: $hui-spacing-base;
    border-bottom: $hui-hairline;
  }

  &__input {
    flex: 1;
    min-width: 0;
    height: $hui-control-height;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-pill;
  }

  &__placeholder {
    color: $hui-text-color-placeholder;
  }

  &__send {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    height: $hui-control-height;
    margin-left: $hui-spacing-sm;
    padding: 0 $hui-spacing-md;
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;

    &--busy {
      background: $hui-color-primary-dark;
    }
  }

  &__empty {
    padding: $hui-spacing-xl 0;
    font-size: $hui-font-size-sm;
    text-align: center;
    color: $hui-text-color-secondary;
  }

  &__hint {
    padding: $hui-spacing-base 0 0;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}

.comment {
  display: flex;
  align-items: flex-start;
  padding: $hui-spacing-base 0;
  border-bottom: $hui-hairline;

  &:last-child {
    border-bottom: none;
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

  &__flag {
    margin-left: $hui-spacing-xs;
  }

  &__time {
    margin-left: auto;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__content {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-base;
    line-height: $hui-line-height-base;
    color: $hui-text-color;
    word-break: break-word;
  }

  &__at {
    color: $hui-color-primary-text;
  }

  &__ops {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-xs;
  }

  &__like {
    display: flex;
    align-items: center;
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

  &__del {
    display: flex;
    align-items: center;
    min-height: $hui-tap-height;
    margin-left: $hui-spacing-base;
    padding: 0 $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-color-danger;
    border-radius: $hui-radius-sm;
  }
}
</style>
