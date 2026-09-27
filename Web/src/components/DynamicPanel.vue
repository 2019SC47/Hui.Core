<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ArrowRight } from '@element-plus/icons-vue';

import { getVideos } from '@/api/modules/video';
import { dynamics as mockDynamics, makeCover } from '@/mock/portal';
import { useAuthStore } from '@/stores/auth';
import { DEFAULT_AVATAR } from '@/constants/avatar';

const router = useRouter();
const auth = useAuthStore();

interface LiveStreamer {
  id: number;
  name: string;
  avatar: string;
}

interface DynamicFeedItem {
  id: string | number;
  up: string;
  avatar: string;
  content: string;
  time: string;
  cover?: string;
  videoId?: string;
  authorId?: string;
}

const liveStreamers = ref<LiveStreamer[]>([]);
const feedList = ref<DynamicFeedItem[]>([]);

async function loadRealData() {
  try {
    const res = await getVideos({ pageIndex: 1, pageSize: 6 });
    if (res && res.items && res.items.length > 0) {
      feedList.value = res.items.map((v, i) => ({
        id: v.id,
        up: v.authorName || '创作者',
        avatar: v.authorAvatar || DEFAULT_AVATAR,
        content: v.title,
        time: v.publishedAt ? new Date(v.publishedAt).toLocaleDateString() : `${(i + 1) * 10}分钟前`,
        cover: v.cover || makeCover(i + 1),
        videoId: v.id,
        authorId: v.authorId,
      }));
    } else {
      feedList.value = [];
    }
  } catch {
    feedList.value = [];
  }
}

function handleAvatarError(e: Event) {
  (e.target as HTMLImageElement).src = DEFAULT_AVATAR;
}

function openLive(streamer: LiveStreamer) {
  router.push('/dynamic');
}

function openSpace(authorId?: string) {
  if (authorId) {
    router.push(`/space/${authorId}`);
  } else {
    router.push('/dynamic');
  }
}

function openItem(item: DynamicFeedItem) {
  if (item.videoId) {
    router.push(`/video/${item.videoId}`);
  } else {
    router.push('/dynamic');
  }
}

function openAll() {
  router.push('/dynamic');
}

watch(() => auth.isLogin, () => void loadRealData());
onMounted(() => void loadRealData());
</script>

<template>
  <div class="dynamic-panel">
    <!-- 头部：正在直播（有真实主播时展示） -->
    <div v-if="liveStreamers.length" class="live-section">
      <div class="section-head">
        <span class="head-title">正在直播</span>
        <button type="button" class="more-link" @click="openAll">
          <span>查看更多</span>
          <el-icon :size="12"><ArrowRight /></el-icon>
        </button>
      </div>

      <!-- 正在直播横向滚动头像列表 -->
      <div class="live-streamers-scroll">
        <div
          v-for="streamer in liveStreamers"
          :key="streamer.id"
          class="streamer-card"
          @click="openLive(streamer)"
        >
          <div class="live-avatar-ring">
            <img
              :src="streamer.avatar"
              class="streamer-avatar"
              :alt="streamer.name"
              @error="handleAvatarError"
            />
          </div>
          <span class="streamer-name" :title="streamer.name">{{ streamer.name }}</span>
        </div>
      </div>
    </div>

    <!-- 中间分割线：历史动态 -->
    <div v-if="liveStreamers.length" class="dynamic-divider">
      <span class="divider-line"></span>
      <span class="divider-text">历史动态</span>
      <span class="divider-line"></span>
    </div>

    <!-- 动态 Feed 流列表 -->
    <div class="feed-list">
      <div
        v-for="item in feedList"
        :key="item.id"
        class="feed-item"
        @click="openItem(item)"
      >
        <div class="item-left" @click.stop="openSpace(item.authorId)">
          <img
            :src="item.avatar"
            class="item-avatar"
            :alt="item.up"
            @error="handleAvatarError"
          />
        </div>

        <div class="item-center">
          <div class="item-up-name" @click.stop="openSpace(item.authorId)">{{ item.up }}</div>
          <div class="item-content-text">{{ item.content }}</div>
          <div class="item-time">{{ item.time }}</div>
        </div>

        <div v-if="item.cover" class="item-right-cover">
          <img :src="item.cover" class="cover-thumb" :alt="item.up" />
        </div>
      </div>

      <div v-if="!feedList.length" class="empty-feed">
        暂无动态内容
      </div>
    </div>
  </div>
</template>

<style scoped>
.dynamic-panel {
  width: 370px;
  background: #ffffff;
  border-radius: 12px;
  box-sizing: border-box;
  padding: 16px 14px 10px;
  overflow: hidden;
}

.empty-feed {
  padding: 30px 0;
  text-align: center;
  color: #9499a0;
  font-size: 13px;
}

/* 正在直播模块 */
.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.head-title {
  font-size: 15px;
  font-weight: 600;
  color: #18191c;
}

.more-link {
  display: flex;
  align-items: center;
  gap: 2px;
  border: none;
  background: transparent;
  font-size: 12px;
  color: #9499a0;
  cursor: pointer;
  padding: 0;
  transition: color 0.15s;
}

.more-link:hover {
  color: #00aeec;
}

.live-streamers-scroll {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  overflow-x: auto;
  padding-bottom: 4px;
}

.live-streamers-scroll::-webkit-scrollbar {
  display: none;
}

.streamer-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 54px;
  flex-shrink: 0;
  cursor: pointer;
}

.live-avatar-ring {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  padding: 2px;
  background: linear-gradient(135deg, #fb7299, #00aeec);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.2s;
}

.streamer-card:hover .live-avatar-ring {
  transform: scale(1.08);
}

.streamer-avatar {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
  border: 1.5px solid #ffffff;
  background: #ffffff;
}

.streamer-name {
  margin-top: 6px;
  font-size: 11px;
  color: #18191c;
  width: 100%;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 分割线 */
.dynamic-divider {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin: 14px 0 10px;
}

.divider-line {
  flex: 1;
  height: 1px;
  background-color: #f1f2f3;
}

.divider-text {
  font-size: 12px;
  color: #9499a0;
  user-select: none;
}

/* 动态列表 */
.feed-list {
  max-height: 340px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0 -6px;
  padding: 0 6px;
}

.feed-list::-webkit-scrollbar {
  width: 4px;
}

.feed-list::-webkit-scrollbar-thumb {
  background: #e3e5e7;
  border-radius: 4px;
}

.feed-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 10px 8px;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.15s;
}

.feed-item:hover {
  background-color: #f6f7f8;
}

.item-avatar {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
  background-color: #f1f2f3;
}

.item-center {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.item-up-name {
  font-size: 13px;
  font-weight: 600;
  color: #18191c;
  transition: color 0.15s;
}

.item-up-name:hover {
  color: #00aeec;
}

.item-content-text {
  font-size: 12px;
  color: #18191c;
  line-height: 18px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.item-time {
  font-size: 11px;
  color: #9499a0;
  margin-top: 2px;
}

.item-right-cover {
  width: 76px;
  height: 48px;
  flex-shrink: 0;
  border-radius: 4px;
  overflow: hidden;
}

.cover-thumb {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 4px;
}
</style>
