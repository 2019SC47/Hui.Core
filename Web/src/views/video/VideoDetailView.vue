<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { Star, VideoPlay } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import ArtDanmakuPlayer from '@/components/ArtDanmakuPlayer.vue';
import MentionInput from '@/components/MentionInput.vue';
import MentionText from '@/components/MentionText.vue';
import { reportRecommendEvents } from '@/api/modules/activity';
import {
  addComment,
  addPlay,
  getComments,
  getVideo,
  getVideos,
  saveProgress,
  toggleFavorite as apiToggleFavorite,
  toggleLike as apiToggleLike,
} from '@/api/modules/video';
import { follow, getFollowState, unfollow } from '@/api/modules/social';
import { useAuthStore } from '@/stores/auth';
import { DEFAULT_AVATAR } from '@/constants/avatar';
import { formatCount, formatDuration, formatRelativeTime } from '@/utils/format';
import {
  MEDIA_AUTO_RETRY_DELAY_MS,
  resolveResumeSeconds,
  shouldAutoRetryPlayback,
} from '@/utils/mediaPlayback';
import type { VideoCommentDto, VideoDetailDto, VideoDto } from '@/types/video';
import type { MentionInput as MentionInputDto } from '@/types/mention';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const video = ref<VideoDetailDto | null>(null);
const relatedList = ref<VideoDto[]>([]);
const liked = ref(false);
const favorited = ref(false);
const isFollowingAuthor = ref(false);
const followLoading = ref(false);
const comments = ref<VideoCommentDto[]>([]);
const commentContent = ref('');
const commentMentions = ref<MentionInputDto[]>([]);
const submitting = ref(false);
const loading = ref(true);
const error = ref(false);
const playbackFailed = ref(false);
const playbackKey = ref(0);
const playbackPosition = ref(0);

let lastProgressSecond = -1;
let playbackAttempt = 0;
let playbackRetryTimer = 0;

const playbackStartSeconds = computed(() => {
  if (playbackPosition.value >= 1) return playbackPosition.value;
  return resolveResumeSeconds(video.value?.progressSeconds, video.value?.durationSeconds ?? 0) ?? 0;
});

function goToSpace(userId?: string) {
  if (userId) {
    router.push(`/space/${userId}`);
  }
}

async function checkFollowState(authorId?: string) {
  if (!auth.isLogin || !authorId || authorId === auth.userId) {
    isFollowingAuthor.value = false;
    return;
  }
  try {
    const res = await getFollowState(authorId);
    isFollowingAuthor.value = res.isFollowing;
  } catch {
    isFollowingAuthor.value = false;
  }
}

async function handleToggleFollow() {
  if (!auth.isLogin) {
    ElMessage.warning('请先登录');
    router.push({ path: '/login', query: { redirect: route.fullPath } });
    return;
  }
  if (!video.value?.authorId || followLoading.value) return;
  followLoading.value = true;
  try {
    if (isFollowingAuthor.value) {
      await unfollow(video.value.authorId);
      isFollowingAuthor.value = false;
      ElMessage.success('已取消关注');
    } else {
      await follow(video.value.authorId);
      isFollowingAuthor.value = true;
      ElMessage.success('关注成功');
    }
  } catch {
    ElMessage.error('操作失败');
  } finally {
    followLoading.value = false;
  }
}

async function loadData() {
  const paramId = String(route.params.id || '');
  if (!paramId) {
    video.value = null;
    loading.value = false;
    return;
  }

  loading.value = true;
  error.value = false;
  playbackFailed.value = false;
  playbackPosition.value = 0;
  playbackAttempt = 0;
  window.clearTimeout(playbackRetryTimer);
  try {
    const data = await getVideo(paramId);
    video.value = data;
    liked.value = data.liked;
    favorited.value = data.favorited;
    lastProgressSecond = -1;

    void checkFollowState(data.authorId);

    // 上报播放与浏览事件
    void addPlay(data.id);
    void reportRecommendEvents([{ contentType: 'video', contentId: data.id, eventType: 'view' }]);

    // 读取真实评论
    try {
      const commentRes = await getComments(data.id, { pageIndex: 1, pageSize: 50 });
      comments.value = commentRes.items || [];
    } catch {
      comments.value = [];
    }

    // 读取同分类真实推荐视频
    try {
      const relatedRes = await getVideos({
        categoryId: data.categoryId || undefined,
        pageSize: 6,
      });
      relatedList.value = (relatedRes.items || []).filter((v) => v.id !== data.id).slice(0, 5);
    } catch {
      relatedList.value = [];
    }
  } catch {
    video.value = null;
    error.value = true;
  } finally {
    loading.value = false;
  }
}

