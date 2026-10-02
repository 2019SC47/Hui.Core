<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  Document,
  Headset,
  Reading,
  Sunny,
  VideoCameraFilled,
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
const loadMoreError = ref('');
const feedItems = ref<RecommendItemDto[]>([]);
const nextCursor = ref<string | null>(null);
const failedCovers = ref(new Set<string>());

async function loadFeed(isRefresh = false) {
  if (loading.value || loadingMore.value) return;
  loadMoreError.value = '';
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
      const contentKeys = new Set<string>();
      feedItems.value = [...(isRefresh ? [] : feedItems.value), ...(res.items || [])].filter((item) => {
        const contentKey = `${item.contentType.toLowerCase()}-${item.contentId}`;
        if (contentKeys.has(contentKey)) return false;
        contentKeys.add(contentKey);
        return true;
      });
      if (isRefresh) failedCovers.value.clear();
      nextCursor.value = res.nextCursor || null;
    }
  } catch (err: any) {
    if (isRefresh) {
      errorMsg.value = err?.message || '获取推荐内容失败，请稍后重试';
    } else {
      loadMoreError.value = err?.message || '加载更多失败，请重试';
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
    if (activeTab.value === 'topic') return item.contentType.toLowerCase() === 'forum';
    if (activeTab.value === 'post') return item.contentType.toLowerCase() === 'space';
    if (activeTab.value === 'podcast') return item.contentType.toLowerCase() === 'podcast';
    return true;
  });
});

function getContentBadge(type: string) {
  const t = type.toLowerCase();
  switch (t) {
    case 'video':
      return { label: '视频', icon: VideoCameraFilled };
    case 'blog':
      return { label: '专栏', icon: Document };
    case 'forum':
      return { label: '论坛', icon: Reading };
    case 'space':
      return { label: '动态', icon: Sunny };
    case 'podcast':
      return { label: '播客', icon: Headset };
    default:
      return { label: '内容', icon: Document };
  }
}

function handleItemClick(item: RecommendItemDto) {
  // 推荐统计失败不应阻止用户打开内容。
  void reportRecommendEvents([
    {
      contentType: item.contentType,
      contentId: item.contentId,
      eventType: 'click',
      value: 1,
    },
  ]).catch(() => {});

  const type = item.contentType.toLowerCase();
  if (type === 'video') {
    router.push(`/video/${item.contentId}`);
  } else if (type === 'blog') {
    router.push(`/blog/post/${item.contentId}`);
  } else if (type === 'forum') {
    router.push(`/forum/topic/${item.contentId}`);
  } else if (type === 'podcast') {
    router.push(`/podcast/${item.contentId}`);
  } else if (type === 'space') {
    router.push('/dynamic');
  } else {
    router.push('/');
  }
}

function goAuthorSpace(authorId?: string | null) {
  if (authorId) {
    router.push(`/space/${authorId}`);
  }
}

onMounted(() => {
  void loadFeed(true);
});
</script>

<template>
  <div class="home-view">
    <div class="home-container">
      <section class="home-heading">
        <div>
          <h1>为你推荐</h1>
          <p class="home-description">发现视频、专栏与社区的新鲜内容</p>
        </div>
        <button type="button" class="refresh-feed" :disabled="loading || loadingMore" @click="loadFeed(true)">刷新推荐</button>
      </section>
      <CategoryNav v-model="activeTab" />
      <StateLoading v-if="loading" text="加载精彩内容中..." />
      <StateError v-else-if="errorMsg" :description="errorMsg" @retry="loadFeed(true)" />
      <StateEmpty
        v-else-if="!displayItems.length"
        title="暂无相关推荐内容"
        :description="nextCursor ? '当前内容中暂无此类型，可继续加载或切换频道' : '探索其他频道，或发布你的第一篇作品'"
      />
      <template v-else>
        <div class="feed-grid">
          <article
            v-for="item in displayItems"
            :key="`${item.contentType}-${item.contentId}`"
            class="feed-card"
            :class="{ 'is-featured': activeTab === 'all' && item === displayItems[0] && item.cover && !failedCovers.has(`${item.contentType}-${item.contentId}`) }"
          >
            <button type="button" class="card-content" @click="handleItemClick(item)">
              <span class="card-cover-wrap">
                <img
                  v-if="item.cover && !failedCovers.has(`${item.contentType}-${item.contentId}`)"
                  :src="item.cover"
                  class="card-cover-img"
                  :alt="item.title || '内容封面'"
                  loading="lazy"
                  @error="failedCovers.add(`${item.contentType}-${item.contentId}`)"
                />
                <span v-else class="card-cover-placeholder">
                  <el-icon :size="32" class="placeholder-icon">
                    <component :is="getContentBadge(item.contentType).icon" />
                  </el-icon>
                  <span>{{ getContentBadge(item.contentType).label }}</span>
                </span>
                <span class="type-badge">
                  <el-icon :size="12"><component :is="getContentBadge(item.contentType).icon" /></el-icon>
                  {{ getContentBadge(item.contentType).label }}
                </span>
                <span v-if="item.reason" class="reason-badge">
                  {{ item.reason }}
                </span>
              </span>
              <span class="card-info">
                <span class="card-title" :title="item.title || item.summary || '内容详情'">
                  {{ item.title || item.summary || '内容详情' }}
                </span>
                <span v-if="item.title && item.summary" class="card-summary" :title="item.summary">
                  {{ item.summary }}
                </span>
              </span>
            </button>
            <div class="card-meta">
              <button type="button" class="meta-author" :disabled="!item.authorId" @click="goAuthorSpace(item.authorId)">
                <img
                  :src="item.authorAvatar || DEFAULT_AVATAR"
                  class="author-avatar"
                  :alt="item.authorName || '用户'"
                  @error="($event.target as HTMLImageElement).src = DEFAULT_AVATAR"
                />
                <span class="author-name">{{ item.authorName || 'PEMS 创作者' }}</span>
              </button>
              <span class="meta-time">{{ formatRelativeTime(item.publishedAt) }}</span>
            </div>
          </article>
        </div>
      </template>
      <div v-if="nextCursor && !loading && !errorMsg" class="feed-footer">
        <p v-if="loadMoreError" class="load-more-error" role="alert">{{ loadMoreError }}</p>
        <button
          type="button"
          class="load-more-btn"
          :disabled="loadingMore"
          @click="loadFeed(false)"
        >
          {{ loadingMore ? '加载中...' : loadMoreError ? '重新加载' : '加载更多' }}
        </button>
      </div>
    </div>

  </div>
