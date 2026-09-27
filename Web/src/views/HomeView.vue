<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  ChatDotRound,
  Document,
  Headset,
  Reading,
  Sunny,
  VideoCameraFilled,
  View,
  Picture,
} from '@element-plus/icons-vue';

import CategoryNav from '@/components/CategoryNav.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { getRecommendHome, reportRecommendEvents } from '@/api/modules/recommend';
import type { RecommendItemDto } from '@/types/activity';
import { DEFAULT_AVATAR } from '@/constants/avatar';
import { formatRelativeTime } from '@/utils/format';

const router = useRouter();

const activeTab = ref('all');
const loading = ref(false);
const loadingMore = ref(false);
const errorMsg = ref('');
const feedItems = ref<RecommendItemDto[]>([]);
const nextCursor = ref<string | null>(null);

async function loadFeed(isRefresh = false) {
  if (isRefresh) {
    loading.value = true;
    errorMsg.value = '';
  } else {
    loadingMore.value = true;
  }

  try {
    const cursor = isRefresh ? null : nextCursor.value;
    const res = await getRecommendHome(cursor, 24);
    if (res) {
      if (isRefresh) {
        feedItems.value = res.items || [];
      } else {
        feedItems.value = [...feedItems.value, ...(res.items || [])];
      }
      nextCursor.value = res.nextCursor || null;
    }
  } catch (err: any) {
    if (isRefresh) {
      errorMsg.value = err?.message || '获取推荐内容失败，请稍后重试';
    }
  } finally {
    loading.value = false;
    loadingMore.value = false;
  }
}

const displayItems = computed(() => {
  if (activeTab.value === 'all') {
    return feedItems.value;
  }
  return feedItems.value.filter((item) => {
    if (activeTab.value === 'video') return item.contentType.toLowerCase() === 'video';
    if (activeTab.value === 'blog') return item.contentType.toLowerCase() === 'blog';
    if (activeTab.value === 'topic') return item.contentType.toLowerCase() === 'topic';
    if (activeTab.value === 'post') return item.contentType.toLowerCase() === 'post';
    if (activeTab.value === 'podcast') return item.contentType.toLowerCase() === 'podcast';
    return true;
  });
});

function getContentBadge(type: string) {
  const t = type.toLowerCase();
  switch (t) {
    case 'video':
      return { label: '视频', icon: VideoCameraFilled, class: 'badge-video' };
    case 'blog':
      return { label: '专栏', icon: Document, class: 'badge-blog' };
    case 'topic':
      return { label: '论坛', icon: Reading, class: 'badge-topic' };
    case 'post':
      return { label: '动态', icon: Sunny, class: 'badge-post' };
    case 'podcast':
      return { label: '播客', icon: Headset, class: 'badge-podcast' };
    default:
      return { label: '内容', icon: Document, class: 'badge-default' };
  }
}

function handleItemClick(item: RecommendItemDto) {
  // 记录真实推荐点击事件
  void reportRecommendEvents([
    {
      contentType: item.contentType,
      contentId: item.contentId,
      eventType: 'click',
      value: 1,
    },
  ]);

  const type = item.contentType.toLowerCase();
  if (type === 'video') {
    router.push(`/video/${item.contentId}`);
  } else if (type === 'blog') {
    router.push(`/blog/post/${item.contentId}`);
  } else if (type === 'topic') {
    router.push(`/forum/topic/${item.contentId}`);
  } else if (type === 'podcast') {
    router.push(`/podcast/${item.contentId}`);
  } else if (type === 'post') {
    router.push('/dynamic');
  } else {
    router.push('/');
  }
}

function goAuthorSpace(authorId?: string | null, e?: Event) {
  if (e) e.stopPropagation();
  if (authorId) {
    router.push(`/space/${authorId}`);
  }
}

import { BACKGROUND_LIST, DEFAULT_BACKGROUND } from '@/constants/backgrounds';

const THEME_BG_KEY = 'aster:theme_background';
const backgrounds = BACKGROUND_LIST;

const savedBg = localStorage.getItem(THEME_BG_KEY);
const isSavedValid = BACKGROUND_LIST.some((item) => item.file === savedBg);
const currentBg = ref(isSavedValid && savedBg ? savedBg : DEFAULT_BACKGROUND);
if (!isSavedValid) {
  localStorage.setItem(THEME_BG_KEY, DEFAULT_BACKGROUND);
}
const showThemePicker = ref(false);

function selectBg(file: string) {
  currentBg.value = file;
  localStorage.setItem(THEME_BG_KEY, file);
  showThemePicker.value = false;
}