async function toggleLike() {
  if (!video.value) return;
  if (!auth.isLogin) {
    ElMessage.warning('请先登录');
    router.push({ path: '/login', query: { redirect: route.fullPath } });
    return;
  }
  try {
    const res = await apiToggleLike(video.value.id);
    liked.value = res.active;
    video.value.likeCount = res.count;
    ElMessage.success(res.active ? '点赞成功' : '已取消点赞');
  } catch {
    ElMessage.error('操作失败');
  }
}

async function toggleFavorite() {
  if (!auth.isLogin) {
    ElMessage.warning('请先登录');
    router.push({ path: '/login', query: { redirect: route.fullPath } });
    return;
  }
  if (!video.value) return;

  try {
    const res = await apiToggleFavorite(video.value.id);
    favorited.value = res.active;
    video.value.favoriteCount = res.count;
    ElMessage.success(res.active ? '收藏成功' : '已取消收藏');
  } catch {
    ElMessage.error('操作失败');
  }
}

async function submitComment() {
  const text = commentContent.value.trim();
  if (!text || submitting.value || !video.value) return;

  if (!auth.isLogin) {
    ElMessage.warning('请先登录');
    router.push({ path: '/login', query: { redirect: route.fullPath } });
    return;
  }

  submitting.value = true;
  try {
    const newComment = await addComment(video.value.id, { content: text, mentions: commentMentions.value });
    comments.value.unshift(newComment);
    commentContent.value = '';
    commentMentions.value = [];
    ElMessage.success('评论已发布');
  } catch {
    ElMessage.error('发布失败');
  } finally {
    submitting.value = false;
  }
}

function rememberPlaybackPosition(positionSeconds: number) {
  if (Number.isFinite(positionSeconds) && positionSeconds > 0) {
    playbackPosition.value = positionSeconds;
  }
}

function onPlaybackError(positionSeconds: number) {
  if (!video.value?.videoUrl) return;
  rememberPlaybackPosition(positionSeconds);
  if (shouldAutoRetryPlayback(playbackAttempt, playbackPosition.value)) {
    playbackAttempt += 1;
    window.clearTimeout(playbackRetryTimer);
    playbackRetryTimer = window.setTimeout(() => {
      playbackKey.value += 1;
    }, MEDIA_AUTO_RETRY_DELAY_MS);
    return;
  }
  playbackFailed.value = true;
}

function onPlaybackPlaying() {
  window.clearTimeout(playbackRetryTimer);
  playbackFailed.value = false;
}

function retryPlayback() {
  window.clearTimeout(playbackRetryTimer);
  playbackAttempt = 1;
  playbackFailed.value = false;
  playbackKey.value += 1;
}

function handleProgress(currentTime: number, duration: number) {
  if (!auth.isLogin || !video.value) return;
  const second = Math.floor(currentTime);
  if (second === lastProgressSecond || second % 10 !== 0) return;
  if (!Number.isFinite(duration) || duration <= 0) return;
  lastProgressSecond = second;
  void saveProgress(video.value.id, {
    seconds: second,
    durationSeconds: Math.floor(duration),
  });
}

watch(() => route.params.id, () => void loadData());
onMounted(() => void loadData());
onBeforeUnmount(() => window.clearTimeout(playbackRetryTimer));
</script>

