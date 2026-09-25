<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { Star, VideoPlay } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import VideoCard from '@/components/VideoCard.vue';
import { findVideoDetail, relatedVideos, videoComments } from '@/mock/media';
import { useAuthStore } from '@/stores/auth';
import { formatCount, formatRelativeTime } from '@/utils/format';
import type { MediaComment } from '@/types/portal';

/**
 * 视频详情页（M7 mock）：Core 暂无 Video 模块，
 * 视频元数据、评论与互动都来自本地 mock，页面明确标注「示例」。
 */

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const videoId = computed(() => {
  const id = Number(route.params.id);
  return Number.isFinite(id) ? id : 0;
});
const video = computed(() => findVideoDetail(videoId.value));
const related = computed(() => (video.value ? relatedVideos(video.value.categoryId, video.value.id) : []));

const liked = ref(false);
const favorited = ref(false);
const comments = ref<MediaComment[]>([...videoComments]);
const commentContent = ref('');
const submitting = ref(false);

function notifyDemo() {
  ElMessage.info('示例视频，暂无真实播放源');
}

function toggleLike() {
  liked.value = !liked.value;
}

function toggleFavorite() {
  if (!auth.isLogin) {
    ElMessage.warning('请先登录');
    router.push({ path: '/login', query: { redirect: route.fullPath } });
    return;
  }
  favorited.value = !favorited.value;
}

function submitComment() {
  const text = commentContent.value.trim();
  if (!text || submitting.value) return;
  submitting.value = true;
  comments.value.unshift({
    id: `local-${Date.now()}`,
    author: auth.isLogin ? auth.account || '我' : '我',
    parentId: null,
    content: text,
    createdAt: new Date().toISOString(),
  });
  commentContent.value = '';
  submitting.value = false;
}
</script>

<template>
  <PageContainer>
    <StateEmpty v-if="!video" description="视频不存在（示例数据）" />
    <template v-else>
      <section class="player-shell" :style="{ backgroundImage: `url(${video.cover})` }" @click="notifyDemo">
        <div class="player-mask">
          <el-icon :size="52"><VideoPlay /></el-icon>
          <p class="player-tip">示例视频，暂无真实播放源</p>
        </div>
      </section>

      <section class="video-card">
        <span class="demo-tag">示例</span>
        <h1 class="video-title">{{ video.title }}</h1>
        <div class="video-meta">
          <span class="up">{{ video.up }}</span>
          <span>{{ video.publishDate }}</span>
          <span>{{ formatCount(video.playCount) }} 播放</span>
          <span>{{ formatCount(video.danmakuCount) }} 弹幕</span>
        </div>

        <div class="video-actions">
          <button type="button" class="action-btn" :class="{ active: liked }" @click="toggleLike">
            点赞 {{ formatCount(video.likeCount + (liked ? 1 : 0)) }}
          </button>
          <button type="button" class="action-btn" :class="{ active: favorited }" @click="toggleFavorite">
            <el-icon :size="14"><Star /></el-icon>
            收藏
          </button>
        </div>

        <p class="video-desc">{{ video.desc }}</p>
        <div class="video-tags">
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
            placeholder="示例评论，仅保存在本地"
          />
          <div class="editor-actions">
            <el-button type="primary" size="small" :disabled="!commentContent.trim()" @click="submitComment">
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
