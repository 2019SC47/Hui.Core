<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { Star, VideoPlay } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import VideoCard from '@/components/VideoCard.vue';
import ArtDanmakuPlayer from '@/components/ArtDanmakuPlayer.vue';
import { reportRecommendEvents } from '@/api/modules/activity';
import {
  addComment,
  addPlay,
  getComments,
  getVideo,
  saveProgress,
  toggleFavorite as apiToggleFavorite,
  toggleLike as apiToggleLike,
} from '@/api/modules/video';
import { findVideoDetail, relatedVideos, videoComments } from '@/mock/media';
import { useAuthStore } from '@/stores/auth';
import { formatCount, formatRelativeTime } from '@/utils/format';
import type { VideoCommentDto, VideoDetailDto } from '@/types/video';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

interface UIVideo {
  id: string;
  title: string;
  cover: string;
  videoUrl?: string;
  up: string;
  publishDate: string;
  playCount: number;
  danmakuCount: number;
  likeCount: number;
  desc: string;
  tags: string[];
}

interface UIComment {
  id: string;
  author: string;
  content: string;
  createdAt: string;
}

const isRealApi = ref(false);
const video = ref<UIVideo | null>(null);
const liked = ref(false);
const favorited = ref(false);
const comments = ref<UIComment[]>([]);
const commentContent = ref('');
const submitting = ref(false);
const loading = ref(false);
const demoPlaying = ref(false);
const progressSeconds = ref(0);
let lastProgressSecond = -1;

const related = computed(() => {
  const numId = Number(route.params.id);
  return Number.isFinite(numId) ? relatedVideos('knowledge', numId) : relatedVideos('knowledge', 101);
});

function initMock(idNum: number) {
  isRealApi.value = false;
  const mock = findVideoDetail(idNum);
  if (!mock) {
    video.value = null;
    return;
  }
  video.value = {
    id: String(mock.id),
    title: mock.title,
    cover: mock.cover,
    videoUrl: '',
    up: mock.up,
    publishDate: mock.publishDate,
    playCount: mock.playCount,
    danmakuCount: mock.danmakuCount,
    likeCount: mock.likeCount,
    desc: mock.desc,
    tags: mock.tags,
  };
  comments.value = videoComments.map((c) => ({
    id: String(c.id),
    author: c.author,
    content: c.content,
    createdAt: c.createdAt,
  }));
}

async function loadData() {
  const paramId = String(route.params.id || '');
  if (!paramId) return;

  const isGuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(paramId);
  if (!isGuid) {
    initMock(Number(paramId) || 101);
    return;
  }

  loading.value = true;
  try {
    const data: VideoDetailDto = await getVideo(paramId);
    isRealApi.value = true;
    video.value = {
      id: data.id,
      title: data.title,
      cover: data.cover || '',
      videoUrl: data.videoUrl,
      up: data.authorName || '创作者',
      publishDate: data.publishedAt ? new Date(data.publishedAt).toLocaleDateString() : '最近',
      playCount: data.playCount,
      danmakuCount: data.danmakuCount,
      likeCount: data.likeCount,
      desc: data.description || '',
      tags: data.tags || [],
    };
    liked.value = data.liked;
    favorited.value = data.favorited;
    progressSeconds.value = data.progressSeconds ?? 0;
    lastProgressSecond = -1;

    // 上报播放与浏览事件
    void addPlay(data.id);
    void reportRecommendEvents([{ contentType: 'video', contentId: data.id, eventType: 'view' }]);

    // 读取真实评论
    try {
      const commentRes = await getComments(data.id, { pageIndex: 1, pageSize: 50 });
      comments.value = commentRes.items.map((c: VideoCommentDto) => ({
        id: c.id,
        author: c.authorName || (c.userId === auth.userId ? (auth.account || '我') : '用户'),
        content: c.content,
        createdAt: c.createdAt,
      }));
    } catch {
      /* ignore comment list error */
    }
  } catch {
    initMock(101);
  } finally {
    loading.value = false;
  }
}

function notifyDemo() {
  ElMessage.info('示例视频，暂无真实播放源');
}

async function toggleLike() {
  if (!video.value) return;
  if (isRealApi.value) {
    if (!auth.isLogin) {
      ElMessage.warning('请先登录');
      return;
    }
    try {
      const res = await apiToggleLike(video.value.id);
      liked.value = res.active;
      video.value.likeCount = res.count;
    } catch {
      ElMessage.error('操作失败');
    }
    return;
  }
  liked.value = !liked.value;
}