<template>
  <PageContainer>
    <StateLoading v-if="loading" :rows="5" />
    <StateError v-else-if="error" message="视频加载失败或不存在" @retry="loadData" />
    <StateEmpty v-else-if="!video" description="视频不存在或已被删除" />

    <div v-else class="video-layout">
      <!-- 左侧主栏：播放器、信息、评论 -->
      <main class="video-main-col">
        <!-- 播放器区域 -->
        <div v-if="video.videoUrl" class="player-wrapper">
          <ArtDanmakuPlayer
            :key="playbackKey"
            :url="video.videoUrl"
            :poster="video.cover || ''"
            :video-id="video.id"
            :initial-time="playbackStartSeconds"
            @play="onPlaybackPlaying"
            @error="onPlaybackError"
            @timeupdate="handleProgress"
            @danmaku-sent="video.danmakuCount++"
          />
          <div v-if="playbackFailed" class="player-error-mask">
            <p class="player-error-text">暂时无法播放，请检查网络后重试</p>
            <button type="button" class="player-retry-btn" @click="retryPlayback">重新播放</button>
            <p v-if="playbackPosition >= 1" class="player-error-hint">
              将从 {{ formatDuration(playbackPosition) }} 继续播放
            </p>
          </div>
        </div>
        <section v-else class="player-shell" :style="video.cover ? { backgroundImage: `url(${video.cover})` } : {}">
          <div class="player-mask">
            <el-icon :size="52"><VideoPlay /></el-icon>
            <p class="player-tip">暂无播放源，作者未上传视频文件</p>
          </div>
        </section>

        <!-- 视频主体信息 -->
        <section class="video-card">
          <h1 class="video-title">{{ video.title }}</h1>
          <div class="video-meta">
            <button type="button" class="author-link" @click="goToSpace(video.authorId)">
              {{ video.authorName || '创作者' }}
            </button>
            <span v-if="video.publishedAt">{{ video.publishedAt.slice(0, 10) }}</span>
            <span>{{ formatCount(video.playCount) }} 播放</span>
            <span>{{ formatCount(video.danmakuCount) }} 弹幕</span>
          </div>

          <div class="video-actions">
            <button type="button" class="action-btn" :class="{ active: liked }" @click="toggleLike">
              👍 点赞 {{ formatCount(video.likeCount) }}
            </button>
            <button type="button" class="action-btn" :class="{ active: favorited }" @click="toggleFavorite">
              <el-icon :size="14"><Star /></el-icon>
              {{ favorited ? '已收藏' : '收藏' }} {{ formatCount(video.favoriteCount) }}
            </button>
          </div>

          <p v-if="video.description" class="video-desc">{{ video.description }}</p>
          <div v-if="video.tags && video.tags.length" class="video-tags">
            <span v-for="tag in video.tags" :key="tag" class="tag-chip">{{ tag }}</span>
          </div>
        </section>

        <!-- 评论区域 -->
        <section class="comment-card">
          <h2 class="card-title">评论（{{ comments.length }}）</h2>
          <div class="comment-editor">
            <MentionInput
              v-model="commentContent"
              v-model:mentions="commentMentions"
              type="textarea"
              :rows="3"
              :maxlength="300"
              placeholder="发一条友善的评论吧..."
            />
            <div class="editor-actions">
              <el-button
                type="primary"
                size="small"
                :disabled="!commentContent.trim()"
                :loading="submitting"
                @click="submitComment"
              >
                发布评论
              </el-button>
            </div>
          </div>

          <StateEmpty v-if="!comments.length" description="还没有人评论，快来抢沙发吧" />
          <ul v-else class="comment-list">
            <li v-for="comment in comments" :key="comment.id" class="comment-item">
              <div
                class="comment-avatar-wrap"
                :class="{ clickable: !!comment.userId }"
                @click="goToSpace(comment.userId)"
              >
                <img
                  v-if="comment.authorAvatar"
                  :src="comment.authorAvatar"
                  :alt="comment.authorName || '用户'"
                  class="comment-avatar"
                  @error="($event.target as HTMLImageElement).src = DEFAULT_AVATAR"
                />
                <span v-else class="comment-avatar-placeholder">
                  {{ (comment.authorName || 'U').slice(0, 1).toUpperCase() }}
                </span>
              </div>
              <div class="comment-body">
                <div class="comment-head">
                  <span
                    class="comment-author"
                    :class="{ clickable: !!comment.userId }"
                    @click="goToSpace(comment.userId)"
                  >
                    {{ comment.authorName || '用户' }}
                  </span>
                  <span class="comment-time">{{ formatRelativeTime(comment.createdAt) }}</span>
                </div>
                <p class="comment-content">
                  <MentionText :content="comment.content" :mentions="comment.mentions" @click-mention="goToSpace" />
                </p>
              </div>
            </li>
          </ul>
        </section>
      </main>

      <!-- 右侧侧边栏：作者卡片与相关视频 -->
      <aside class="video-side-col">
        <!-- UP 主卡片 -->
        <section class="author-card">
          <div class="author-profile" @click="goToSpace(video.authorId)">
            <img
              :src="video.authorAvatar || DEFAULT_AVATAR"
              :alt="video.authorName || 'UP主'"
              class="author-avatar"
              @error="($event.target as HTMLImageElement).src = DEFAULT_AVATAR"
            />
            <div class="author-info">
              <span class="author-name" :title="video.authorName || '创作者'">{{ video.authorName || '创作者' }}</span>
              <span class="author-sub">UP 主</span>
            </div>
          </div>
          <button
            v-if="video.authorId && video.authorId !== auth.userId"
            type="button"
            class="follow-btn"
            :class="{ active: isFollowingAuthor }"
            :disabled="followLoading"
            @click="handleToggleFollow"
          >
            {{ isFollowingAuthor ? '已关注' : '+ 关注' }}
          </button>
        </section>

        <!-- 相关推荐 -->
        <section v-if="relatedList.length" class="related-card">
          <h3 class="side-card-title">相关推荐</h3>
          <div class="related-list">
            <div
              v-for="item in relatedList"
              :key="item.id"
              class="related-item"
              role="button"
              tabindex="0"
              @click="router.push(`/video/${item.id}`)"
              @keydown.enter="router.push(`/video/${item.id}`)"
            >
              <div class="related-cover">
                <img
                  v-if="item.cover"
                  :src="item.cover"
                  :alt="item.title"
                  loading="lazy"
                  @error="($event.target as HTMLElement).style.display = 'none'"
                />
                <span v-else class="thumb-placeholder">🎬</span>
                <span class="thumb-duration">{{ formatDuration(item.durationSeconds) }}</span>
              </div>
              <div class="related-meta">
                <h4 class="related-title ellipsis-2" :title="item.title">{{ item.title }}</h4>
                <span class="related-author ellipsis-1">{{ item.authorName || '创作者' }}</span>
                <span class="related-stats">{{ formatCount(item.playCount) }} 播放 · {{ formatCount(item.danmakuCount) }} 弹幕</span>
              </div>
            </div>
          </div>
        </section>
      </aside>
    </div>
  </PageContainer>
