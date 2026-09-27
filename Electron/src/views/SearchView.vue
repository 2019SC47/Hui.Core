<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Search } from '@element-plus/icons-vue';

import * as searchApi from '@/api/modules/search';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import UserAvatar from '@/components/UserAvatar.vue';
import { useAuthStore } from '@/stores/auth';
import { SEARCH_TYPES, type HotSearchDto, type SearchHistoryDto, type SearchItemDto } from '@/types/search';
import { formatRelativeTime } from '@/utils/format';
import { routeForSearchItem, typeLabel } from '@/utils/search';

/** 全局搜索：走 Core /api/v1/search，支持热搜、历史与类型筛选 */

const PAGE_SIZE = 20;

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const keywordInput = ref(String(route.query.q ?? ''));
const keyword = ref(String(route.query.q ?? ''));
const contentType = ref(String(route.query.type ?? ''));
const items = ref<SearchItemDto[]>([]);
const total = ref(0);
const pageIndex = ref(1);
const loading = ref(false);
const error = ref('');
const hot = ref<HotSearchDto[]>([]);
const history = ref<SearchHistoryDto[]>([]);
const suggestions = ref<string[]>([]);

const hasMore = computed(() => items.value.length < total.value);

async function runSearch(reset = false) {
  if (reset) {
    pageIndex.value = 1;
    loading.value = true;
  }
  error.value = '';
  if (!keyword.value) {
    items.value = [];
    total.value = 0;
    loading.value = false;
    return;
  }
  try {
    const page = await searchApi.search({
      keyword: keyword.value,
      contentType: contentType.value || undefined,
      pageIndex: pageIndex.value,
      pageSize: PAGE_SIZE,
    });
    items.value = pageIndex.value === 1 ? page.items : [...items.value, ...page.items];
    total.value = page.totalCount;
  } catch {
    error.value = '搜索失败，请稍后重试';
  } finally {
    loading.value = false;
  }
}

function submit(value?: string) {
  if (typeof value === 'string') {
    keywordInput.value = value;
  }
  keyword.value = keywordInput.value.trim();
  suggestions.value = [];
  void runSearch(true);
  void loadHistory();
}

function selectType(key: string) {
  contentType.value = contentType.value === key ? '' : key;
  void runSearch(true);
}

function open(item: SearchItemDto) {
  void router.push(routeForSearchItem(item, keyword.value));
}

async function loadHot() {
  try {
    hot.value = await searchApi.getHotKeywords(10);
  } catch {
    hot.value = [];
  }
}

async function loadHistory() {
  if (!auth.isLogin) {
    return;
  }
  try {
    history.value = await searchApi.getHistory(10);
  } catch {
    history.value = [];
  }
}

async function clearHistory() {
  await searchApi.clearHistory();
  history.value = [];
}

/** 输入时联想，选中即搜 */
let suggestTimer: number | undefined;
function onInput() {
  if (suggestTimer) {
    window.clearTimeout(suggestTimer);
  }
  const value = keywordInput.value.trim();
  if (!value) {
    suggestions.value = [];
    return;
  }
  suggestTimer = window.setTimeout(async () => {
    try {
      suggestions.value = await searchApi.getSuggestions(value, 8);
    } catch {
      suggestions.value = [];
    }
  }, 300);
}

onMounted(async () => {
  void loadHot();
  void loadHistory();
  if (keyword.value) {
    void runSearch(true);
  }
});

watch(
  () => route.query.q,
  (value) => {
    const next = String(value ?? '');
    if (next !== keyword.value) {
      keyword.value = next;
      keywordInput.value = next;
      void runSearch(true);
    }
  },
);
</script>

