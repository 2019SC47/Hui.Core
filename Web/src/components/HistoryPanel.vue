<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ArrowRight, Monitor, Phone } from '@element-plus/icons-vue';

import { getHistory } from '@/api/modules/activity';
import { histories as mockHistories, makeCover } from '@/mock/portal';
import { useAuthStore } from '@/stores/auth';

const router = useRouter();
const auth = useAuthStore();

type HistoryTab = 'video' | 'live' | 'article';
const currentTab = ref<HistoryTab>('video');

interface HistoryDisplayItem {
  id: string;
  contentId: string;
  title: string;
  cover: string;
  progressText: string;
  progressPercent: number;
  device: 'phone' | 'tv' | 'pc';
  timeText: string;
  up: string;
}

const historyItems = ref<HistoryDisplayItem[]>([]);

function formatSecs(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

async function loadRealData() {
  if (!auth.isLogin) {
    historyItems.value = [];
    return;
  }
  try {
    const res = await getHistory({ pageIndex: 1, pageSize: 6 });
    if (res && res.items && res.items.length > 0) {
      historyItems.value = res.items.map((x, i) => {
        const prog = x.progressSeconds || 0;
        const dur = x.durationSeconds || 600;
        const pct = Math.min(100, Math.max(0, Math.round((prog / (dur || 1)) * 100)));
        return {
          id: `${x.contentType}-${x.contentId}`,
          contentId: x.contentId,
          title: x.title || '历史播放记录',
          cover: x.cover || makeCover(i + 1),
          progressText: `${formatSecs(prog)}/${formatSecs(dur)}`,
          progressPercent: pct,
          device: 'pc',
          timeText: x.at ? new Date(x.at).toLocaleDateString() : '最近',
          up: x.authorName || '创作者',
        };
      });
    } else {
      historyItems.value = [];
    }
  } catch {
    historyItems.value = [];
  }
}

function openVideo(item: HistoryDisplayItem) {
  router.push(`/video/${item.contentId}`);
}

function viewAll() {
  router.push('/history');
}

watch(() => auth.isLogin, () => void loadRealData());
onMounted(() => void loadRealData());
</script>

<template>
  <div class="history-panel">
    <!-- 顶部 Tabs：视频 | 直播 | 专栏 -->
    <div class="history-tabs">
      <button
        type="button"
        class="tab-btn"
        :class="{ active: currentTab === 'video' }"
        @click="currentTab = 'video'"
      >
        视频
      </button>
      <button
        type="button"
        class="tab-btn"
        :class="{ active: currentTab === 'live' }"
        @click="currentTab = 'live'"
      >
        直播
      </button>
      <button
        type="button"
        class="tab-btn"
        :class="{ active: currentTab === 'article' }"
        @click="currentTab = 'article'"
      >
        专栏
      </button>
    </div>

    <!-- 时间分组标题（有记录时显示） -->
    <div v-if="historyItems.length" class="time-group-label">今天</div>

    <!-- 历史记录视频列表 -->
    <div class="history-list">
      <div
        v-for="item in historyItems"
        :key="item.id"
        class="history-item-row"
        @click="openVideo(item)"
      >
        <div class="thumb-container">
          <img :src="item.cover" class="video-cover" :alt="item.title" />
          <div class="progress-bar-bg">
            <div class="progress-bar-fill" :style="{ width: `${item.progressPercent}%` }"></div>
          </div>
          <span class="progress-text">{{ item.progressText }}</span>
        </div>

        <div class="item-detail">
          <div class="item-title" :title="item.title">{{ item.title }}</div>
          <div class="item-meta">
            <span class="device-tag">
              <el-icon v-if="item.device === 'phone'" :size="12"><Phone /></el-icon>
              <el-icon v-else :size="12"><Monitor /></el-icon>
              <span>{{ item.timeText }}</span>
            </span>
            <span class="up-author">
              <span class="up-tag">UP</span>
              <span class="up-name">{{ item.up }}</span>
            </span>
          </div>
        </div>
      </div>

      <div v-if="!historyItems.length" class="empty-history">
        暂无历史记录
      </div>
    </div>

    <!-- 底部查看全部按钮 -->
    <div class="history-foot">
      <button type="button" class="view-all-btn" @click="viewAll">
        <span>查看历史记录</span>
        <el-icon :size="12"><ArrowRight /></el-icon>
      </button>
    </div>
  </div>
</template>

<style scoped>
.history-panel {
  width: 360px;
  background: #ffffff;
  border-radius: 12px;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.12);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-sizing: border-box;
}

/* 顶部 Tabs */
.history-tabs {
  display: flex;
  align-items: center;
  border-bottom: 1px solid #f1f2f3;
  padding: 0 16px;
}

.tab-btn {
  flex: 1;
  padding: 12px 0 10px;
  border: none;
  background: transparent;
  font-size: 14px;
  color: #61666d;
  cursor: pointer;
  position: relative;
  transition: color 0.15s;
  text-align: center;
}

.tab-btn:hover {
  color: #00aeec;
}

.tab-btn.active {
  color: #00aeec;
  font-weight: 600;
}

.tab-btn.active::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 32px;
  height: 2px;
  background-color: #00aeec;
  border-radius: 2px;
}

/* 时间标签 */
.time-group-label {
  padding: 8px 16px 4px;
  font-size: 12px;
  color: #9499a0;
  text-align: left;
}

/* 列表容器 */
.history-list {
  max-height: 380px;
  overflow-y: auto;
  padding: 4px 12px 8px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.empty-history {
  padding: 60px 0;
  text-align: center;
  color: #9499a0;
  font-size: 13px;
}

.history-list::-webkit-scrollbar {
  width: 4px;
}

.history-list::-webkit-scrollbar-thumb {
  background: #e3e5e7;
  border-radius: 4px;
}

.history-item-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  cursor: pointer;
}

.thumb-container {
  position: relative;
  width: 96px;
  height: 60px;
  border-radius: 4px;
  overflow: hidden;
  flex-shrink: 0;
  background-color: #f1f2f3;
}

.video-cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.progress-bar-bg {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 2.5px;
  background: rgba(0, 0, 0, 0.4);
}

.progress-bar-fill {
  height: 100%;
  background: #fb7299;
}

.progress-text {
  position: absolute;
  right: 3px;
  bottom: 4px;
  padding: 1px 3px;
  border-radius: 2px;
  background: rgba(0, 0, 0, 0.7);
  color: #ffffff;
  font-size: 9px;
  line-height: 1.2;
}

.item-detail {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  height: 60px;
  padding: 1px 0;
  box-sizing: border-box;
}

.item-title {
  font-size: 13px;
  font-weight: 500;
  color: #18191c;
  line-height: 18px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  transition: color 0.15s;
}

.history-item-row:hover .item-title {
  color: #00aeec;
}

.item-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
  color: #9499a0;
}

.device-tag {
  display: flex;
  align-items: center;
  gap: 3px;
}

.up-author {
  display: flex;
  align-items: center;
  gap: 3px;
  max-width: 110px;
}

.up-tag {
  font-size: 9px;
  border: 1px solid #c9ccd0;
  border-radius: 2px;
  padding: 0 1px;
  line-height: 1.1;
}

.up-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 底部查看全部按钮 */
.history-foot {
  border-top: 1px solid #f1f2f3;
  padding: 8px 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.view-all-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  border: none;
  background: transparent;
  font-size: 12px;
  color: #61666d;
  cursor: pointer;
  transition: color 0.15s;
}

.view-all-btn:hover {
  color: #00aeec;
}
</style>