</template>

<style scoped>
.video-layout {
  display: flex;
  gap: 24px;
  align-items: flex-start;
}

.video-main-col {
  flex: 1;
  min-width: 0;
}

.video-side-col {
  width: 340px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.player-wrapper {
  position: relative;
  aspect-ratio: 16 / 9;
  border-radius: 12px;
  overflow: hidden;
  background: #000;
}

.player-error-mask {
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 24px;
  background: rgba(0, 0, 0, 0.72);
  color: #fff;
  text-align: center;
}

.player-error-text {
  margin: 0;
  font-size: 14px;
}

.player-error-hint {
  margin: 0;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.75);
}

.player-retry-btn {
  padding: 7px 22px;
  border: 1px solid var(--el-color-primary);
  border-radius: 999px;
  background: var(--el-color-primary);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.15s ease;
}

.player-retry-btn:hover {
  opacity: 0.88;
}

.player-shell {
  position: relative;
  aspect-ratio: 16 / 9;
  border-radius: 12px;
  overflow: hidden;
  background-size: cover;
  background-position: center;
  background-color: var(--el-fill-color-dark);
}

.player-mask {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: rgba(0, 0, 0, 0.65);
  color: #fff;
}

.player-tip {
  margin: 0;
  font-size: 14px;
  opacity: 0.85;
}

