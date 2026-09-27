<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import {
  Coin,
  Delete,
  EditPen,
  Pointer,
  Share,
  Star,
  WarnTriangleFilled,
} from '@element-plus/icons-vue';

import * as videoApi from '@/api/modules/video';
import CommentList from '@/components/CommentList.vue';
import ReportDialog from '@/components/ReportDialog.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import UserAvatar from '@/components/UserAvatar.vue';
import { useAuthStore } from '@/stores/auth';
import {
  DANMAKU_MODE_BOTTOM,
  DANMAKU_MODE_SCROLL,
  DANMAKU_MODE_TOP,
  type VideoCommentDto,
  type VideoDanmakuDto,
  type VideoDetailDto,
} from '@/types/video';
import { formatCount, formatDateTime, formatDuration } from '@/utils/format';

/** 视频播放详情：原生 video + 弹幕层 + 三连互动 + 评论，数据对齐 Core /v1/videos */

const COMMENT_PAGE_SIZE = 20;
/** 滚动弹幕轨道数量，轨道按播放顺序轮转复用 */
const TRACK_COUNT = 5;
/** 顶部 / 底部弹幕占用的行数，避免与滚动轨道完全重叠 */
const FIXED_TRACK_COUNT = 3;
/** 同屏弹幕上限，超长视频不会把 DOM 撑爆 */
const MAX_LIVE = 60;
/** 每 15 秒回写一次观看进度，续播用 */
const PROGRESS_INTERVAL = 15000;

interface LiveDanmaku {
  key: string;
  content: string;
  color: string;
  mode: number;
  track: number;
  duration: number;
}

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const playerRef = ref<HTMLVideoElement | null>(null);
const layerRef = ref<HTMLElement | null>(null);

const video = ref<VideoDetailDto | null>(null);
const comments = ref<VideoCommentDto[]>([]);
const commentTotal = ref(0);
const commentLoading = ref(false);
const loading = ref(true);
const error = ref('');
const actionLoading = ref(false);
const descExpanded = ref(false);

const reportVisible = ref(false);
const reportTarget = ref({ type: 'video', id: '', title: '' });

function openReport(target: { type: string; id: string; title: string }) {
  reportTarget.value = target;
  reportVisible.value = true;
}

const danmakuPool = ref<VideoDanmakuDto[]>([]);
const liveDanmaku = ref<LiveDanmaku[]>([]);
const danmakuInput = ref('');
const danmakuMode = ref(DANMAKU_MODE_SCROLL);
const danmakuOn = ref(true);
const sendingDanmaku = ref(false);
const layerWidth = ref(0);

let poolCursor = 0;
let trackCursor = 0;
let liveSeq = 0;
let progressTimer: number | undefined;
let playRecorded = false;
let commentPage = 1;

const videoId = computed(() => String(route.params.id ?? ''));
const isAuthor = computed(
  () => auth.isLogin && auth.userId !== '' && auth.userId === video.value?.authorId,
);
/** 草稿与已下架只有作者可见，播放与弹幕只做本地展示、不上报统计 */
const isPlayable = computed(() => video.value?.status === 1);
const danmakuVisible = computed(
  () => isPlayable.value && Boolean(video.value?.danmakuEnabled) && danmakuOn.value,
);

async function load() {
  loading.value = true;
  error.value = '';
  liveDanmaku.value = [];
  danmakuPool.value = [];
  poolCursor = 0;
  trackCursor = 0;
  playRecorded = false;
  try {
    const detail = await videoApi.getVideo(videoId.value);
    video.value = detail;
    danmakuOn.value = detail.danmakuEnabled;
    await Promise.all([loadComments(true), detail.status === 1 ? loadDanmaku() : Promise.resolve()]);
  } catch {
    error.value = '视频不存在或加载失败';
  } finally {
    loading.value = false;
  }
}

async function loadDanmaku() {
  try {
    const list = await videoApi.getDanmaku(videoId.value);
    danmakuPool.value = list.slice().sort((a, b) => a.timeSec - b.timeSec);
  } catch {
    // 弹幕加载失败不影响播放，整层保持空白
    danmakuPool.value = [];
  }
  poolCursor = 0;
}

