<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { Search } from '@element-plus/icons-vue';

import { getCategories, getMineVideos, getVideos } from '@/api/modules/video';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import UserAvatar from '@/components/UserAvatar.vue';
import type { VideoCategoryDto, VideoDto } from '@/types/video';
import { formatCount, formatDuration, formatRelativeTime } from '@/utils/format';

/** 视频列表：全部 / 我的 + 分类 + 关键词 + 三档排序，全部下发 Core /v1/videos */

const PAGE_SIZE = 18;

const SORTS = [
  { key: '', label: '最新发布' },
  { key: 'popular', label: '最多播放' },
  { key: 'liked', label: '最多点赞' },
];

const router = useRouter();

const videos = ref<VideoDto[]>([]);
const categories = ref<VideoCategoryDto[]>([]);
const total = ref(0);
const pageIndex = ref(1);
const scope = ref<'all' | 'mine'>('all');
const categoryId = ref('');
const sort = ref('');
const keywordInput = ref('');
const keyword = ref('');
const loading = ref(false);
const loadingMore = ref(false);
const error = ref('');

const hasMore = computed(() => videos.value.length < total.value);

/** 草稿与已下架只有作者本人能看到，列表要打角标提示 */
function statusLabel(status: number): string {
  if (status === 0) return '草稿';
  if (status === 2) return '已下架';
  return '';
}

async function load(reset = false) {
  if (reset) {
    pageIndex.value = 1;
    loading.value = true;
  } else {
    loadingMore.value = true;
  }
  error.value = '';
  try {
    const page =
      scope.value === 'mine'
        ? await getMineVideos({
            pageIndex: pageIndex.value,
            pageSize: PAGE_SIZE,
            keyword: keyword.value || undefined,
          })
        : await getVideos({
            pageIndex: pageIndex.value,
            pageSize: PAGE_SIZE,
            keyword: keyword.value || undefined,
            categoryId: categoryId.value || undefined,
            sort: sort.value || undefined,
          });
    videos.value = pageIndex.value === 1 ? page.items : [...videos.value, ...page.items];
    total.value = page.totalCount;
  } catch {
    error.value = '视频加载失败，请检查 Core 服务与网络后重试';
  } finally {
    loading.value = false;
    loadingMore.value = false;
  }
}

function search() {
  keyword.value = keywordInput.value.trim();
  void load(true);
}

function switchScope(next: 'all' | 'mine') {
  if (scope.value === next) return;
  scope.value = next;
  void load(true);
}

function selectCategory(id: string) {
  categoryId.value = categoryId.value === id ? '' : id;
  void load(true);
}

function selectSort(key: string) {
  sort.value = key;
  void load(true);
}

function loadMore() {
  pageIndex.value += 1;
  void load();
}

function openDetail(id: string) {
  void router.push({ name: 'video-detail', params: { id } });
}

function openEditor(id?: string) {
  void router.push(id ? { name: 'video-edit', params: { id } } : { name: 'video-edit' });
}

onMounted(async () => {
  void load(true);
  try {
    categories.value = await getCategories();
  } catch {
    categories.value = [];
  }
});
</script>