.video-card {
  margin-top: 18px;
  padding: 20px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
}

.video-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
}

.video-meta {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 10px;
  font-size: 13px;
  color: var(--text-secondary);
}

.author-link {
  background: transparent;
  border: none;
  padding: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--el-color-primary);
  cursor: pointer;
}

.author-link:hover {
  text-decoration: underline;
}

.clickable {
  cursor: pointer;
}

.video-actions {
  display: flex;
  gap: 12px;
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid var(--el-border-color-lighter);
}

.action-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 18px;
  border: 1px solid var(--el-border-color);
  border-radius: 999px;
  background: var(--bg-card);
  font-size: 13px;
  color: var(--text-regular);
  cursor: pointer;
  transition: all 0.15s ease;
}

.action-btn:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

.action-btn.active {
  background: var(--el-color-primary-light-9);
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
  font-weight: 600;
}

.video-desc {
  margin: 14px 0 0;
  font-size: 14px;
  line-height: 1.7;
  color: var(--text-regular);
  white-space: pre-wrap;
}

.video-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
}

.tag-chip {
  padding: 3px 10px;
  border-radius: 4px;
  background: var(--el-fill-color-light);
  font-size: 12px;
  color: var(--text-secondary);
}

.comment-card {
  margin-top: 18px;
  padding: 20px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
}

.card-title {
  margin: 0 0 14px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.comment-editor {
  margin-bottom: 20px;
}

.editor-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
}

.comment-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.comment-item {
  display: flex;
  gap: 14px;
  padding: 14px 0;
  border-top: 1px solid var(--el-border-color-lighter);
}

.comment-avatar-wrap {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  overflow: hidden;
  flex-shrink: 0;
}

.comment-avatar {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.comment-avatar-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--el-color-primary-light-8);
  color: var(--el-color-primary);
  font-weight: 700;
  font-size: 16px;
}

.comment-body {
  flex: 1;
  min-width: 0;
}

.comment-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.comment-author {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.comment-time {
  font-size: 12px;
  color: var(--text-secondary);
}

.comment-content {
  margin: 6px 0 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--text-regular);
  word-break: break-all;
}

/* 侧边栏样式 */
.author-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 20px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
}

.author-profile {
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  min-width: 0;
}

.author-avatar {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}

.author-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.author-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.author-sub {
  font-size: 11px;
  color: var(--text-secondary);
}

.follow-btn {
  padding: 6px 16px;
  border-radius: 999px;
  border: 1px solid var(--el-color-primary);
  background: var(--el-color-primary);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}

.follow-btn:hover {
  opacity: 0.9;
}

.follow-btn.active {
  background: var(--el-fill-color);
  border-color: var(--el-border-color);
  color: var(--text-secondary);
}

.related-card {
  padding: 16px 20px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
}

.side-card-title {
  margin: 0 0 14px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.related-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.related-item {
  display: flex;
  gap: 10px;
  cursor: pointer;
  border-radius: 6px;
  padding: 4px;
  transition: background 0.15s ease;
  outline: none;
}

.related-item:hover,
.related-item:focus-visible {
  background: var(--el-fill-color-light);
}

.related-cover {
  position: relative;
  width: 120px;
  height: 75px;
  border-radius: 6px;
  overflow: hidden;
  background: var(--el-fill-color);
  flex-shrink: 0;
}

.related-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.thumb-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
}

.thumb-duration {
  position: absolute;
  right: 4px;
  bottom: 4px;
  background: rgba(0, 0, 0, 0.7);
  color: #fff;
  font-size: 10px;
  padding: 1px 4px;
  border-radius: 2px;
}

.related-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.related-title {
  margin: 0;
  font-size: 13px;
  font-weight: 500;
  line-height: 1.4;
  color: var(--text-primary);
}

.related-author {
  margin: 4px 0 0;
  font-size: 11px;
  color: var(--text-secondary);
}

.related-stats {
  margin: 2px 0 0;
  font-size: 11px;
  color: var(--text-secondary);
}

@media (max-width: 1024px) {
  .video-layout {
    flex-direction: column;
  }
  .video-side-col {
    width: 100%;
  }
}
</style>
