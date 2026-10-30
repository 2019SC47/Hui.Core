<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  ChatDotRound,
  Document,
  Goods,
  Headset,
  Aim,
  Reading,
  Search,
  Sunny,
  User,
  VideoCameraFilled,
} from '@element-plus/icons-vue';

import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import Pagination from '@/components/Pagination.vue';
import { search } from '@/api/modules/search';
import type { SearchItemDto } from '@/types/search';
import { DEFAULT_AVATAR } from '@/constants/avatar';
import { formatRelativeTime } from '@/utils/format';

const route = useRoute();
const router = useRouter();

const keyword = ref(typeof route.query.kw === 'string' ? route.query.kw : '');
const activeType = ref(typeof route.query.type === 'string' ? route.query.type : 'all');
const pageIndex = ref(1);
const pageSize = ref(20);
const total = ref(0);

const loading = ref(false);
const errorMsg = ref('');
const searchResults = ref<SearchItemDto[]>([]);

const failedCovers = ref(new Set<string>());

const typeTabs = [
  { id: 'all', name: '全部' },
  { id: 'video', name: '视频', icon: VideoCameraFilled },
  { id: 'blog', name: '专栏博客', icon: Document },
  { id: 'literature', name: '小说', icon: Reading },
  { id: 'forum', name: '社区论坛', icon: Reading },
  { id: 'space', name: '动态', icon: Sunny },
  { id: 'podcast', name: '播客声音', icon: Headset },
  { id: 'mall', name: '周边商城', icon: Goods },
  { id: 'game', name: '小游戏', icon: Aim },
  { id: 'user', name: '用户', icon: User },
];

function normalizeTypeForApi(type: string): string | undefined {
  if (!type || type === 'all') return undefined;
  if (type === 'topic') return 'forum';
  if (type === 'post') return 'space';
  return type;
}

let searchSeq = 0;

async function doSearch() {
  const kw = keyword.value.trim();
  if (!kw) {
    searchResults.value = [];
    total.value = 0;
    failedCovers.value.clear();
    loading.value = false;
    return;
  }

  const currentSeq = ++searchSeq;
  loading.value = true;
  errorMsg.value = '';

  try {
    const apiContentType = normalizeTypeForApi(activeType.value);
    const res = await search({
      keyword: kw,
      contentType: apiContentType,
      pageIndex: pageIndex.value,
      pageSize: pageSize.value,
    });
    if (currentSeq !== searchSeq) return;
    if (res) {
      searchResults.value = res.items || [];
      total.value = res.totalCount || 0;
      failedCovers.value.clear();
    }
  } catch (err: any) {
    if (currentSeq !== searchSeq) return;
    errorMsg.value = err?.message || '搜索服务暂时不可用，请稍后重试';
    searchResults.value = [];
    failedCovers.value.clear();
  } finally {
    if (currentSeq === searchSeq) {
      loading.value = false;
    }
  }
}

function handleSearchSubmit() {
  pageIndex.value = 1;
  router.push({
    path: '/search',
    query: {
      kw: keyword.value.trim(),
      type: activeType.value !== 'all' ? activeType.value : undefined,
    },
  });
}

function selectType(typeId: string) {
  activeType.value = typeId;
  pageIndex.value = 1;
  router.push({
    path: '/search',
    query: {
      kw: keyword.value.trim(),
      type: typeId !== 'all' ? typeId : undefined,
    },
  });
}