<template>
  <div class="video-page">
    <div class="inner">
      <header class="head">
        <div>
          <h2 class="page-title">视频</h2>
          <p class="page-subtitle">发现视频内容，播放页支持弹幕与评论互动</p>
        </div>
        <div class="head-actions">
          <el-button type="primary" size="small" @click="openEditor()">投稿</el-button>
          <div class="scope-switch">
            <button
              type="button"
              class="scope-btn"
              :class="{ active: scope === 'all' }"
              @click="switchScope('all')"
            >
              全部
            </button>
            <button
              type="button"
              class="scope-btn"
              :class="{ active: scope === 'mine' }"
              @click="switchScope('mine')"
            >
              我的
            </button>
          </div>
          <el-input
            v-model="keywordInput"
            class="search"
            size="small"
            placeholder="搜索视频..."
            :prefix-icon="Search"
            clearable
            @keyup.enter="search"
            @clear="search"
          />
        </div>
      </header>

      <div v-if="scope === 'all'" class="filter-bar">
        <div class="pill-group">
          <button
            type="button"
            class="pill"
            :class="{ active: categoryId === '' }"
            @click="selectCategory('')"
          >
            全部分类
          </button>
          <button
            v-for="category in categories"
            :key="category.id"
            type="button"
            class="pill"
            :class="{ active: categoryId === category.id }"
            @click="selectCategory(category.id)"
          >
            {{ category.name }}
          </button>
        </div>
        <div class="pill-group">
          <button
            v-for="item in SORTS"
            :key="item.key"
            type="button"
            class="pill"
            :class="{ active: sort === item.key }"
            @click="selectSort(item.key)"
          >
            {{ item.label }}
          </button>
        </div>
      </div>

      <StateLoading v-if="loading" :rows="6" />
      <StateError v-else-if="error" :description="error" @retry="load(true)" />
      <StateEmpty
        v-else-if="!videos.length"
        :description="keyword ? `没有匹配「${keyword}」的视频` : scope === 'mine' ? '你还没有投稿视频' : '暂无视频内容'"
      />

      <template v-else>
        <div class="grid">
          <article
            v-for="video in videos"
            :key="video.id"
            class="card"
            @click="openDetail(video.id)"
          >
            <div class="cover-box">
              <img
                v-if="video.cover"
                class="cover"
                :src="video.cover"
                :alt="video.title"
                loading="lazy"
              />
              <div v-else class="cover cover-empty"><i class="iconfont icon-shipin" /></div>
              <span class="duration num">{{ formatDuration(video.durationSeconds) }}</span>
              <span v-if="statusLabel(video.status)" class="status-tag">
                {{ statusLabel(video.status) }}
              </span>
            </div>
            <div class="card-body">
              <h3 class="title ellipsis-2">{{ video.title }}</h3>
              <div class="author-row">
                <UserAvatar :name="video.authorName" :avatar="video.authorAvatar" :size="22" />
                <span class="author-name ellipsis-1">{{ video.authorName || '未知作者' }}</span>
              </div>
              <div class="meta-row">
                <span>{{ formatCount(video.playCount) }} 播放</span>
                <span class="dot">·</span>
                <span>{{ formatCount(video.danmakuCount) }} 弹幕</span>
                <span class="dot">·</span>
                <span>{{ formatCount(video.likeCount) }} 点赞</span>
                <template v-if="video.publishedAt">
                  <span class="dot">·</span>
                  <span>{{ formatRelativeTime(video.publishedAt) }}</span>
                </template>
              </div>
            </div>
          </article>
        </div>

        <div v-if="hasMore" class="load-more">
          <el-button :loading="loadingMore" @click="loadMore">加载更多</el-button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.video-page {
  height: 100%;
  overflow: auto;
  background: var(--bg-app);
}

.inner {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 1080px;
  margin: 0 auto;
  padding: 20px 24px 32px;
}

.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.head-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.scope-switch {
  display: flex;
  padding: 2px;
  border-radius: 16px;
  background: var(--bg-panel-subtle);
  border: 1px solid var(--border-line);
}

.scope-btn {
  padding: 4px 14px;
  border: none;
  border-radius: 14px;
  background: transparent;
  font-size: 12px;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.15s var(--ease-smooth);
}

.scope-btn.active {
  background: var(--el-color-primary);
  color: #fff;
}

.search {
  width: 220px;
  flex: none;
}

.filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.pill-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.pill {
  padding: 4px 12px;
  border-radius: 14px;
  border: 1px solid var(--border-line);
  background: var(--bg-panel);
  color: var(--text-secondary);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.pill:hover {
  color: var(--el-color-primary);
  border-color: var(--el-color-primary);
}

.pill.active {
  background: var(--el-color-primary);
  border-color: var(--el-color-primary);
  color: #fff;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(246px, 1fr));
  gap: 16px;
}

.card {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border-line);
  border-radius: 10px;
  background: var(--bg-panel);
  overflow: hidden;
  cursor: pointer;
  transition: transform 0.18s var(--ease-smooth), box-shadow 0.18s var(--ease-smooth);
}

.card:hover {
  transform: translateY(-3px);
  box-shadow: var(--shadow-md);
}

.cover-box {
  position: relative;
  aspect-ratio: 16 / 9;
  background: var(--bg-panel-subtle);
}

.cover {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-placeholder);
  font-size: 34px;
}

.duration {
  position: absolute;
  right: 6px;
  bottom: 6px;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.66);
  color: #fff;
  font-size: 11px;
}

.status-tag {
  position: absolute;
  left: 6px;
  top: 6px;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.66);
  color: #fff;
  font-size: 11px;
}

.card-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px 12px;
}

.title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.45;
  color: var(--text-primary);
}

.author-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.author-name {
  font-size: 12px;
  color: var(--text-secondary);
}

.meta-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11px;
  color: var(--text-secondary);
}

.meta-row .dot {
  opacity: 0.5;
}

.num {
  font-variant-numeric: tabular-nums;
}
</style>