onMounted(() => {
  void loadFeed(true);
});
</script>

<template>
  <div class="home-view">
    <!-- 顶部氛围背景横幅 -->
    <div class="home-banner" :style="{ backgroundImage: `url(${currentBg})` }">
      <div class="banner-mask"></div>
      <button
        type="button"
        class="theme-switch-btn"
        title="更换顶部氛围背景"
        @click="showThemePicker = true"
      >
        <el-icon :size="14"><Picture /></el-icon>
        <span>换背景</span>
      </button>
    </div>

    <div class="home-container">
      <!-- 频道与快捷入口导航 -->
      <CategoryNav v-model="activeTab" />

      <!-- 主数据 Feed 状态处理 -->
      <StateLoading v-if="loading" text="加载精彩内容中..." />
      <StateError v-else-if="errorMsg" :description="errorMsg" @retry="loadFeed(true)" />
      <StateEmpty
        v-else-if="!displayItems.length"
        title="暂无相关推荐内容"
        description="快去探索各个频道或发布第一篇作品吧"
      />

      <!-- 推荐内容网格卡片 -->
      <template v-else>
        <div class="feed-grid">
          <div
            v-for="item in displayItems"
            :key="`${item.contentType}-${item.contentId}`"
            class="feed-card"
            @click="handleItemClick(item)"
          >
            <!-- 封面区域 -->
            <div class="card-cover-wrap">
              <img
                v-if="item.cover"
                :src="item.cover"
                class="card-cover-img"
                :alt="item.title || '内容封面'"
                loading="lazy"
              />
              <div v-else class="card-cover-placeholder">
                <el-icon :size="32" class="placeholder-icon">
                  <component :is="getContentBadge(item.contentType).icon" />
                </el-icon>
              </div>

              <!-- 类型角标 -->
              <span class="type-badge" :class="getContentBadge(item.contentType).class">
                <el-icon :size="12"><component :is="getContentBadge(item.contentType).icon" /></el-icon>
                {{ getContentBadge(item.contentType).label }}
              </span>

              <!-- 推荐理由徽标 -->
              <span v-if="item.reason" class="reason-badge">
                {{ item.reason }}
              </span>
            </div>

            <!-- 内容信息 -->
            <div class="card-info">
              <h3 class="card-title" :title="item.title || '无标题'">
                {{ item.title || '未命名内容' }}
              </h3>
              <p v-if="item.summary" class="card-summary" :title="item.summary">
                {{ item.summary }}
              </p>

              <!-- 作者与时间 -->
              <div class="card-meta">
                <div class="meta-author" @click="goAuthorSpace(item.authorId, $event)">
                  <img
                    :src="item.authorAvatar || DEFAULT_AVATAR"
                    class="author-avatar"
                    :alt="item.authorName || '用户'"
                    @error="($event.target as HTMLImageElement).src = DEFAULT_AVATAR"
                  />
                  <span class="author-name">{{ item.authorName || 'PEMS 创作者' }}</span>
                </div>
                <span class="meta-time">{{ formatRelativeTime(item.publishedAt) }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 分页/加载更多 -->
        <div v-if="nextCursor" class="feed-footer">
          <button
            type="button"
            class="load-more-btn"
            :disabled="loadingMore"
            @click="loadFeed(false)"
          >
            {{ loadingMore ? '加载中...' : '发现更多精彩' }}
          </button>
        </div>
      </template>
    </div>

    <!-- 背景换肤弹窗 -->
    <el-dialog v-model="showThemePicker" title="选择顶部氛围背景 (24 款精选二次元与艺术超清壁纸)" width="740px">
      <div class="theme-grid">
        <div
          v-for="bg in backgrounds"
          :key="bg.id"
          class="theme-item"
          :class="{ active: currentBg === bg.file }"
          @click="selectBg(bg.file)"
        >
          <div class="theme-thumb-box">
            <img :src="bg.file" :alt="bg.name" class="theme-thumb" loading="lazy" />
            <span v-if="bg.category === 'anime'" class="thumb-badge">超清动漫</span>
            <span v-else class="thumb-badge min-badge">简约艺术</span>
          </div>
          <span class="theme-name">{{ bg.name }}</span>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<style scoped>
.home-view {
  min-height: 100vh;
  background: var(--bg-page);
  position: relative;
}

.home-banner {
  position: relative;
  width: 100%;
  height: clamp(170px, 12vw, 220px);
  background-size: cover;
  background-position: center 25%;
  background-repeat: no-repeat;
  transition: background-image 0.3s ease;
}

.banner-mask {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    rgba(0, 0, 0, 0.22) 0%,
    rgba(0, 0, 0, 0) 50%,
    var(--bg-page) 100%
  );
}

