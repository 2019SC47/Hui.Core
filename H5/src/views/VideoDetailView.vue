<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showConfirmDialog, showToast } from 'vant';

import { createReport, REPORT_TARGET_TYPE } from '@/api/modules/report';
import * as socialApi from '@/api/modules/social';
import * as videoApi from '@/api/modules/video';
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
import type { FollowStateDto } from '@/types/social';
import type { VideoCommentDto, VideoDanmakuDto, VideoDetailDto } from '@/types/video';
import { formatCount, formatDuration, formatTime } from '@/utils/format';
import {
  MENTION_LIMIT_MESSAGE,
  MENTION_MAX_POSITIONS,
  rebuildMentions,
  type KnownMention,
} from '@/utils/mention';
import { RECOMMEND_CONTENT_TYPE } from '@/utils/recommend-track';
import { PLAYBACK_AUTO_RETRY_DELAY_MS, shouldAutoRetryPlayback } from '@/utils/videoPlayback';
import { resolveResumeSeconds, shouldReportProgress } from '@/utils/videoProgress';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const goBack = useNavBack();
const requireLogin = useRequireLogin();

const videoId = String(route.params.id);
const video = ref<VideoDetailDto | null>(null);
const loading = ref(false);
const error = ref(false);
const shareOpen = ref(false);
const reportOpen = ref(false);
const followState = ref<FollowStateDto | null>(null);
const draft = ref('');
const knownMentions = ref<KnownMention[]>([]);
const submitting = ref(false);
const replyTo = ref<VideoCommentDto | null>(null);
const liking = ref(false);
const favoriting = ref(false);
const folderPickerOpen = ref(false);

const videoEl = ref<HTMLVideoElement | null>(null);
const playbackFailed = ref(false);
const playbackKey = ref(0);
const playbackPosition = ref(0);
let playbackAttempt = 0;
let playbackRetryTimer = 0;
const layerEl = ref<HTMLElement | null>(null);
/** 观者侧的弹幕显隐，与 UP 主的 danmakuEnabled 是两个层面 */
const showDanmaku = ref(true);
const danmakuDraft = ref('');
const danmakuSending = ref(false);
const pool = ref<VideoDanmakuDto[]>([]);

/** 上一次成功上报的播放位置（秒），0 表示从头看起且尚未上报 */
let lastReportedSeconds = 0;
const resumeTip = ref('');
let resumeTipTimer = 0;

interface FlyingDanmaku {
  key: string;
  content: string;
  color: string;
  mode: number;
  /** 只有滚动弹幕需要指定轨道行；顶部 / 底部由样式类定位 */
  top: number | null;
  /** 起播时量一次轨道宽度，滚动距离 = 轨道宽 + 自身宽 */
  travel: number;
  seconds: number;
}

const flying = ref<FlyingDanmaku[]>([]);

/** 滚动轨道按行高切 5 条，顶部 / 底部弹幕固定居中 */
const LANES = 5;
const LANE_HEIGHT = 22;
const SCROLL_SECONDS = 8;
const STATIC_SECONDS = 4;
let laneCursor = 0;
let poolCursor = 0;
const timers = new Set<number>();

const isMine = computed(() => video.value?.authorId === auth.userId);
const danmakuVisible = computed(() => showDanmaku.value && (video.value?.danmakuEnabled ?? false));
const replyName = computed(() => replyTo.value?.authorName ?? '');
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
} = usePagedList<VideoCommentDto>((pageIndex, pageSize) =>
  videoApi.getComments(videoId, pageIndex, pageSize),
);