function handlePageChange(page: number) {
  pageIndex.value = page;
  doSearch();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function getItemBadge(type: string) {
  const t = type.toLowerCase();
  switch (t) {
    case 'video':
      return { label: '视频', icon: VideoCameraFilled, class: 'badge-video' };
    case 'blog':
      return { label: '专栏', icon: Document, class: 'badge-blog' };
    case 'literature':
      return { label: '小说', icon: Reading, class: 'badge-default' };
    case 'forum':
    case 'topic':
      return { label: '论坛', icon: Reading, class: 'badge-topic' };
    case 'space':
    case 'post':
      return { label: '动态', icon: Sunny, class: 'badge-space' };
    case 'podcast':
      return { label: '播客', icon: Headset, class: 'badge-podcast' };
    case 'mall':
      return { label: '周边', icon: Goods, class: 'badge-mall' };
    case 'game':
      return { label: '游戏', icon: Aim, class: 'badge-game' };
    case 'user':
      return { label: '用户', icon: User, class: 'badge-user' };
    default:
      return { label: '内容', icon: Document, class: 'badge-default' };
  }
}

function handleItemClick(item: SearchItemDto) {
  const type = item.type.toLowerCase();
  if (type === 'video') {
    router.push(`/video/${item.id}`);
  } else if (type === 'blog') {
    router.push(`/blog/${item.id}`);
  } else if (type === 'literature') {
    router.push(`/literature/works/${item.id}`);
  } else if (type === 'forum' || type === 'topic') {
    router.push(`/forum/topic/${item.id}`);
  } else if (type === 'podcast') {
    router.push(`/podcast/${item.id}`);
  } else if (type === 'mall') {
    router.push(`/mall/product/${item.id}`);
  } else if (type === 'game') {
    router.push(`/game/${item.id}`);
  } else if (type === 'user') {
    router.push(`/space/${item.id}`);
  } else if (type === 'space' || type === 'post') {
    router.push('/dynamic');
  }
}

function goAuthor(authorId?: string | null, e?: Event) {
  if (e) e.stopPropagation();
  if (authorId) {
    router.push(`/space/${authorId}`);
  }
}

watch(
  () => [route.query.kw, route.query.type],
  () => {
    keyword.value = typeof route.query.kw === 'string' ? route.query.kw : '';
    const rawType = typeof route.query.type === 'string' ? route.query.type : 'all';
    if (rawType === 'topic') activeType.value = 'forum';
    else if (rawType === 'post') activeType.value = 'space';
    else activeType.value = rawType;
    void doSearch();
  },
  { immediate: true },
);
</script>

<template>
  <div class="search-page">
    <div class="search-header-box">
      <div class="search-input-wrap">
        <el-input
          v-model="keyword"
          placeholder="探索感兴趣的内容、作者或话题..."
          size="large"
          clearable
          class="main-search-input"
          @keyup.enter="handleSearchSubmit"
        >
          <template #prefix>
            <el-icon :size="18"><Search /></el-icon>
          </template>
        </el-input>
        <button type="button" class="submit-btn" @click="handleSearchSubmit">搜索</button>
      </div>

      <!-- 分类 Tab 切换 -->
      <div class="type-tabs">
        <button
          v-for="tab in typeTabs"
          :key="tab.id"
          type="button"
          class="type-tab-btn"
          :class="{ 'is-active': activeType === tab.id }"
          @click="selectType(tab.id)"
        >
          <el-icon v-if="tab.icon" :size="14"><component :is="tab.icon" /></el-icon>
          <span>{{ tab.name }}</span>
        </button>
      </div>
    </div>

    <div class="search-content-box">
      <!-- 搜索提示 -->
      <div v-if="keyword && !loading && !errorMsg" class="search-summary">
        共找到 <strong class="highlight-num">{{ total }}</strong> 条关于 “{{ keyword }}” 的结果
      </div>

      <!-- 三态展示 -->
      <StateLoading v-if="loading" text="正在全站检索中..." />
      <StateError v-else-if="errorMsg" :description="errorMsg" @retry="doSearch" />
      <StateEmpty
        v-else-if="!keyword.trim()"
        title="探索全站精彩内容"
        description="输入感兴趣的关键词，搜索视频、专栏博客、小说、社区论坛、动态、播客声音、周边商城或小游戏"
      />
      <StateEmpty
        v-else-if="!searchResults.length"
        :title="`未找到与 “${keyword}” 相关的${activeType !== 'all' ? (typeTabs.find(t => t.id === activeType)?.name || '') : ''}内容`"
        description="建议尝试更换关键词、缩减搜索字词或在其他分类下查找"
      >
        <template #extra>
          <div class="empty-actions" style="margin-top: 12px; display: flex; gap: 8px; justify-content: center;">
            <el-button v-if="activeType !== 'all'" type="primary" plain @click="selectType('all')">
              查看全部分类结果
            </el-button>
            <el-button @click="keyword = ''; handleSearchSubmit()">
              清空搜索词
            </el-button>
          </div>
        </template>
      </StateEmpty>

      <!-- 搜索结果列表 -->
      <template v-else>
        <div class="results-list">
          <div
            v-for="item in searchResults"
            :key="item.id"
            class="result-item"
            role="button"
            tabindex="0"
            @click="handleItemClick(item)"
            @keydown.enter="handleItemClick(item)"
          >
            <!-- 封面或用户头像 -->
            <div class="item-visual" :class="{ 'is-user': item.type === 'user' }">
              <img
                v-if="item.cover && !failedCovers.has(item.id)"
                :src="item.cover"
                class="item-img"
                :alt="item.title"
                loading="lazy"
                @error="failedCovers.add(item.id)"
              />
              <div v-else class="item-placeholder">
                <el-icon :size="28"><component :is="getItemBadge(item.type).icon" /></el-icon>
              </div>
              <span class="visual-badge" :class="getItemBadge(item.type).class">
                {{ getItemBadge(item.type).label }}
              </span>
            </div>

            <!-- 内容细节 -->
            <div class="item-detail">
              <h3 class="item-title" :title="item.title">
                {{ item.title }}
              </h3>
              <p v-if="item.summary" class="item-summary" :title="item.summary">
                {{ item.summary }}
              </p>

              <div class="item-meta">
                <div v-if="item.author" class="meta-author" @click="goAuthor(item.authorId, $event)">
                  <el-icon :size="13"><User /></el-icon>
                  <span>{{ item.author }}</span>
                </div>
                <span v-if="item.time" class="meta-date">
                  {{ formatRelativeTime(item.time) }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div v-if="total > pageSize" class="pagination-wrap">
          <Pagination
            :page-index="pageIndex"
            :page-size="pageSize"
            :total="total"
            @change="handlePageChange"
          />
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.search-page {
  min-height: calc(100vh - 64px);
  padding: 32px 0 60px;
  background: var(--bg-page);
}

.search-header-box {
  max-width: 960px;
  margin: 0 auto 28px;
  padding: 0 24px;
}

.search-input-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 20px;
}

.main-search-input {
  flex: 1;
}

.main-search-input :deep(.el-input__wrapper) {
  border-radius: 24px;
  padding: 4px 18px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
}

.submit-btn {
  padding: 10px 28px;
  border-radius: 24px;
  border: none;
  background: #00aeec;
  color: #ffffff;
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.2s ease;
}

.submit-btn:hover {
  background: #009cd6;
}

.type-tabs {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.type-tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 16px;
  border-radius: 20px;
  border: 1px solid transparent;
  background: var(--bg-card);
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
}

.type-tab-btn:hover {
  color: #00aeec;
}

.type-tab-btn.is-active {
  color: #ffffff;
  background: #00aeec;
}

.search-content-box {
  max-width: 960px;
  margin: 0 auto;
  padding: 0 24px;
}

.search-summary {
  margin-bottom: 20px;
  font-size: 14px;
  color: var(--text-secondary);
}

.highlight-num {
  color: #00aeec;
  font-weight: 600;
}

.results-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.result-item {
  display: flex;
  gap: 18px;
  padding: 16px;
  background: var(--bg-card);
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  cursor: pointer;
  transition: all 0.2s ease;
  border: 1px solid transparent;
}

.result-item:hover,
.result-item:focus-visible {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.07);
  border-color: rgba(0, 174, 236, 0.35);
  outline: none;
}

