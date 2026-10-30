<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Document,
  Goods,
  Headset,
  Reading,
  Sunny,
  Trophy,
  VideoCameraFilled,
} from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';

import CategoryNav from '@/components/CategoryNav.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { getRecommendHome, hideRecommendItem, reportRecommendEvents } from '@/api/modules/recommend';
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
const feedSentinel = ref<HTMLElement>();
let feedObserver: IntersectionObserver | undefined;

function observeFeedEnd() {
  feedObserver?.disconnect();
  if (feedSentinel.value && nextCursor.value && !loadMoreError.value) {
    feedObserver?.observe(feedSentinel.value);
  }
}

const failedCovers = ref(new Set<string>());

// 「不感兴趣」提交中的卡片 key，行级锁防止同一张卡重复提交
const hidingKeys = ref(new Set<string>());

function itemKey(item: RecommendItemDto) {
  return `${item.contentType}-${item.contentId}`;
}

// 失败原因由统一拦截器提示；请求失败保留卡片，不伪报成功
async function hideItem(item: RecommendItemDto) {
  const key = itemKey(item);
  if (hidingKeys.value.has(key)) return;
  hidingKeys.value.add(key);
  try {
    await hideRecommendItem(item.contentType, item.contentId);
    feedItems.value = feedItems.value.filter((row) => itemKey(row) !== key);
    ElMessage.success('已减少此类内容推荐');
  } catch {
    /* 拦截器已统一提示 */
  } finally {
    hidingKeys.value.delete(key);
  }
}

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
    const res = await getRecommendHome(cursor, 25);
    if (res) {
      const contentKeys = new Set<string>();
      feedItems.value = [...(isRefresh ? [] : feedItems.value), ...(res.items || [])].filter((item) => {
        const contentKey = `${item.contentType.toLowerCase()}-${item.contentId}`;
        if (contentKeys.has(contentKey)) return false;
        contentKeys.add(contentKey);
        return true;
      });
      if (isRefresh) failedCovers.value.clear();
      nextCursor.value = res.nextCursor && res.nextCursor !== cursor ? res.nextCursor : null;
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
    await nextTick();
    observeFeedEnd();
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
    case 'mall':
      return { label: '周边', icon: Goods };
    case 'game':
      return { label: '游戏', icon: Trophy };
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
    router.push(`/blog/${item.contentId}`);
  } else if (type === 'forum') {
    router.push(`/forum/topic/${item.contentId}`);
  } else if (type === 'podcast') {
    router.push(`/podcast/${item.contentId}`);
  } else if (type === 'space') {
    router.push('/dynamic');
  } else if (type === 'mall') {
    router.push(`/mall/product/${item.contentId}`);
  } else if (type === 'game') {
    router.push(`/game/${item.contentId}`);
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
  feedObserver = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting) && nextCursor.value && !loading.value && !loadingMore.value && !loadMoreError.value) {
      void loadFeed();
    }
  }, { rootMargin: '0px 0px 320px 0px' });
  void loadFeed(true);
});
watch([feedSentinel, activeTab], async () => {
  await nextTick();
  observeFeedEnd();
});
onBeforeUnmount(() => feedObserver?.disconnect());
</script>

<template>
  <div class="home-view">
    <div class="home-scenery" aria-hidden="true"></div>
    <div class="home-container">
      <CategoryNav v-model="activeTab" />
      <StateLoading v-if="loading" text="加载精彩内容中..." />
      <StateError v-else-if="errorMsg" :description="errorMsg" @retry="loadFeed(true)" />
      <StateEmpty
        v-else-if="!displayItems.length && !nextCursor"
        title="暂无相关推荐内容"
        :description="nextCursor ? '当前内容中暂无此类型，可继续加载或切换频道' : '探索其他频道，或发布你的第一篇作品'"
      />
      <template v-else>
        <div class="feed-grid">
          <article
            v-for="item in displayItems"
            :key="`${item.contentType}-${item.contentId}`"
            class="feed-card"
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
              <span class="meta-right">
                <span class="meta-time">{{ formatRelativeTime(item.publishedAt) }}</span>
                <button
                  type="button"
                  class="meta-hide"
                  :disabled="hidingKeys.has(itemKey(item))"
                  @click="hideItem(item)"
                >
                  不感兴趣
                </button>
              </span>
            </div>
          </article>
        </div>
      </template>
      <div v-if="!loading && !errorMsg" ref="feedSentinel" class="feed-footer" aria-live="polite" :aria-busy="loadingMore">
        <template v-if="loadMoreError">
          <p class="load-more-error" role="alert">{{ loadMoreError }}</p>
          <button type="button" class="load-more-btn" @click="loadFeed()">重新加载</button>
        </template>
        <span v-else-if="loadingMore" class="feed-status"><i class="loading-dot"></i>正在加载更多内容</span>
        <span v-else-if="!nextCursor && feedItems.length" class="feed-status">已经看到全部内容了</span>
      </div>
    </div>

  </div>
</template>

<style scoped>
.home-view {
  min-height: 100vh;
  background: var(--bg-page, #f6f8fa);
  position: relative;
}

.home-container {
  width: 100%;
  max-width: 1480px;
  margin: 0 auto;
  padding: 148px 32px 48px;
  box-sizing: border-box;
  position: relative;
  z-index: 3;
}

.feed-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 24px 20px;
}

.feed-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 10px;
  background: var(--bg-card);
  border: 1px solid var(--border-line);
  border-radius: 12px;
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

.meta-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

/* 桌面端悬停出现，避免干扰浏览；触屏端常显（见 pointer: coarse） */
.meta-hide {
  padding: 2px 6px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--text-secondary);
  font: inherit;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.15s, color 0.15s;
}

.feed-card:hover .meta-hide,
.meta-hide:focus-visible {
  opacity: 1;
}

.meta-hide:hover {
  color: var(--el-color-danger);
}

.meta-hide:disabled {
  cursor: default;
  color: var(--text-secondary);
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



.card-content:focus-visible,
.meta-author:focus-visible,
.meta-hide:focus-visible,
.load-more-btn:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 4px;
}

@media (max-width: 1023px) {
  .feed-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}

@media (max-width: 760px) {
  .home-container { padding: 104px 16px 32px; }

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
  .load-more-btn, .meta-author { min-height: 44px; }
  .meta-hide { opacity: 1; padding: 6px 10px; }
}
.home-scenery { position: absolute; inset: 0 0 auto; height: 224px; background: linear-gradient(to bottom, transparent 45%, var(--bg-page, #f6f8fa)), url('/assets/backgrounds/bg-user-03.png') center 46% / cover; }
.home-container :deep(.channel-nav) { padding: 16px; border: 1px solid var(--border-line); border-radius: 12px; background: var(--bg-card); box-shadow: 0 4px 20px #243c5a08; }
.home-container :deep(.channel-actions) { flex-wrap: wrap; justify-content: flex-end; flex-shrink: 1; }
.feed-status { display: flex; align-items: center; gap: 8px; color: var(--text-secondary); font-size: 13px; }
.loading-dot { width: 10px; height: 10px; border: 2px solid var(--border-line); border-top-color: var(--accent); border-radius: 50%; animation: feed-spin .8s linear infinite; }
@keyframes feed-spin { to { transform: rotate(360deg); } }
@media (max-width: 760px) { .home-scenery { height: 170px; } .feed-card { padding: 6px; } .feed-grid { gap: 16px 12px; } }
@media (prefers-reduced-motion: reduce) { .loading-dot { animation: none; } }
</style>