async function loadComments(reset = false) {
  if (!video.value || commentLoading.value) return;
  if (!reset && comments.value.length >= commentTotal.value) return;
  commentLoading.value = true;
  try {
    const targetPage = reset ? 1 : commentPage + 1;
    const page = await videoApi.getComments(videoId.value, {
      pageIndex: targetPage,
      pageSize: COMMENT_PAGE_SIZE,
    });
    comments.value = reset ? [...page.items] : [...comments.value, ...page.items];
    commentPage = targetPage;
    commentTotal.value = page.totalCount;
  } catch {
    // 评论失败不阻塞播放，空态由 CommentList 兜底
  } finally {
    commentLoading.value = false;
  }
}

async function handleLike() {
  if (!video.value || actionLoading.value) return;
  actionLoading.value = true;
  try {
    const result = await videoApi.toggleLike(video.value.id);
    video.value.liked = result.active;
    video.value.likeCount = result.count;
  } finally {
    actionLoading.value = false;
  }
}

async function handleFavorite() {
  if (!video.value || actionLoading.value) return;
  actionLoading.value = true;
  try {
    const result = await videoApi.toggleFavorite(video.value.id);
    video.value.favorited = result.active;
    video.value.favoriteCount = result.count;
  } finally {
    actionLoading.value = false;
  }
}

/** UP 主切换整条视频的弹幕开关，成功后才改本地状态 */
async function toggleVideoDanmaku() {
  if (!video.value) return;
  const next = !video.value.danmakuEnabled;
  await videoApi.setDanmakuEnabled(video.value.id, next);
  video.value.danmakuEnabled = next;
  danmakuOn.value = next;
  liveDanmaku.value = [];
  if (next) void loadDanmaku();
  ElMessage.success(next ? '已开启弹幕' : '已关闭弹幕');
}

async function handleCommentAdd(payload: { parentId: string | null; content: string }) {
  if (!video.value) return;
  const created = await videoApi.addComment(video.value.id, {
    parentId: payload.parentId,
    content: payload.content,
  });
  comments.value = [...comments.value, created];
  commentTotal.value += 1;
  ElMessage.success('评论已发布');
}

async function handleCommentRemove(commentId: string) {
  await videoApi.deleteComment(commentId);
  comments.value = comments.value.filter(
    (item) => item.id !== commentId && item.parentId !== commentId,
  );
  commentTotal.value = Math.max(0, commentTotal.value - 1);
}

async function handleCommentLike(commentId: string) {
  const result = await videoApi.toggleCommentLike(commentId);
  const target = comments.value.find((item) => item.id === commentId);
  if (target) {
    target.liked = result.active;
    target.likeCount = result.count;
  }
}

function handleCommentReport(commentId: string) {
  const comment = comments.value.find((item) => item.id === commentId);
  openReport({
    type: 'comment',
    id: commentId,
    title: comment ? `评论：${comment.content.slice(0, 40)}` : '评论',
  });
}

async function handleCommentTop(payload: { commentId: string; isTop: boolean }) {
  await videoApi.setCommentTop(payload.commentId, { isTop: payload.isTop });
  ElMessage.success(payload.isTop ? '已置顶' : '已取消置顶');
  await loadComments(true);
}

/** 编辑页会校验作者身份，这里只做跳转 */
function editVideo() {
  if (video.value) {
    void router.push({ name: 'video-edit', params: { id: video.value.id } });
  }
}

