<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { Star, VideoPlay } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import VideoCard from '@/components/VideoCard.vue';
import ArtDanmakuPlayer from '@/components/ArtDanmakuPlayer.vue';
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
import { useAuthStore } from '@/stores/auth';
import { formatCount, formatRelativeTime } from '@/utils/format';
import type { VideoCommentDto, VideoDetailDto, VideoDto } from '@/types/video';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const video = ref<VideoDetailDto | null>(null);
const relatedList = ref<VideoDto[]>([]);
const liked = ref(false);
const favorited = ref(false);
const comments = ref<VideoCommentDto[]>([]);
const commentContent = ref('');
const submitting = ref(false);
const loading = ref(true);
const error = ref(false);
const progressSeconds = ref(0);

let lastProgressSecond = -1;

function goToSpace(userId?: string) {
  if (userId) {
    router.push(`/space/${userId}`);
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
  try {
    const data = await getVideo(paramId);
    video.value = data;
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
      relatedList.value = (relatedRes.items || []).filter((v) => v.id !== data.id).slice(0, 4);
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
    const newComment = await addComment(video.value.id, { content: text });
    comments.value.unshift(newComment);
    commentContent.value = '';
    ElMessage.success('评论已发布');
  } catch {
    ElMessage.error('发布失败');
  } finally {
    submitting.value = false;
  }
}

function handleProgress(currentTime: number, duration: number) {
  if (!auth.isLogin || !video.value) return;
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
    <StateLoading v-if="loading" :rows="5" />
    <StateError v-else-if="error" message="视频加载失败或不存在" @retry="loadData" />
    <StateEmpty v-else-if="!video" description="视频不存在或已被删除" />

    <template v-else>
      <!-- 播放器区域 -->
      <div v-if="video.videoUrl" class="player-wrapper">
        <ArtDanmakuPlayer
          :url="video.videoUrl"
          :poster="video.cover || ''"
          :video-id="video.id"
          :initial-time="progressSeconds"
          @timeupdate="handleProgress"
          @danmaku-sent="video.danmakuCount++"
        />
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
          <span class="up clickable" @click="goToSpace(video.authorId)">{{ video.authorName || '创作者' }}</span>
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
          <el-input
            v-model="commentContent"
            type="textarea"
            :rows="3"
            maxlength="300"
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
              <p class="comment-content">{{ comment.content }}</p>
            </div>
          </li>
        </ul>
      </section>

      <!-- 相关视频推荐（仅在有真实内容时展示） -->
      <section v-if="relatedList.length" class="related-card">
        <h2 class="card-title">相关视频</h2>
        <div class="related-grid">
          <VideoCard v-for="item in relatedList" :key="item.id" :video="item" />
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

.video-meta .up {
  color: var(--el-color-primary);
  font-weight: 600;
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

.related-card {
  margin-top: 24px;
}

.related-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 16px;
}
</style>