function spawn(item: VideoDanmakuDto) {
  const mode = item.mode === 1 || item.mode === 2 ? item.mode : 0;
  const flyingItem: FlyingDanmaku = {
    key: `${item.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    content: item.content,
    color: item.color || '#ffffff',
    mode,
    top: mode === 0 ? (laneCursor++ % LANES) * LANE_HEIGHT + 2 : null,
    travel: layerEl.value?.clientWidth ?? 0,
    seconds: mode === 0 ? SCROLL_SECONDS : STATIC_SECONDS,
  };
  flying.value.push(flyingItem);
  const timer = window.setTimeout(() => {
    flying.value = flying.value.filter((row) => row.key !== flyingItem.key);
    timers.delete(timer);
  }, flyingItem.seconds * 1000);
  timers.add(timer);
}

/** 全量弹幕按 timeSec 升序，播放进度推进时把到点的放进轨道 */
function onTimeUpdate() {
  const element = videoEl.value;
  if (!element) {
    return;
  }
  const sec = Math.floor(element.currentTime);
  // 进度上报不受弹幕显隐影响，先报再走弹幕循环
  if (auth.isLogin && video.value?.status === 1 && shouldReportProgress(sec, lastReportedSeconds)) {
    sendProgress(sec);
  }
  if (!danmakuVisible.value) {
    return;
  }
  const current = element.currentTime;
  while (poolCursor < pool.value.length && pool.value[poolCursor].timeSec <= current) {
    spawn(pool.value[poolCursor]);
    poolCursor += 1;
  }
}

/** 播放位置跳到 time 之后：弹幕池游标推进，此前的历史弹幕不再补放 */
function syncPoolCursor(time: number) {
  const next = pool.value.findIndex((row) => row.timeSec > time);
  poolCursor = next < 0 ? pool.value.length : next;
}

/** 拖动进度条后旧弹幕不再属于当前时间轴，清空并从新位置重新起播 */
function onSeeked() {
  const element = videoEl.value;
  if (!element) {
    return;
  }
  syncPoolCursor(element.currentTime);
  clearFlying();
}

function sendProgress(seconds: number) {
  const duration = video.value?.durationSeconds ?? 0;
  lastReportedSeconds = seconds;
  void videoApi
    .saveProgress(videoId, { seconds, durationSeconds: duration })
    .catch(() => undefined);
}

/** 暂停 / 离开页面时补报当前位置；同一秒重复上报挡住 */
function flushProgress() {
  const element = videoEl.value;
  if (!element || !auth.isLogin || video.value?.status !== 1) {
    return;
  }
  const sec = Math.floor(element.currentTime);
  if (sec > 0 && sec !== lastReportedSeconds) {
    sendProgress(sec);
  }
}

function rememberPlaybackPosition() {
  const current = videoEl.value?.currentTime ?? 0;
  if (Number.isFinite(current) && current > 0) {
    playbackPosition.value = current;
  }
}

function onPlaybackError() {
  if (!video.value?.videoUrl) {
    return;
  }
  rememberPlaybackPosition();
  if (shouldAutoRetryPlayback(playbackAttempt, playbackPosition.value)) {
    playbackAttempt += 1;
    window.clearTimeout(playbackRetryTimer);
    playbackRetryTimer = window.setTimeout(() => {
      playbackRetryTimer = 0;
      playbackKey.value += 1;
    }, PLAYBACK_AUTO_RETRY_DELAY_MS);
    return;
  }
  playbackFailed.value = true;
}

function retryPlayback() {
  window.clearTimeout(playbackRetryTimer);
  playbackRetryTimer = 0;
  // 手动重试不恢复自动重试额度，避免网络持续失败时无限重建播放器
  playbackAttempt = 1;
  playbackFailed.value = false;
  playbackKey.value += 1;
}

function onPlaybackPlaying() {
  window.clearTimeout(playbackRetryTimer);
  playbackRetryTimer = 0;
  playbackFailed.value = false;
}

function onLoadedMetadata() {
  const element = videoEl.value;
  if (!element || !video.value) {
    return;
  }
  const mediaDuration = Number.isFinite(element.duration) ? element.duration : 0;
  const duration = video.value.durationSeconds > 0 ? video.value.durationSeconds : mediaDuration;
  const stalled = playbackPosition.value;
  const target = stalled >= 1
    ? stalled
    : resolveResumeSeconds(video.value.progressSeconds, duration);
  if (target == null) {
    return;
  }
  element.currentTime = target;
  lastReportedSeconds = target;
  syncPoolCursor(target);
  resumeTip.value = `已从 ${formatDuration(target)} 继续播放`;
  resumeTipTimer = window.setTimeout(() => {
    resumeTip.value = '';
  }, 6000);
}

function dismissResumeTip() {
  window.clearTimeout(resumeTipTimer);
  resumeTip.value = '';
}

/** 播完把进度钉在片尾，下次进来按新片播 */
function onEnded() {
  if (auth.isLogin && video.value?.status === 1) {
    sendProgress(video.value.durationSeconds);
  }
}

function clearFlying() {
  timers.forEach((timer) => window.clearTimeout(timer));
  timers.clear();
  flying.value = [];
}

function styleFor(item: FlyingDanmaku) {
  return {
    top: item.top === null ? undefined : `${item.top}px`,
    color: item.color,
    animationDuration: `${item.seconds}s`,
    '--layer-w': `${item.travel}px`,
  };
}

async function submitDanmaku() {
  if (!requireLogin()) {
    return;
  }
  const content = danmakuDraft.value.trim();
  if (!content) {
    showToast('弹幕不能为空');
    return;
  }
  danmakuSending.value = true;
  try {
    const created = await videoApi.addDanmaku(videoId, {
      timeSec: videoEl.value?.currentTime ?? 0,
      content,
    });
    danmakuDraft.value = '';
    if (video.value) {
      video.value.danmakuCount += 1;
    }
    if (danmakuVisible.value) {
      spawn(created);
    }
  } finally {
    danmakuSending.value = false;
  }
}

/** UP 主切换整条视频的弹幕开关；观者侧只影响自己的显示 */
async function toggleVideoDanmaku() {
  if (!video.value) {
    return;
  }
  const next = !video.value.danmakuEnabled;
  await videoApi.setDanmakuEnabled(videoId, next);
  video.value.danmakuEnabled = next;
  if (!next) {
    clearFlying();
  }
  showToast(next ? '已开启弹幕' : '已关闭弹幕');
}

async function load() {
  loading.value = true;
  error.value = false;
  try {
    video.value = await videoApi.getVideo(videoId);
    if (!isMine.value && auth.isLogin) {
      followState.value = await socialApi.getFollowState(video.value.authorId).catch(() => null);
    }
    await reloadComments();
    if (video.value.status === 1) {
      // 播放计数与弹幕都只在已发布状态下有效，草稿预览不打点
      track(RECOMMEND_CONTENT_TYPE.video, videoId, 'view');
      void videoApi.addPlay(videoId).catch(() => undefined);
      pool.value = await videoApi.getDanmaku(videoId).catch(() => []);
      // 弹幕池可能晚于续播 seek 到达，按当前进度补一次游标，避免进页瞬间爆历史弹幕
      syncPoolCursor(videoEl.value?.currentTime ?? 0);
    }
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

/** 切后台不一定触发 pause；隐藏时补报一次进度，回前台时把隐藏期间坏掉的媒体重新标成失败 */
function onVisibilityChange() {
  if (document.visibilityState === 'hidden') {
    flushProgress();
    return;
  }
  if (videoEl.value?.error && !playbackRetryTimer) {
    playbackFailed.value = true;
  }
}

onMounted(() => {
  void load();
  document.addEventListener('visibilitychange', onVisibilityChange);
});

// 停留时长与草稿同理：只有已发布且加载成功才计算
useDwellTrack(RECOMMEND_CONTENT_TYPE.video, () => (video.value?.status === 1 ? videoId : null));

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange);
  flushProgress();
  window.clearTimeout(resumeTipTimer);
  window.clearTimeout(playbackRetryTimer);
  clearFlying();
});

function startReply(comment: VideoCommentDto) {
  if (!requireLogin()) {
    return;
  }
  replyTo.value = comment;
}

async function submitComment() {
  if (!requireLogin()) {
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
    await videoApi.addComment(videoId, {
      content,
      parentId: replyTo.value?.id ?? null,
      mentions,
    });
    track(RECOMMEND_CONTENT_TYPE.video, videoId, 'comment');
    draft.value = '';
    knownMentions.value = [];
    replyTo.value = null;
    await reloadComments({ keepDepth: true });
  } finally {
    submitting.value = false;
  }
}

async function toggleLike() {
  if (!video.value || liking.value || !requireLogin()) {
    return;
  }
  liking.value = true;
  try {
    const result = await videoApi.toggleLike(videoId);
    video.value.liked = result.active;
    video.value.likeCount = result.count;
    if (result.active) {
      track(RECOMMEND_CONTENT_TYPE.video, videoId, 'like');
    }
  } finally {
    liking.value = false;
  }
}

async function toggleFavorite() {
  if (!video.value || favoriting.value || !requireLogin()) {
    return;
  }
  favoriting.value = true;
  shareOpen.value = false;
  try {
    const result = await videoApi.toggleFavorite(videoId);
    video.value.favorited = result.active;
    video.value.favoriteCount = result.count;
    if (result.active) {
      track(RECOMMEND_CONTENT_TYPE.video, videoId, 'favorite');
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

async function toggleCommentLike(comment: VideoCommentDto) {
  if (!requireLogin()) {
    return;
  }
  const result = await videoApi.toggleCommentLike(comment.id);
  comment.liked = result.active;
  comment.likeCount = result.count;
}

async function removeComment(comment: VideoCommentDto) {
  try {
    await showConfirmDialog({ title: '删除评论', message: '删除后不可恢复。' });
  } catch {
    return;
  }
  await videoApi.deleteComment(comment.id);
  dropComment((item) => item.id === comment.id);
}

/** 只有视频作者本人能置顶 / 取消置顶，直接改本地字段避免整表重拉 */
async function toggleCommentTop(comment: VideoCommentDto) {
  const next = !comment.isTop;
  await videoApi.setCommentTop(comment.id, next);
  comment.isTop = next;
  await reloadComments({ keepDepth: true });
}

async function toggleFollow() {
  if (!video.value || !requireLogin()) {
    return;
  }
  const target = video.value.authorId;
  if (followState.value?.isFollowing) {
    await socialApi.unfollow(target);
  } else {
    await socialApi.follow(target);
  }
  followState.value = await socialApi.getFollowState(target).catch(() => followState.value);
}

async function copyLink() {
  shareOpen.value = false;
  const link = window.location.href;
  try {
    await navigator.clipboard.writeText(link);
    track(RECOMMEND_CONTENT_TYPE.video, videoId, 'share');
    showToast('链接已复制');
  } catch {
    showToast(link);
  }
}

function openReport() {
  if (!requireLogin()) {
    return;
  }
  shareOpen.value = false;
  reportOpen.value = true;
}

const reportActions = [
  { name: '垃圾广告' },
  { name: '违法违规' },
  { name: '人身攻击' },
  { name: '内容不实' },
  { name: '其他' },
];

async function submitReport(action: { name?: string }) {
  reportOpen.value = false;
  await createReport({
    targetType: REPORT_TARGET_TYPE.video,
    targetId: videoId,
    reason: action.name ?? '其他',
  });
  track(RECOMMEND_CONTENT_TYPE.video, videoId, 'report');
  showToast('举报已提交');
}

function openAuthor() {
  if (video.value) {
    void router.push({ name: 'user-home', params: { userId: video.value.authorId } });
  }
}

function editVideo() {
  void router.push({ name: 'video-edit', params: { id: videoId } });
}

async function removeVideo() {
  try {
    await showConfirmDialog({ title: '删除视频', message: '删除后不可恢复。' });
  } catch {
    return;
  }
  await videoApi.deleteVideo(videoId);
  showToast('已删除');
  goBack();
}
</script>

<template>
  <div class="video-detail">
    <van-nav-bar title="视频" left-arrow fixed placeholder @click-left="goBack">
      <template #right>
        <van-icon name="ellipsis" class="nav-action" @click="shareOpen = true" />
      </template>
    </van-nav-bar>

    <StateBlock :loading="loading" :error="error" :empty="!video" @retry="load" empty-text="该视频已无法查看">
      <article v-if="video" class="detail-body">
        <div class="player">
          <!-- 播放地址是 Core 的公开 Storage 直链；原生控制条负责进度与音量，弹幕层只吃指针事件之外的空间 -->
          <video
            :key="playbackKey"
            ref="videoEl"
            class="player-video"
            :src="video.videoUrl"
            :poster="video.cover ?? undefined"
            preload="metadata"
            playsinline
            controls
            @error="onPlaybackError"
            @playing="onPlaybackPlaying"
            @timeupdate="onTimeUpdate"
            @seeked="onSeeked"
            @loadedmetadata="onLoadedMetadata"
            @pause="flushProgress"
            @ended="onEnded"
          />
          <div v-if="danmakuVisible" ref="layerEl" class="danmaku-layer">
            <span
              v-for="item in flying"
              :key="item.key"
              class="danmaku"
              :class="item.mode === 0 ? 'danmaku--scroll' : item.mode === 1 ? 'danmaku--top' : 'danmaku--bottom'"
              :style="styleFor(item)"
            >{{ item.content }}</span>
          </div>
          <div v-if="resumeTip" class="resume-tip">
            <span>{{ resumeTip }}</span>
            <van-icon name="cross" class="resume-tip-close" @click="dismissResumeTip" />
          </div>
          <div v-if="playbackFailed" class="playback-failed">
            <p>暂时无法播放，请重试</p>
            <button type="button" class="playback-retry" @click="retryPlayback">重新播放</button>
          </div>
        </div>

        <div class="danmaku-bar card">
          <van-field
            v-model="danmakuDraft"
            class="danmaku-input"
            placeholder="发个弹幕呗"
            maxlength="100"
            @keydown.enter.prevent="submitDanmaku"
          />
          <button type="button" class="chip danmaku-toggle" :class="{ 'chip--accent': showDanmaku }" @click="showDanmaku = !showDanmaku">
            {{ showDanmaku ? '弹幕开' : '弹幕关' }}
          </button>
          <button v-if="isMine" type="button" class="chip danmaku-toggle" @click="toggleVideoDanmaku">
            {{ video.danmakuEnabled ? '允许弹幕' : '已禁弹幕' }}
          </button>
          <van-button size="small" type="primary" :loading="danmakuSending" @click="submitDanmaku">
            发送
          </van-button>
        </div>

        <header class="detail-card card">
          <div class="detail-head">
            <AuthorLine
              :user-id="video.authorId"
              :name="video.authorName"
              :avatar="video.authorAvatar"
              :created-at="video.publishedAt ?? undefined"
              :link="false"
            />
            <button
              v-if="!isMine"
              type="button"
              class="detail-follow"
              :class="{ 'detail-follow--on': followState?.isFollowing }"
              @click="toggleFollow"
            >
              {{ followText }}
            </button>
          </div>
          <h1 class="detail-title">{{ video.title }}</h1>
          <div class="tools detail-meta">
            <span class="metric">
              <van-icon name="play" />
              <span class="num">{{ formatCount(video.playCount) }}</span>
            </span>
            <span class="num detail-danmaku">{{ formatCount(video.danmakuCount) }} 弹幕</span>
            <span class="metric">
              <van-icon name="like-o" />
              <span class="num">{{ formatCount(video.likeCount) }}</span>
            </span>
            <span class="num">{{ formatDuration(video.durationSeconds) }}</span>
            <span class="num detail-time">{{ formatTime(video.publishedAt) }}</span>
          </div>
          <p v-if="video.description" class="detail-desc">{{ video.description }}</p>
          <div v-if="video.tags.length" class="detail-tags">
            <span v-for="tag in video.tags" :key="tag" class="chip">{{ tag }}</span>
          </div>
          <div v-if="video.topics.length" class="detail-topics">
            <router-link
              v-for="topic in video.topics"
              :key="topic.id"
              class="detail-topic"
              :to="{ name: 'hashtag-detail', params: { id: topic.id } }"
            >
              #{{ topic.name }}
            </router-link>
          </div>
          <div v-if="video.status !== 1" class="detail-status">
            <span class="chip chip--accent">{{ video.status === 0 ? '草稿' : '已下架' }}</span>
            <span class="detail-status-hint">仅你可见，播放量与弹幕统计不会上报</span>
          </div>
        </header>

        <section class="comment-section">
          <h2 class="section-head">
            评论
            <small class="num">共 {{ commentTotal }} 条</small>
          </h2>
          <div class="detail-card card">
            <div class="comment-editor">
              <MentionField
                v-model="draft"
                v-model:known="knownMentions"
                class="comment-input"
                :placeholder="replyTo ? `回复 ${replyName}：` : '写评论，输入 @ 提及某人'"
                :maxlength="1000"
                @enter="submitComment"
              />
              <van-button size="small" type="primary" :loading="submitting" @click="submitComment">
                发送
              </van-button>
            </div>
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
                    <AuthorLine
                      :user-id="comment.userId"
                      :name="comment.authorName"
                      :avatar="comment.authorAvatar"
                      :link="false"
                    />
                    <span v-if="comment.isTop" class="chip chip--accent comment-flag">置顶</span>
                    <span v-if="comment.isAuthor" class="chip comment-flag">UP</span>
                    <button
                      v-if="comment.userId === auth.userId"
                      type="button"
                      class="comment-act"
                      @click="removeComment(comment)"
                    >
                      删除
                    </button>
                    <button
                      v-else-if="isMine"
                      type="button"
                      class="comment-act"
                      @click="toggleCommentTop(comment)"
                    >
                      {{ comment.isTop ? '取消置顶' : '置顶' }}
                    </button>
                  </div>
                  <p class="comment-text">
                    <span v-if="comment.replyUserName" class="comment-reply">回复 {{ comment.replyUserName }}：</span>
                    <MentionText :content="comment.content" :mentions="comment.mentions" />
                  </p>
                  <div class="comment-tools">
                    <button type="button" class="comment-act" @click="startReply(comment)">回复</button>
                    <button
                      type="button"
                      class="comment-act"
                      :class="{ 'comment-act--on': comment.liked }"
                      @click="toggleCommentLike(comment)"
                    >
                      <van-icon :name="comment.liked ? 'like' : 'like-o'" />
                      <span class="num">{{ comment.likeCount }}</span>
                    </button>
                    <span class="comment-time">{{ formatTime(comment.createdAt) }}</span>
                  </div>
                </li>
              </ul>
            </van-list>
          </div>
        </section>

        <div class="detail-more">
          <button type="button" class="detail-more-btn" @click="toggleLike">
            <van-icon :name="video.liked ? 'like' : 'like-o'" size="18" />
            <span>{{ video.liked ? '已赞' : '点赞' }} {{ formatCount(video.likeCount) }}</span>
          </button>
          <button type="button" class="detail-more-btn" @click="toggleFavorite">
            <van-icon :name="video.favorited ? 'star' : 'star-o'" size="18" />
            <span>{{ video.favorited ? '已收藏' : '收藏' }}</span>
          </button>
          <button type="button" class="detail-more-btn" @click="openFolderPicker">
            <van-icon name="records-o" size="18" />
            <span>归入收藏夹</span>
          </button>
          <button v-if="isMine" type="button" class="detail-more-btn" @click="editVideo">编辑</button>
          <button v-if="isMine" type="button" class="detail-more-btn detail-more-btn--danger" @click="removeVideo">
            删除
          </button>
        </div>
      </article>
    </StateBlock>

    <van-share-sheet v-model:show="shareOpen" :options="[{ name: '复制链接', icon: 'link' }]" @select="copyLink">
      <template #description>
        <div class="share-extra">
          <button type="button" class="share-extra-btn" @click="toggleFavorite">
            <i
              class="iconfont share-extra-icon"
              :class="video?.favorited ? 'icon-xiangqingye-shoucangchenggong' : 'icon-shoucang'"
            />
            <span>{{ video?.favorited ? '已收藏' : '收藏' }}</span>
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
      :content-type="RECOMMEND_CONTENT_TYPE.video"
      :content-id="videoId"
    />
  </div>
</template>

<style scoped>
.video-detail {
  min-height: 100%;
  background: var(--h5-bg);
}

.detail-body {
  padding: var(--h5-gap-md) var(--h5-gap-lg) calc(var(--h5-gap-xl) + env(safe-area-inset-bottom));
}

/* 播放器：黑底 16:9，弹幕层覆盖在画面上但不吃点击 */
.player {
  position: relative;
  overflow: hidden;
  border-radius: var(--h5-radius-card);
  background: #000;
}

.player-video {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #000;
}

.playback-failed {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: rgb(0 0 0 / 72%);
  color: #fff;
  font-size: 13px;
  line-height: 20px;
}

.playback-failed p {
  margin: 0;
}

.playback-retry {
  padding: 6px 14px;
  border: 0;
  border-radius: var(--h5-radius-pill);
  background: #fff;
  color: #202632;
  font-size: 13px;
}

.danmaku-layer {
  position: absolute;
  top: 0;
  right: 0;
  left: 0;
  height: 110px;
  overflow: hidden;
  pointer-events: none;
  color: var(--h5-on-cover);
  font-size: 13px;
  text-shadow: 0 1px 2px rgb(24 25 28 / 80%);
}

.danmaku {
  position: absolute;
  left: 100%;
  white-space: nowrap;
}

.danmaku--scroll {
  animation-name: danmaku-scroll;
  animation-timing-function: linear;
}

.danmaku--top,
.danmaku--bottom {
  left: 0;
  width: 100%;
  text-align: center;
}

.danmaku--top {
  top: 4px;
}

.danmaku--bottom {
  top: auto;
  bottom: 4px;
}

@keyframes danmaku-scroll {
  to {
    transform: translateX(calc(-100% - var(--layer-w, 0px)));
  }
}

/* 续播轻提示：压在原生控制条上方，本体不吃点击，只有关闭钮可点 */
.resume-tip {
  position: absolute;
  bottom: 56px;
  left: 8px;
  display: flex;
  align-items: center;
  gap: var(--h5-gap-xs);
  max-width: calc(100% - 16px);
  padding: 6px 10px;
  border-radius: var(--h5-radius-pill);
  background: rgb(24 25 28 / 72%);
  color: #fff;
  font-size: 12px;
  line-height: 18px;
  pointer-events: none;
}

.resume-tip-close {
  flex: none;
  padding: 2px;
  pointer-events: auto;
}

.danmaku-bar {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  margin-top: var(--h5-gap-md);
  padding: var(--h5-gap-sm) var(--h5-gap-md);
}

.danmaku-input {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  border-radius: var(--h5-radius-card);
  background: var(--h5-fill);
}

.danmaku-toggle {
  flex: none;
  min-height: 32px;
  padding: 3px 10px;
  border: 0;
  font-size: 12px;
  line-height: 18px;
}

.detail-card {
  margin-top: var(--h5-gap-md);
  padding: var(--h5-gap-md);
}

.comment-section {
  margin-top: var(--h5-gap-md);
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

.detail-follow {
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

.detail-follow--on {
  background: var(--h5-fill);
  color: var(--h5-text-secondary);
}

.detail-title {
  margin: var(--h5-gap-md) 0 0;
  color: var(--h5-text);
  font-size: 18px;
  font-weight: 600;
  line-height: 26px;
}

.detail-meta {
  margin-top: var(--h5-gap-sm);
  font-size: 12px;
}

.detail-danmaku {
  margin-right: auto;
}

.detail-time {
  margin-left: var(--h5-gap-sm);
}

.detail-desc {
  margin: var(--h5-gap-md) 0 0;
  color: var(--h5-text-secondary);
  font-size: 14px;
  line-height: 22px;
  white-space: pre-wrap;
  word-break: break-word;
}

.detail-tags {
  display: flex;
  flex-wrap: wrap;
  gap: var(--h5-gap-xs);
  margin-top: var(--h5-gap-md);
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

.detail-status {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  margin-top: var(--h5-gap-md);
  padding-top: var(--h5-gap-sm);
  border-top: 1px solid var(--h5-hairline);
}

.detail-status-hint {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.comment-editor {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  padding-bottom: var(--h5-gap-md);
  border-bottom: 1px solid var(--h5-hairline);
}

.comment-input {
  flex: 1;
  min-width: 0;
  border-radius: var(--h5-radius-card);
  background: var(--h5-fill);
}

/* 输入框内部是 Vant 单元格，圆角要落在它自己身上：外层用 overflow 裁切会连 @ 候选面板一起裁掉 */
.comment-input :deep(.van-cell) {
  border-radius: var(--h5-radius-card);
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

.comment-flag {
  flex: none;
}

.comment-act {
  display: flex;
  flex: none;
  align-items: center;
  gap: 2px;
  min-width: 44px;
  height: 44px;
  margin: -10px -8px -10px 0;
  padding: 0;
  border: 0;
  background: none;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.comment-act:active,
.comment-act--on {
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
}

.comment-time {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.detail-more {
  display: flex;
  gap: var(--h5-gap-sm);
  margin-top: var(--h5-gap-lg);
}

.detail-more-btn {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: var(--h5-gap-xs);
  height: 40px;
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-pill);
  background: var(--h5-card);
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.detail-more-btn--danger {
  color: var(--h5-danger);
}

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