async function removeVideo() {
  if (!video.value) return;
  try {
    await ElMessageBox.confirm('视频、弹幕与评论会一并删除，确认删除？', '删除视频', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  await videoApi.deleteVideo(video.value.id);
  ElMessage.success('已删除');
  void router.replace({ name: 'videos' });
}

async function share() {
  try {
    await navigator.clipboard.writeText(window.location.href);
    ElMessage.success('链接已复制');
  } catch {
    ElMessage.warning('复制失败，可手动从地址栏复制');
  }
}

/** 弹幕层宽度只用于计算平移距离，起播与窗口尺寸变化时各量一次 */
function measureLayer() {
  layerWidth.value = layerRef.value?.clientWidth ?? 0;
}

/** 长弹幕给更长飞行时间，避免同轨道追尾 */
function scrollDuration(content: string): number {
  return 7 + Math.min(6, content.length * 0.12);
}

function spawn(item: { content: string; color: string; mode: number }) {
  if (liveDanmaku.value.length >= MAX_LIVE) {
    liveDanmaku.value.splice(0, 10);
  }
  const track =
    item.mode === DANMAKU_MODE_SCROLL
      ? trackCursor++ % TRACK_COUNT
      : trackCursor++ % FIXED_TRACK_COUNT;
  liveDanmaku.value.push({
    key: `live-${liveSeq++}`,
    content: item.content,
    color: item.color,
    mode: item.mode,
    track,
    duration: scrollDuration(item.content),
  });
}

function removeLive(key: string) {
  liveDanmaku.value = liveDanmaku.value.filter((item) => item.key !== key);
}

/** 按播放时间推进游标，只有到点的弹幕才进轨道 */
function pumpDanmaku(currentTime: number) {
  const pool = danmakuPool.value;
  while (poolCursor < pool.length && pool[poolCursor].timeSec <= currentTime) {
    const item = pool[poolCursor];
    poolCursor += 1;
    // seek 落到弹幕前方时丢弃过期弹幕，避免补放
    if (currentTime - item.timeSec > 1.5) continue;
    if (danmakuVisible.value) spawn(item);
  }
}

function onTimeUpdate() {
  if (playerRef.value) pumpDanmaku(playerRef.value.currentTime);
}

/** seek 之后清屏并从新时间点重建游标 */
function onSeeked() {
  const player = playerRef.value;
  if (!player) return;
  liveDanmaku.value = [];
  const index = danmakuPool.value.findIndex((item) => item.timeSec >= player.currentTime);
  poolCursor = index < 0 ? danmakuPool.value.length : index;
}

function onLoadedMetadata() {
  const player = playerRef.value;
  const detail = video.value;
  if (!player || !detail) return;
  measureLayer();
  const resume = detail.progressSeconds ?? 0;
  const duration = Number.isFinite(player.duration) ? player.duration : detail.durationSeconds;
  // 少于 5 秒视为没看过，接近结尾也不再续播
  if (resume >= 5 && duration - resume > 10) {
    player.currentTime = resume;
    ElMessage.info(`已从 ${formatDuration(Math.floor(resume))} 继续播放`);
  }
  onSeeked();
}

async function onPlay() {
  if (!video.value || !isPlayable.value) return;
  startProgressTimer();
  if (playRecorded) return;
  playRecorded = true;
  try {
    await videoApi.addPlay(video.value.id);
    video.value.playCount += 1;
  } catch {
    // 播放计数失败不打断观看
  }
}

function startProgressTimer() {
  if (progressTimer === undefined) {
    progressTimer = window.setInterval(() => void reportProgress(), PROGRESS_INTERVAL);
  }
}

function stopProgressTimer() {
  if (progressTimer !== undefined) {
    window.clearInterval(progressTimer);
    progressTimer = undefined;
  }
}

/** 回写观看进度，草稿与已下架视频不上报 */
async function reportProgress() {
  const player = playerRef.value;
  const detail = video.value;
  if (!player || !detail || !isPlayable.value) return;
  const seconds = Math.floor(player.currentTime);
  if (seconds < 5) return;
  try {
    await videoApi.saveProgress(detail.id, {
      seconds,
      durationSeconds: Math.floor(player.duration || detail.durationSeconds),
    });
  } catch {
    // 进度上报失败静默，下一轮再试
  }
}

function onPause() {
  stopProgressTimer();
  void reportProgress();
}

async function sendDanmaku() {
  const player = playerRef.value;
  const detail = video.value;
  if (!player || !detail || sendingDanmaku.value) return;
  const content = danmakuInput.value.trim();
  if (!content) {
    ElMessage.warning('请输入弹幕内容');
    return;
  }
  sendingDanmaku.value = true;
  try {
    const created = await videoApi.addDanmaku(detail.id, {
      timeSec: Math.round(player.currentTime * 10) / 10,
      content,
      mode: danmakuMode.value,
    });
    danmakuInput.value = '';
    detail.danmakuCount += 1;
    const pool = danmakuPool.value;
    const index = pool.findIndex((item) => item.timeSec > created.timeSec);
    if (index < 0) {
      pool.push(created);
    } else {
      pool.splice(index, 0, created);
      if (index <= poolCursor) poolCursor += 1;
    }
    // 自己发的弹幕立即上屏，观者侧开关同步打开
    danmakuOn.value = true;
    spawn(created);
  } finally {
    sendingDanmaku.value = false;
  }
}

onMounted(() => {
  void load();
  window.addEventListener('resize', measureLayer);
});

onBeforeUnmount(() => {
  stopProgressTimer();
  void reportProgress();
  window.removeEventListener('resize', measureLayer);
});

// 同一组件内切换视频只有路由参数变化，需要整体重载
watch(videoId, () => {
  descExpanded.value = false;
  comments.value = [];
  commentPage = 1;
  commentTotal.value = 0;
  video.value = null;
  void load();
});
</script>

<template>
  <div class="video-detail-page">
    <div class="inner">
      <div class="breadcrumb">
        <a @click="router.push({ name: 'videos' })">视频</a>
        <span class="sep">/</span>
        <span class="current ellipsis-1">{{ video?.title ?? '视频详情' }}</span>
      </div>

      <StateLoading v-if="loading" :rows="8" />
      <StateError v-else-if="error" :description="error" @retry="load" />

      <template v-else-if="video">
        <section class="player-card">
          <div ref="layerRef" class="player-shell">
            <video
              ref="playerRef"
              class="player"
              :src="video.videoUrl"
              controls
              playsinline
              @loadedmetadata="onLoadedMetadata"
              @timeupdate="onTimeUpdate"
              @seeked="onSeeked"
              @play="onPlay"
              @pause="onPause"
            />
            <div v-if="danmakuVisible" class="danmaku-layer">
              <span
                v-for="item in liveDanmaku"
                :key="item.key"
                class="danmaku-item"
                :class="item.mode === DANMAKU_MODE_SCROLL ? 'scroll' : item.mode === DANMAKU_MODE_TOP ? 'top' : 'bottom'"
                :style="{
                  color: item.color,
                  '--danmaku-track': item.track,
                  '--danmaku-duration': `${item.duration}s`,
                  '--danmaku-width': `${layerWidth}px`,
                }"
                @animationend="removeLive(item.key)"
              >
                {{ item.content }}
              </span>
            </div>
          </div>

          <div class="danmaku-bar">
            <el-input
              v-model="danmakuInput"
              class="danmaku-input"
              size="small"
              maxlength="100"
              :disabled="!video.danmakuEnabled"
              placeholder="发条弹幕，回车发送"
              @keyup.enter="sendDanmaku"
            />
            <el-select
              v-model="danmakuMode"
              class="danmaku-mode"
              size="small"
              :disabled="!video.danmakuEnabled"
            >
              <el-option label="滚动" :value="DANMAKU_MODE_SCROLL" />
              <el-option label="顶部" :value="DANMAKU_MODE_TOP" />
              <el-option label="底部" :value="DANMAKU_MODE_BOTTOM" />
            </el-select>
            <el-button
              type="primary"
              size="small"
              :loading="sendingDanmaku"
              :disabled="!video.danmakuEnabled"
              @click="sendDanmaku"
            >
              发送
            </el-button>
            <div class="danmaku-switch">
              <span>弹幕</span>
              <el-switch v-model="danmakuOn" size="small" :disabled="!video.danmakuEnabled" />
            </div>
          </div>

          <p v-if="!video.danmakuEnabled" class="player-hint">UP 主已关闭该视频的弹幕展示与发送</p>
          <p v-else-if="!isPlayable" class="player-hint">草稿与已下架视频仅你可见，播放与弹幕不会上报统计</p>
        </section>

        <section class="info-card">
          <h1 class="video-title">{{ video.title }}</h1>
          <div class="info-meta">
            <span>{{ formatCount(video.playCount) }} 播放</span>
            <span class="dot">·</span>
            <span>{{ formatCount(video.danmakuCount) }} 弹幕</span>
            <span class="dot">·</span>
            <span>{{ formatCount(video.likeCount) }} 点赞</span>
            <span class="dot">·</span>
            <span>{{ formatCount(video.favoriteCount) }} 收藏</span>
            <span class="dot">·</span>
            <span class="num">{{ formatDuration(video.durationSeconds) }}</span>
            <template v-if="video.publishedAt">
              <span class="dot">·</span>
              <span>{{ formatDateTime(video.publishedAt) }}</span>
            </template>
          </div>

          <div class="author-row">
            <UserAvatar :name="video.authorName" :avatar="video.authorAvatar" :size="40" brand />
            <div class="author-main">
              <span class="author-name">{{ video.authorName || '未知作者' }}</span>
              <span class="author-hint">{{ isAuthor ? '这是你的稿件' : '视频作者' }}</span>
            </div>
          </div>

          <template v-if="video.description">
            <p class="desc" :class="{ collapsed: !descExpanded }">{{ video.description }}</p>
            <button
              v-if="(video.description?.length ?? 0) > 120"
              type="button"
              class="link-btn"
              @click="descExpanded = !descExpanded"
            >
              {{ descExpanded ? '收起简介' : '展开简介' }}
            </button>
          </template>

          <div v-if="video.tags.length" class="tag-row">
            <span v-for="tag in video.tags" :key="tag" class="chip">#{{ tag }}</span>
          </div>

          <div class="action-row">
            <button
              type="button"
              class="action-btn"
              :class="{ active: video.liked }"
              :disabled="actionLoading"
              @click="handleLike"
            >
              <el-icon><Pointer /></el-icon>
              <span>{{ video.likeCount ? formatCount(video.likeCount) : '点赞' }}</span>
            </button>
            <button
              type="button"
              class="action-btn"
              :class="{ active: video.favorited }"
              :disabled="actionLoading"
              @click="handleFavorite"
            >
              <el-icon><Star /></el-icon>
              <span>{{ video.favorited ? '已收藏' : '收藏' }}</span>
            </button>
            <button type="button" class="action-btn" @click="share">
              <el-icon><Share /></el-icon>
              <span>分享</span>
            </button>
            <button v-if="isAuthor" type="button" class="action-btn" @click="toggleVideoDanmaku">
              <el-icon><Coin /></el-icon>
              <span>{{ video.danmakuEnabled ? '关闭弹幕' : '开启弹幕' }}</span>
            </button>
            <button v-if="isAuthor" type="button" class="action-btn" @click="editVideo">
              <el-icon><EditPen /></el-icon>
              <span>编辑稿件</span>
            </button>
            <button v-if="isAuthor" type="button" class="action-btn danger" @click="removeVideo">
              <el-icon><Delete /></el-icon>
              <span>删除</span>
            </button>
            <button
              v-if="!isAuthor"
              type="button"
              class="action-btn plain"
              @click="openReport({ type: 'video', id: video.id, title: video.title })"
            >
              <el-icon><WarnTriangleFilled /></el-icon>
              <span>举报</span>
            </button>
          </div>
        </section>

        <section class="comment-card">
          <div class="comment-head">
            <h2>评论</h2>
            <span class="count">{{ commentTotal }}</span>
          </div>
          <CommentList
            :comments="comments"
            :can-top="isAuthor"
            @add="handleCommentAdd"
            @remove="handleCommentRemove"
            @like="handleCommentLike"
            @top="handleCommentTop"
            @report="handleCommentReport"
          />
          <div v-if="comments.length < commentTotal" class="comment-more">
            <el-button size="small" :loading="commentLoading" @click="loadComments(false)">
              加载更多评论
            </el-button>
          </div>
        </section>

        <ReportDialog
          v-model="reportVisible"
          :target-type="reportTarget.type"
          :target-id="reportTarget.id"
          :target-title="reportTarget.title"
        />
      </template>
    </div>
  </div>
</template>

<style scoped>
.video-detail-page {
  height: 100%;
  overflow: auto;
  background: var(--bg-app);
}

.inner {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 1000px;
  margin: 0 auto;
  padding: 18px 24px 32px;
}

.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-secondary);
}