async function toggleFavorite() {
  if (!auth.isLogin) {
    ElMessage.warning('请先登录');
    router.push({ path: '/login', query: { redirect: route.fullPath } });
    return;
  }
  if (!video.value) return;

  if (isRealApi.value) {
    try {
      const res = await apiToggleFavorite(video.value.id);
      favorited.value = res.active;
      ElMessage.success(res.active ? '收藏成功' : '已取消收藏');
    } catch {
      ElMessage.error('操作失败');
    }
    return;
  }
  favorited.value = !favorited.value;
}

async function submitComment() {
  const text = commentContent.value.trim();
  if (!text || submitting.value || !video.value) return;

  if (isRealApi.value) {
    if (!auth.isLogin) {
      ElMessage.warning('请先登录');
      return;
    }
    submitting.value = true;
    try {
      const newComment = await addComment(video.value.id, { content: text });
      comments.value.unshift({
        id: newComment.id,
        author: newComment.authorName || auth.account || '我',
        content: newComment.content,
        createdAt: newComment.createdAt,
      });
      commentContent.value = '';
      ElMessage.success('评论已发布');
    } catch {
      ElMessage.error('发布失败');
    } finally {
      submitting.value = false;
    }
    return;
  }

  submitting.value = true;
  comments.value.unshift({
    id: `local-${Date.now()}`,
    author: auth.isLogin ? auth.account || '我' : '我',
    content: text,
    createdAt: new Date().toISOString(),
  });
  commentContent.value = '';
  submitting.value = false;
}

function handleProgress(currentTime: number, duration: number) {
  if (!isRealApi.value || !auth.isLogin || !video.value) return;
  const second = Math.floor(currentTime);
  if (second === lastProgressSecond || second % 10 !== 0) return;
  if (!Number.isFinite(duration) || duration <= 0) return;
  lastProgressSecond = second;
  progressSeconds.value = second;
  void saveProgress(video.value.id, {
    seconds: second,
    durationSeconds: Math.floor(duration),
  });
}

watch(() => route.params.id, () => void loadData());
onMounted(() => void loadData());
</script>

<template>
  <PageContainer>
    <StateEmpty v-if="!video" description="视频不存在" />
    <template v-else>
      <div v-if="video.videoUrl" class="player-wrapper">
        <ArtDanmakuPlayer
          :url="video.videoUrl"
          :poster="video.cover"
          :video-id="isRealApi ? video.id : ''"
          :initial-time="progressSeconds"
          @timeupdate="handleProgress"
          @danmaku-sent="video.danmakuCount++"
        />
      </div>
      <div v-else-if="demoPlaying" class="player-wrapper">
        <ArtDanmakuPlayer
          url="https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4"
          :poster="video.cover"
          :video-id="isRealApi ? video.id : ''"
          :autoplay="true"
          :initial-time="progressSeconds"
          @timeupdate="handleProgress"
          @danmaku-sent="video.danmakuCount++"
        />
      </div>
      <section v-else class="player-shell" :style="{ backgroundImage: `url(${video.cover})` }" @click="demoPlaying = true">
        <div class="player-mask">
          <el-icon :size="52"><VideoPlay /></el-icon>
          <p class="player-tip">点击播放演示视频（支持完整实时弹幕）</p>
        </div>
      </section>

      <section class="video-card">
        <span v-if="!isRealApi" class="demo-tag">示例</span>
        <h1 class="video-title">{{ video.title }}</h1>
        <div class="video-meta">
          <span class="up">{{ video.up }}</span>
          <span>{{ video.publishDate }}</span>
          <span>{{ formatCount(video.playCount) }} 播放</span>
          <span>{{ formatCount(video.danmakuCount) }} 弹幕</span>
        </div>

        <div class="video-actions">
          <button type="button" class="action-btn" :class="{ active: liked }" @click="toggleLike">
            点赞 {{ formatCount(video.likeCount + (!isRealApi && liked ? 1 : 0)) }}
          </button>
          <button type="button" class="action-btn" :class="{ active: favorited }" @click="toggleFavorite">
            <el-icon :size="14"><Star /></el-icon>
            {{ favorited ? '已收藏' : '收藏' }}
          </button>
        </div>

        <p class="video-desc">{{ video.desc }}</p>
        <div v-if="video.tags && video.tags.length" class="video-tags">
          <span v-for="tag in video.tags" :key="tag" class="tag-chip">{{ tag }}</span>
        </div>
      </section>

      <section class="comment-card">
        <h2 class="card-title">评论（{{ comments.length }}）</h2>
        <div class="comment-editor">
          <el-input
            v-model="commentContent"
            type="textarea"
            :rows="3"
            maxlength="300"
            :placeholder="isRealApi ? '发一条友善的评论吧' : '示例评论，仅保存在本地'"
          />
          <div class="editor-actions">
            <el-button type="primary" size="small" :disabled="!commentContent.trim()" :loading="submitting" @click="submitComment">
              发布评论
            </el-button>
          </div>
        </div>
        <ul class="comment-list">
          <li v-for="comment in comments" :key="comment.id" class="comment-item">
            <div class="comment-head">
              <span class="comment-author">{{ comment.author }}</span>
              <span class="comment-time">{{ formatRelativeTime(comment.createdAt) }}</span>
            </div>
            <p class="comment-content">{{ comment.content }}</p>
          </li>
        </ul>
      </section>

      <section class="related-card">
        <h2 class="card-title">相关推荐</h2>
        <div class="related-grid">
          <VideoCard v-for="item in related" :key="item.id" :video="item" />
        </div>
      </section>
    </template>
  </PageContainer>