<template>
  <div class="search-page">
    <div class="inner">
      <header class="head">
        <h2 class="page-title">搜索</h2>
        <p class="page-subtitle">跨博客、论坛、动态、视频与用户的统一检索</p>
      </header>

      <div class="search-box">
        <el-input
          v-model="keywordInput"
          size="large"
          placeholder="搜索内容、作者或关键词..."
          :prefix-icon="Search"
          clearable
          @keyup.enter="submit()"
          @input="onInput"
          @clear="submit('')"
        />
        <el-button type="primary" size="large" @click="submit()">搜索</el-button>
      </div>

      <div v-if="suggestions.length" class="suggest-card">
        <button
          v-for="item in suggestions"
          :key="item"
          type="button"
          class="suggest-item"
          @click="submit(item)"
        >
          {{ item }}
        </button>
      </div>

      <div class="type-bar">
        <button
          type="button"
          class="pill"
          :class="{ active: contentType === '' }"
          @click="selectType('')"
        >
          全部类型
        </button>
        <button
          v-for="type in SEARCH_TYPES"
          :key="type.key"
          type="button"
          class="pill"
          :class="{ active: contentType === type.key }"
          @click="selectType(type.key)"
        >
          {{ type.label }}
        </button>
      </div>

      <template v-if="!keyword">
        <div class="discover">
          <section v-if="hot.length" class="panel">
            <h3 class="panel-title">热搜榜</h3>
            <button
              v-for="(item, index) in hot"
              :key="item.keyword"
              type="button"
              class="hot-row"
              @click="submit(item.keyword)"
            >
              <span class="rank" :class="{ top: index < 3 }">{{ index + 1 }}</span>
              <span class="hot-word ellipsis-1">{{ item.keyword }}</span>
              <span class="hot-count">{{ item.count }}</span>
            </button>
          </section>
          <section v-if="history.length" class="panel">
            <div class="panel-head">
              <h3 class="panel-title">搜索历史</h3>
              <button type="button" class="link-btn" @click="clearHistory">清空</button>
            </div>
            <div class="chip-row">
              <button
                v-for="item in history"
                :key="item.keyword"
                type="button"
                class="chip"
                @click="submit(item.keyword)"
              >
                {{ item.keyword }}
              </button>
            </div>
          </section>
        </div>
      </template>

      <StateLoading v-else-if="loading" :rows="6" />
      <StateError v-else-if="error" :description="error" @retry="runSearch(true)" />
      <StateEmpty v-else-if="!items.length" :description="`没有找到与「${keyword}」相关的内容`" />

      <template v-else>
        <p class="result-count">找到 {{ total }} 条结果</p>
        <div class="result-list">
          <article v-for="item in items" :key="`${item.type}-${item.id}`" class="result-row" @click="open(item)">
            <div class="result-cover">
              <img v-if="item.cover" :src="item.cover" :alt="item.title" loading="lazy" />
              <span v-else class="cover-text">{{ typeLabel(item.type) }}</span>
            </div>
            <div class="result-main">
              <h3 class="result-title ellipsis-1">{{ item.title }}</h3>
              <p v-if="item.summary" class="result-summary ellipsis-2">{{ item.summary }}</p>
              <div class="result-meta">
                <span class="type-tag">{{ typeLabel(item.type) }}</span>
                <template v-if="item.author">
                  <UserAvatar :name="item.author" :size="18" />
                  <span class="author ellipsis-1">{{ item.author }}</span>
                </template>
                <span>{{ formatRelativeTime(item.time) }}</span>
              </div>
            </div>
          </article>
        </div>
        <div v-if="hasMore" class="load-more">
          <el-button @click="pageIndex += 1; runSearch()">加载更多</el-button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.search-page {
  height: 100%;
  overflow: auto;
  background: var(--bg-app);
}

.inner {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 900px;
  margin: 0 auto;
  padding: 20px 24px 32px;
}

.search-box {
  display: flex;
  gap: 10px;
}

.suggest-card {
  display: flex;
  flex-direction: column;
  padding: 6px;
  border: 1px solid var(--border-line);
  border-radius: 12px;
  background: var(--bg-panel);
}

.suggest-item {
  padding: 7px 12px;
  border: none;
  background: transparent;
  color: var(--text-regular);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  border-radius: 8px;
  transition: background 0.15s ease;
}

.suggest-item:hover {
  background: var(--bg-hover);
}

.type-bar {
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

.pill.active {
  background: var(--el-color-primary);
  border-color: var(--el-color-primary);
  color: #fff;
}

.discover {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 14px;
}

.panel {
  padding: 14px 16px;
  border: 1px solid var(--border-line);
  border-radius: 12px;
  background: var(--bg-panel);
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.panel-title {
  margin: 0 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
}

.link-btn {
  padding: 0;
  border: none;
  background: transparent;
  font-size: 12px;
  color: var(--el-color-primary);
  cursor: pointer;
}

.hot-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 6px 0;
  border: none;
  background: transparent;
  font-size: 13px;
  color: var(--text-regular);
  cursor: pointer;
}

.hot-row:hover {
  color: var(--el-color-primary);
}

.rank {
  width: 18px;
  flex: none;
  font-size: 12px;
  font-weight: 700;
  color: var(--text-placeholder);
  font-variant-numeric: tabular-nums;
}

.rank.top {
  color: var(--el-color-primary);
}

.hot-word {
  flex: 1;
  min-width: 0;
  text-align: left;
}

.hot-count {
  flex: none;
  font-size: 11px;
  color: var(--text-placeholder);
}

.chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.chip {
  padding: 4px 10px;
  border-radius: 12px;
  border: 1px solid var(--border-line);
  background: var(--bg-panel-subtle);
  color: var(--text-secondary);
  font-size: 12px;
  cursor: pointer;
}

.chip:hover {
  color: var(--el-color-primary);
  border-color: var(--el-color-primary);
}

.result-count {
  margin: 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.result-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.result-row {
  display: flex;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--border-line);
  border-radius: 12px;
  background: var(--bg-panel);
  cursor: pointer;
  transition: transform 0.18s var(--ease-smooth), box-shadow 0.18s var(--ease-smooth);
}

.result-row:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
}

.result-cover {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 96px;
  height: 64px;
  flex: none;
  overflow: hidden;
  border-radius: 8px;
  background: var(--bg-panel-subtle);
}

.result-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-text {
  font-size: 12px;
  color: var(--text-placeholder);
}

.result-main {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  flex: 1;
}

.result-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.result-summary {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-regular);
}

.result-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: var(--text-secondary);
}

.type-tag {
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--bg-panel-subtle);
  color: var(--el-color-primary);
}

.author {
  max-width: 120px;
}
</style>