.breadcrumb a {
  cursor: pointer;
  transition: color 0.15s ease;
}

.breadcrumb a:hover {
  color: var(--el-color-primary);
}

.breadcrumb .sep {
  opacity: 0.5;
}

.breadcrumb .current {
  max-width: 420px;
  color: var(--text-primary);
  font-weight: 500;
}

.player-card,
.info-card,
.comment-card {
  padding: 16px 20px;
  border: 1px solid var(--border-line);
  border-radius: 10px;
  background: var(--bg-panel);
}

.player-card {
  padding: 0;
  overflow: hidden;
}

.player-shell {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #000;
}

.player {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.danmaku-layer {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.danmaku-item {
  position: absolute;
  font-size: 15px;
  font-weight: 500;
  line-height: 1.4;
  white-space: nowrap;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.85);
  will-change: transform;
}

/* 滚动弹幕从右边界进入，横穿整层后移出左侧 */
.danmaku-item.scroll {
  left: 100%;
  top: calc(10px + var(--danmaku-track) * 32px);
  animation: danmaku-scroll var(--danmaku-duration) linear forwards;
}

.danmaku-item.top {
  left: 50%;
  top: calc(10px + var(--danmaku-track) * 32px);
  transform: translateX(-50%);
  animation: danmaku-fade var(--danmaku-duration) linear forwards;
}

.danmaku-item.bottom {
  left: 50%;
  bottom: calc(10px + var(--danmaku-track) * 32px);
  transform: translateX(-50%);
  animation: danmaku-fade var(--danmaku-duration) linear forwards;
}

@keyframes danmaku-scroll {
  from {
    transform: translateX(0);
  }

  to {
    transform: translateX(calc(-100% - var(--danmaku-width)));
  }
}

@keyframes danmaku-fade {
  0%,
  85% {
    opacity: 1;
  }

  100% {
    opacity: 0;
  }
}

.danmaku-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--border-subtle);
}

