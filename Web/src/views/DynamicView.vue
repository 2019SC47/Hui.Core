<script setup lang="ts">
import { ref } from 'vue';
import { ElMessage } from 'element-plus';
import { View } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import { dynamics, recommendUps } from '@/mock/portal';
import type { RecommendUp } from '@/types/portal';

const followed = ref<number[]>([]);

function toggleFollow(up: RecommendUp) {
  if (followed.value.includes(up.id)) {
    followed.value = followed.value.filter((id) => id !== up.id);
    ElMessage.info(`已取消关注 ${up.name}`);
  } else {
    followed.value.push(up.id);
    ElMessage.success(`已关注 ${up.name}`);
  }
}

function formatCount(count: number) {
  return count >= 10000 ? `${(count / 10000).toFixed(1)}万` : String(count);
}
</script>

<template>
  <PageContainer>
    <div class="dynamic-layout">
      <div class="feed-col">
        <h1 class="page-title">动态</h1>
        <div class="feed-card" v-for="item in dynamics" :key="item.id">
          <span class="up-avatar" :style="{ background: item.color }">{{ item.up.slice(0, 1) }}</span>
          <div class="feed-body">
            <div class="feed-head">
              <span class="up-name">{{ item.up }}</span>
              <span class="feed-action">{{ item.action }}</span>
              <span class="feed-time">{{ item.time }}</span>
            </div>
            <p class="feed-content">{{ item.content }}</p>
            <div v-if="item.videoTitle" class="feed-video">
              <img class="video-cover" :src="item.videoCover" :alt="item.videoTitle" />
              <div class="video-info">
                <div class="video-title">{{ item.videoTitle }}</div>
                <div class="video-play">
                  <el-icon :size="14"><View /></el-icon>
                  <span>{{ formatCount(item.playCount ?? 0) }} 播放</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <aside class="side-col">
        <div class="side-card">
          <div class="side-head">推荐关注</div>
          <div class="up-row" v-for="up in recommendUps" :key="up.id">
            <span class="up-avatar" :style="{ background: up.color }">{{ up.name.slice(0, 1) }}</span>
            <div class="up-info">
              <div class="up-name">{{ up.name }}</div>
              <div class="up-fans">{{ up.fans }} 粉丝</div>
            </div>
            <button
              type="button"
              class="follow-btn"
              :class="{ followed: followed.includes(up.id) }"
              @click="toggleFollow(up)"
            >
              {{ followed.includes(up.id) ? '已关注' : '+ 关注' }}
            </button>
          </div>
        </div>
        <div class="side-card">
          <div class="side-head">动态话题</div>
          <div class="topic-row" v-for="i in 3" :key="i">
            <span class="topic-tag">#</span>
            <span class="topic-name">{{ ['门户开发挑战赛', '深夜代码分享', '周末躺平指南'][i - 1] }}</span>
            <span class="topic-hot">{{ (4 - i) * 12 }}万热度</span>
          </div>
        </div>
      </aside>
    </div>
  </PageContainer>
</template>

<style scoped>
.dynamic-layout {
  display: flex;
  gap: 20px;
  align-items: flex-start;
}

.feed-col {
  flex: 1;
  min-width: 0;
}

.page-title {
  margin: 0 0 16px;
  font-size: 22px;
  color: var(--text-primary);
}

.feed-card {
  display: flex;
  gap: 12px;
  padding: 16px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
}

.feed-card + .feed-card {
  margin-top: 12px;
}

.up-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  flex-shrink: 0;
}

.feed-body {
  flex: 1;
  min-width: 0;
}

.feed-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.up-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.feed-action {
  font-size: 13px;
  color: var(--text-secondary);
}

.feed-time {
  margin-left: auto;
  font-size: 12px;
  color: var(--text-secondary);
}

.feed-content {
  margin: 6px 0 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--text-primary);
}

.feed-video {
  display: flex;
  gap: 12px;
  margin-top: 10px;
  padding: 10px;
  background: var(--el-fill-color-lighter);
  border-radius: 8px;
  cursor: pointer;
}

.feed-video:hover {
  background: var(--el-fill-color-light);
}

.video-cover {
  width: 180px;
  height: 112px;
  border-radius: 6px;
  object-fit: cover;
  flex-shrink: 0;
}

.video-info {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-width: 0;
}

.video-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.video-play {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-secondary);
}

.side-col {
  width: 320px;
  flex-shrink: 0;
  margin-top: 38px;
}

.side-card {
  padding: 16px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
}

.side-card + .side-card {
  margin-top: 12px;
}

.side-head {
  margin-bottom: 12px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.up-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.up-row + .up-row {
  margin-top: 14px;
}

.up-row .up-avatar {
  width: 40px;
  height: 40px;
}

.up-info {
  flex: 1;
  min-width: 0;
}

.up-fans {
  margin-top: 2px;
  font-size: 12px;
  color: var(--text-secondary);
}

.follow-btn {
  padding: 5px 14px;
  border: 1px solid var(--el-color-primary);
  border-radius: 999px;
  background: transparent;
  color: var(--el-color-primary);
  font-size: 12px;
  cursor: pointer;
  flex-shrink: 0;
}

.follow-btn.followed {
  border-color: var(--el-border-color);
  color: var(--text-secondary);
}

.topic-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.topic-row + .topic-row {
  margin-top: 12px;
}

.topic-tag {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-weight: 700;
  flex-shrink: 0;
}

.topic-name {
  flex: 1;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
}

.topic-name:hover {
  color: var(--el-color-primary);
}

.topic-hot {
  font-size: 12px;
  color: var(--text-secondary);
  flex-shrink: 0;
}

@media (max-width: 900px) {
  .side-col {
    display: none;
  }
}
</style>
