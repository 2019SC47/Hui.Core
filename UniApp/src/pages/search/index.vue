<template>
  <view class="page">
    <view class="search-bar">
      <input
        v-model="keyword"
        class="search-input"
        confirm-type="search"
        placeholder="搜索用户、博客、论坛、动态…"
        @input="handleInput"
        @confirm="runSearch(keyword)"
      />
      <text class="search-action" @tap="runSearch(keyword)">搜索</text>
    </view>

    <template v-if="!searched && !keyword.trim()">
      <view v-if="hot.length" class="section">
        <text class="section__title">热搜</text>
        <view class="chips">
          <view v-for="item in hot" :key="item.keyword" class="chip" @tap="runSearch(item.keyword)">
            <text>{{ item.keyword }}</text>
          </view>
        </view>
      </view>

      <view v-if="history.length" class="section">
        <view class="section__head">
          <text class="section__title">搜索历史</text>
          <text class="section__action" @tap="clearSearchHistory">清空</text>
        </view>
        <view class="chips">
          <view v-for="item in history" :key="item.keyword" class="chip" @tap="runSearch(item.keyword)">
            <text>{{ item.keyword }}</text>
          </view>
        </view>
      </view>
    </template>

    <view v-else-if="suggestions.length && !searched" class="suggestions">
      <view v-for="item in suggestions" :key="item" class="suggestion" @tap="runSearch(item)">
        <text>{{ item }}</text>
      </view>
    </view>

    <template v-if="searched">
      <scroll-view scroll-x class="tabs" :show-scrollbar="false">
        <view class="tabs__inner">
          <view
            v-for="tab in tabs"
            :key="tab.text"
            :class="['tab', { 'is-active': contentType === tab.value }]"
            @tap="switchType(tab.value)"
          >
            <text>{{ tab.text }}</text>
          </view>
        </view>
      </scroll-view>

      <state-block
        :state="state"
        empty-text="没有找到相关内容"
        error-text="搜索失败"
        @retry="runSearch(keyword)"
      >
        <view class="results">
          <view
            v-for="item in items"
            :key="`${item.type}-${item.id}`"
            class="result"
            hover-class="hui-press"
            @tap="openItem(item)"
          >
            <image v-if="item.cover" class="result__cover" :src="item.cover" mode="aspectFill" />
            <view class="result__main">
              <view class="result__meta">
                <text>{{ item.type }}</text>
                <text v-if="item.author">{{ item.author }}</text>
              </view>
              <text class="result__title">{{ item.title }}</text>
              <text v-if="item.summary" class="result__summary">{{ item.summary }}</text>
            </view>
          </view>
        </view>
      </state-block>
    </template>
  </view>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import StateBlock from '@/components/state-block/state-block.vue';
import * as searchApi from '@/api/search';
import type { HotSearchItem, SearchHistoryItem, SearchItem } from '@/api/search';
import { useAuthStore } from '@/stores/auth';
import { navigateTo } from '@/utils/navigate';

type BlockState = 'ready' | 'loading' | 'empty' | 'error';

const authStore = useAuthStore();
const keyword = ref('');
const contentType = ref<string>();
const hot = ref<HotSearchItem[]>([]);
const history = ref<SearchHistoryItem[]>([]);
const suggestions = ref<string[]>([]);
const items = ref<SearchItem[]>([]);
const searched = ref(false);
const state = ref<BlockState>('ready');

const tabs = [
  { text: '综合', value: undefined },
  { text: '用户', value: 'user' },
  { text: '视频', value: 'video' },
  { text: '博客', value: 'blog' },
  { text: '论坛', value: 'forum' },
  { text: '动态', value: 'space' },
  { text: '播客', value: 'podcast' },
];

async function loadLanding(): Promise<void> {
  hot.value = await searchApi.getHot().catch(() => []);
  history.value = authStore.isLogin ? await searchApi.getHistory().catch(() => []) : [];
}

async function handleInput(): Promise<void> {
  const value = keyword.value.trim();
  if (!value) {
    suggestions.value = [];
    searched.value = false;
    items.value = [];
    return;
  }
  searched.value = false;
  suggestions.value = await searchApi.getSuggestions(value).catch(() => []);
}