</template>

<style scoped>
.home-view {
  min-height: 100vh;
  background: var(--bg-card);
  position: relative;
}

.home-container {
  width: 100%;
  max-width: 1480px;
  margin: 0 auto;
  padding: 24px 32px 48px;
  box-sizing: border-box;
  position: relative;
  z-index: 3;
}

.home-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;
}

.home-heading h1 {
  margin: 0;
  color: var(--text-primary);
  font-size: 24px;
  line-height: 1.4;
  font-weight: 600;
}

.home-description {
  margin: 4px 0 0;
  color: var(--text-secondary);
  font-size: 13px;
  line-height: 1.5;
}

.refresh-feed {
  flex-shrink: 0;
  padding: 8px 12px;
  border: 1px solid var(--border-line);
  border-radius: 6px;
  background: var(--bg-card);
  color: var(--text-regular);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}

.feed-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 28px 20px;
}

.feed-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.feed-card.is-featured {
  grid-column: span 2;
}

.card-content {
  display: flex;
  flex-direction: column;
  flex: 1;
  width: 100%;
  min-width: 0;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  text-align: left;
  font: inherit;
  cursor: pointer;
}

.card-cover-wrap {
  position: relative;
  width: 100%;
  padding-top: 56.25%; /* 16:9 */
  background: var(--bg-soft);
  border-radius: 8px;
  overflow: hidden;
}

.is-featured .card-cover-wrap {
  padding-top: 28.125%;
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
  flex-direction: column;
  gap: 8px;
  align-items: center;
  justify-content: center;
  background: var(--bg-soft);
  color: var(--text-secondary);
  font-size: 12px;
}

.type-badge {
  position: absolute;
  top: 10px;
  left: 10px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 500;
  color: #ffffff;
  background: rgba(17, 24, 39, 0.82);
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
  max-width: calc(100% - 20px);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.card-info {
  display: flex;
  flex-direction: column;
  padding: 10px 0 0;
}

.card-title {
  margin: 0 0 6px;
  font-size: 14px;
  font-weight: 500;
  line-height: 1.5;
  min-height: 42px;
  color: var(--text-primary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.feed-card:hover .card-title {
  color: var(--accent);
}

.card-summary {
  margin: 0 0 8px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 4px;
  font-size: 12px;
  color: var(--text-secondary);
}

.meta-author {
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: 65%;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.meta-author:disabled {
  cursor: default;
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
  color: var(--accent);
}

.meta-time {
  white-space: nowrap;
}

.feed-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin-top: 32px;
}

.load-more-error {
  margin: 0;
  color: var(--el-color-danger);
  font-size: 13px;
}

.load-more-btn {
  padding: 10px 32px;
  border-radius: 6px;
  border: 1px solid var(--border-line);
  background: var(--bg-card);
  color: var(--text-primary);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
}

.load-more-btn:hover:not(:disabled) {
  border-color: var(--accent);
  color: var(--accent);
  background: var(--accent-soft);
}

.load-more-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.refresh-feed:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.card-content:focus-visible,
.meta-author:focus-visible,
.refresh-feed:focus-visible,
.load-more-btn:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 4px;
}

@media (max-width: 1100px) {
  .feed-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}

@media (max-width: 760px) {
  .home-container { padding: 20px 16px 32px; }
  .home-heading h1 { font-size: 20px; }
  .feed-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px 16px; }
  .card-summary { display: none; }
  .meta-time { display: none; }
  .meta-author { max-width: 100%; }
}

@media (prefers-reduced-motion: reduce) {
  .card-cover-img { transition: none; }
  .feed-card:hover .card-cover-img { transform: none; }
}

@media (pointer: coarse) {
  .refresh-feed, .load-more-btn, .meta-author { min-height: 44px; }
}
</style>