</template>

<style scoped>
.player-wrapper {
  position: relative;
  aspect-ratio: 16 / 9;
  border-radius: 12px;
  overflow: hidden;
  background: #000;
}

.real-player {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.player-shell {
  position: relative;
  aspect-ratio: 16 / 9;
  border-radius: 12px;
  background-size: cover;
  background-position: center;
  overflow: hidden;
  cursor: pointer;
}

.player-mask {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.35);
  color: #fff;
}

.player-tip {
  margin: 0;
  font-size: 13px;
  opacity: 0.9;
}

.video-card,
.comment-card,
.related-card {
  margin-top: 14px;
  padding: 18px 20px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
}

.demo-tag {
  display: inline-block;
  margin-bottom: 8px;
  padding: 1px 8px;
  border-radius: 4px;
  background: var(--el-fill-color);
  font-size: 11px;
  line-height: 18px;
  color: var(--text-secondary);
}

.video-title {
  margin: 0;
  font-size: 20px;
  line-height: 1.4;
  color: var(--text-primary);
}

.video-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin-top: 10px;
  font-size: 13px;
  color: var(--text-secondary);
}

.up {
  color: var(--el-color-primary);
}

.video-actions {
  display: flex;
  gap: 12px;
  margin-top: 16px;
}

.action-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 18px;
  border: 1px solid var(--el-border-color);
  border-radius: 999px;
  background: var(--bg-card);
  font-size: 13px;
  color: var(--text-regular);
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s, background-color 0.15s;
}

.action-btn:hover {
  border-color: var(--el-color-primary-light-5);
  color: var(--el-color-primary);
}

.action-btn.active {
  background: var(--el-color-primary-light-9);
  border-color: var(--el-color-primary-light-5);
  color: var(--el-color-primary);
  font-weight: 600;
}

.video-desc {
  margin: 16px 0 0;
  font-size: 14px;
  line-height: 1.7;
  color: var(--text-regular);
  white-space: pre-wrap;
}

.video-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}

.tag-chip {
  padding: 1px 8px;
  border-radius: 4px;
  background: var(--el-color-primary-light-9);
  font-size: 11px;
  line-height: 18px;
  color: var(--el-color-primary);
}

.card-title {
  margin: 0 0 12px;
  font-size: 16px;
  color: var(--text-primary);
}

.comment-editor {
  padding-bottom: 12px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.editor-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 10px;
}

.comment-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.comment-item {
  padding: 12px 0;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.comment-item:last-child {
  border-bottom: none;
}

.comment-head {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
}

.comment-author {
  font-size: 13px;
  color: var(--el-color-primary);
}

.comment-time {
  color: var(--text-secondary);
}

.comment-content {
  margin: 6px 0 0;
  font-size: 14px;
  line-height: 1.7;
  color: var(--text-primary);
  white-space: pre-wrap;
  word-break: break-word;
}

.related-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 16px;
}
</style>