async function runSearch(value: string): Promise<void> {
  const text = value.trim();
  if (!text) return;
  keyword.value = text;
  searched.value = true;
  suggestions.value = [];
  state.value = 'loading';
  try {
    const result = await searchApi.search(text, contentType.value);
    items.value = result.items;
    state.value = items.value.length ? 'ready' : 'empty';
  } catch {
    items.value = [];
    state.value = 'error';
  }
}

async function switchType(value?: string): Promise<void> {
  contentType.value = value;
  await runSearch(keyword.value);
}

async function clearSearchHistory(): Promise<void> {
  await searchApi.clearHistory();
  history.value = [];
}

function openItem(item: SearchItem): void {
  if (item.type === 'user') navigateTo(`/pages/space/user?userId=${item.id}`);
  else if (item.type === 'blog') navigateTo(`/pages/blog/detail?id=${item.id}`);
  else if (item.type === 'forum') navigateTo(`/pages/forum/detail?id=${item.id}`);
  else if (item.type === 'space') navigateTo(`/pages/space/detail?id=${item.id}`);
  else if (item.type === 'video') navigateTo(`/pages/video/detail?id=${item.id}`);
  else if (item.type === 'podcast') navigateTo(`/pages/podcast/detail?id=${item.id}`);
}

onMounted(loadLanding);
</script>

<style lang="scss" scoped>
.page { min-height: 100vh; padding: $hui-spacing-base $hui-gap-page-x $hui-spacing-xl; background: $hui-bg-color-page; }
.search-bar { display: flex; align-items: center; gap: $hui-spacing-sm; }
.search-input { flex: 1; min-width: 0; height: $hui-tap-height; padding: 0 $hui-spacing-base; background: $hui-bg-color; border: $hui-hairline; border-radius: $hui-radius-base; font-size: $hui-font-size-sm; }
.search-action { flex: none; color: $hui-color-primary; font-size: $hui-font-size-sm; }
.section { margin-top: $hui-spacing-lg; }
.section__head { display: flex; align-items: center; justify-content: space-between; }
.section__title { font-size: $hui-font-size-base; font-weight: $hui-font-weight-semibold; }
.section__action { font-size: $hui-font-size-xs; color: $hui-text-color-secondary; }
.chips { display: flex; flex-wrap: wrap; gap: $hui-spacing-sm; margin-top: $hui-spacing-sm; }
.chip { padding: $hui-spacing-xs $hui-spacing-sm; background: $hui-bg-color; border: $hui-hairline; border-radius: $hui-radius-base; font-size: $hui-font-size-sm; }
.suggestions { margin-top: $hui-spacing-sm; background: $hui-bg-color; border-radius: $hui-radius-base; }
.suggestion { min-height: $hui-tap-height; display: flex; align-items: center; padding: 0 $hui-spacing-base; border-bottom: $hui-hairline; font-size: $hui-font-size-sm; }
.tabs { margin: $hui-spacing-base 0; white-space: nowrap; }
.tabs__inner { display: inline-flex; gap: $hui-spacing-xs; }
.tab { padding: $hui-spacing-xs $hui-spacing-sm; border-radius: $hui-radius-base; font-size: $hui-font-size-sm; color: $hui-text-color-secondary; }
.tab.is-active { background: $hui-bg-color; color: $hui-text-color; font-weight: $hui-font-weight-semibold; }
.result { display: flex; gap: $hui-spacing-sm; padding: $hui-spacing-base 0; border-bottom: $hui-hairline; }
.result__cover { flex: none; width: 176rpx; height: 128rpx; border-radius: $hui-radius-base; background: $hui-bg-color-page; }
.result__main { flex: 1; min-width: 0; }
.result__meta { display: flex; gap: $hui-spacing-sm; margin-bottom: $hui-spacing-xs; font-size: $hui-font-size-xs; color: $hui-text-color-secondary; }
.result__title { display: block; font-size: $hui-font-size-base; font-weight: $hui-font-weight-semibold; color: $hui-text-color; }
.result__summary { display: -webkit-box; margin-top: $hui-spacing-xs; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; font-size: $hui-font-size-xs; line-height: $hui-line-height-base; color: $hui-text-color-secondary; }
</style>