.item-visual {
  position: relative;
  flex-shrink: 0;
  width: 180px;
  height: 108px;
  border-radius: 8px;
  overflow: hidden;
  background: #f1f2f3;
}

.item-visual.is-user {
  width: 80px;
  height: 80px;
  border-radius: 50%;
  align-self: center;
}

.item-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.item-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, rgba(0, 174, 236, 0.08) 0%, rgba(0, 119, 250, 0.12) 100%);
  color: #00aeec;
}

.visual-badge {
  position: absolute;
  top: 6px;
  left: 6px;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 500;
  color: #ffffff;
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

.badge-post,
.badge-space {
  background: rgba(236, 72, 153, 0.85);
}

.badge-podcast {
  background: rgba(139, 92, 246, 0.85);
}

.badge-mall {
  background: rgba(239, 68, 68, 0.85);
}

.badge-game {
  background: rgba(6, 182, 212, 0.85);
}

.badge-user {
  background: rgba(99, 102, 241, 0.85);
}

.badge-default {
  background: rgba(100, 116, 139, 0.85);
}

.item-detail {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

.item-title {
  margin: 0 0 8px;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--text-primary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.result-item:hover .item-title {
  color: #00aeec;
}

.item-summary {
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.item-meta {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: auto;
  font-size: 12px;
  color: var(--text-secondary);
}

.meta-author {
  display: flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
}

.meta-author:hover {
  color: #00aeec;
}

.pagination-wrap {
  display: flex;
  justify-content: center;
  margin-top: 36px;
}

@media (max-width: 640px) {
  .result-item {
    flex-direction: column;
  }
  .item-visual {
    width: 100%;
    height: 160px;
  }
}
</style>