.theme-switch-btn {
  position: absolute;
  right: 24px;
  bottom: 14px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 14px;
  border: 1px solid rgba(255, 255, 255, 0.55);
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.35);
  backdrop-filter: blur(8px);
  color: #fff;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
  z-index: 2;
}

.theme-switch-btn:hover {
  background: rgba(0, 0, 0, 0.6);
  border-color: #fff;
}

.theme-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  max-height: 500px;
  overflow-y: auto;
  padding: 4px;
}

.theme-item {
  border: 2px solid transparent;
  border-radius: 10px;
  overflow: hidden;
  cursor: pointer;
  background: var(--bg-card);
  transition: all 0.2s ease;
}

.theme-item:hover {
  border-color: #00aeec;
  transform: translateY(-2px);
}

.theme-item.active {
  border-color: #00aeec;
  box-shadow: 0 0 0 2px rgba(0, 174, 236, 0.3);
}

.theme-thumb-box {
  position: relative;
  width: 100%;
  height: 96px;
  overflow: hidden;
}

.theme-thumb {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.25s ease;
}

.theme-item:hover .theme-thumb {
  transform: scale(1.06);
}

.thumb-badge {
  position: absolute;
  top: 5px;
  right: 5px;
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 600;
  background: rgba(251, 114, 153, 0.92);
  color: #ffffff;
  backdrop-filter: blur(4px);
}

.thumb-badge.hao-badge {
  background: linear-gradient(135deg, #00aeec 0%, #7b2cbf 100%);
}

.theme-name {
  display: block;
  padding: 7px 10px;
  font-size: 12px;
  font-weight: 500;
  text-align: center;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.home-container {
  width: 100%;
  max-width: 1440px;
  margin: -16px auto 0;
  padding: 0 24px 48px;
  box-sizing: border-box;
  position: relative;
  z-index: 3;
}

.feed-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 20px;
}

.feed-card {
  display: flex;
  flex-direction: column;
  background: var(--bg-card);
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  cursor: pointer;
  transition: all 0.25s cubic-bezier(0.25, 0.8, 0.25, 1);
  border: 1px solid transparent;
}

.feed-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
  border-color: rgba(0, 174, 236, 0.2);
}

.card-cover-wrap {
  position: relative;
  width: 100%;
  padding-top: 56.25%; /* 16:9 */
  background: #f1f2f3;
  overflow: hidden;
}

.card-cover-img {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.3s ease;
}

.feed-card:hover .card-cover-img {
  transform: scale(1.03);
}

.card-cover-placeholder {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, rgba(0, 174, 236, 0.08) 0%, rgba(0, 119, 250, 0.12) 100%);
  color: #00aeec;
}

.type-badge {
  position: absolute;
  top: 10px;
  left: 10px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 500;
  color: #ffffff;
  backdrop-filter: blur(4px);
}

.badge-video {
  background: rgba(0, 174, 236, 0.85);
}

.badge-blog {
  background: rgba(16, 185, 129, 0.85);
}

.badge-topic {
  background: rgba(245, 158, 11, 0.85);
}

.badge-post {
  background: rgba(236, 72, 153, 0.85);
}

.badge-podcast {
  background: rgba(139, 92, 246, 0.85);
}

.badge-default {
  background: rgba(100, 116, 139, 0.85);
}

.reason-badge {
  position: absolute;
  bottom: 10px;
  right: 10px;
  padding: 2px 7px;
  border-radius: 4px;
  font-size: 11px;
  background: rgba(0, 0, 0, 0.65);
  color: #ffffff;
}

.card-info {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: 14px 16px;
}

.card-title {
  margin: 0 0 6px;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--text-primary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.feed-card:hover .card-title {
  color: #00aeec;
}

.card-summary {
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: auto;
  font-size: 12px;
  color: var(--text-secondary);
}

.meta-author {
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: 65%;
  cursor: pointer;
}

.author-avatar {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  object-fit: cover;
}

.author-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.meta-author:hover .author-name {
  color: #00aeec;
}

.meta-time {
  white-space: nowrap;
}

.feed-footer {
  display: flex;
  justify-content: center;
  margin-top: 36px;
}

.load-more-btn {
  padding: 10px 32px;
  border-radius: 20px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-primary);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
}

.load-more-btn:hover:not(:disabled) {
  border-color: #00aeec;
  color: #00aeec;
  background: rgba(0, 174, 236, 0.05);
}

.load-more-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>