.danmaku-input {
  flex: 1;
}

.danmaku-mode {
  width: 82px;
  flex: none;
}

.danmaku-switch {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
  font-size: 12px;
  color: var(--text-secondary);
}

.player-hint {
  margin: 0;
  padding: 6px 12px 10px;
  font-size: 12px;
  color: var(--text-secondary);
}

.video-title {
  margin: 0;
  font-size: 19px;
  font-weight: 700;
  line-height: 1.4;
  color: var(--text-primary);
}

.info-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
  font-size: 12px;
  color: var(--text-secondary);
}

.info-meta .dot {
  opacity: 0.5;
}

.num {
  font-variant-numeric: tabular-nums;
}

.author-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 14px;
}

.author-main {
  display: flex;
  flex-direction: column;
}

.author-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.author-hint {
  font-size: 11px;
  color: var(--text-secondary);
}

.desc {
  margin: 14px 0 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-regular);
  white-space: pre-wrap;
  word-break: break-word;
}

.desc.collapsed {
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
}

.link-btn {
  margin-top: 6px;
  padding: 0;
  border: none;
  background: transparent;
  font-size: 12px;
  color: var(--el-color-primary);
  cursor: pointer;
}

.tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}

.chip {
  font-size: 12px;
  color: var(--el-color-primary);
}

.action-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid var(--border-subtle);
}

.action-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 18px;
  border-radius: 20px;
  border: 1px solid var(--border-line);
  background: var(--bg-panel);
  color: var(--text-primary);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.action-btn:hover:not(:disabled) {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

.action-btn.active {
  background: var(--el-color-primary);
  border-color: var(--el-color-primary);
  color: #fff;
}

.action-btn:disabled {
  cursor: default;
  opacity: 0.7;
}

.action-btn.danger:hover:not(:disabled) {
  border-color: var(--el-color-danger);
  color: var(--el-color-danger);
}

.action-btn.plain {
  color: var(--text-secondary);
}

.action-btn.plain:hover {
  border-color: var(--el-color-danger);
  color: var(--el-color-danger);
}

.comment-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 4px;
}

.comment-head h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.comment-head .count {
  font-size: 12px;
  color: var(--text-secondary);
}

.comment-more {
  display: flex;
  justify-content: center;
  padding-top: 10px;
}
</style>
