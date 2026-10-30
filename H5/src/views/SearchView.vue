<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import * as searchApi from '@/api/modules/search';
import StateBlock from '@/components/StateBlock.vue';
import { useAuthStore } from '@/stores/auth';
import type { HotSearchDto, SearchHistoryDto, SearchItemDto } from '@/types/search';

const router = useRouter();
const authStore = useAuthStore();
const keyword = ref('');
const contentType = ref<string>();
const items = ref<SearchItemDto[]>([]);
const hot = ref<HotSearchDto[]>([]);
const history = ref<SearchHistoryDto[]>([]);
const suggestions = ref<string[]>([]);
const loading = ref(false);
const searched = ref(false);
const error = ref(false);

const tabs = [
  { text: '综合', value: undefined },
  { text: '用户', value: 'user' },
  { text: '视频', value: 'video' },
  { text: '博客', value: 'blog' },
  { text: '论坛', value: 'forum' },
  { text: '动态', value: 'space' },
  { text: '播客', value: 'podcast' },
];

const showLanding = computed(() => !searched.value && !keyword.value.trim());

async function loadLanding(): Promise<void> {
  hot.value = await searchApi.getHot().catch(() => []);
  history.value = authStore.isLogin ? await searchApi.getHistory().catch(() => []) : [];
}

/** 切换分类或连续搜索时先发的请求可能后到，用票号丢弃旧结果 */
let searchTicket = 0;
let suggestTicket = 0;

async function runSearch(value = keyword.value): Promise<void> {
  const text = value.trim();
  if (!text) return;
  keyword.value = text;
  const ticket = ++searchTicket;
  loading.value = true;
  error.value = false;
  searched.value = true;
  suggestions.value = [];
  try {
    const result = await searchApi.search(text, contentType.value, 1, 30);
    if (ticket !== searchTicket) return;
    items.value = result.items;
  } catch {
    if (ticket === searchTicket) {
      error.value = true;
      items.value = [];
    }
  } finally {
    if (ticket === searchTicket) loading.value = false;
  }
}

async function onInput(value: string): Promise<void> {
  keyword.value = value;
  const ticket = ++suggestTicket;
  if (!value.trim()) {
    searched.value = false;
    items.value = [];
    suggestions.value = [];
    return;
  }
  const next = await searchApi.getSuggestions(value, 8).catch(() => suggestions.value);
  if (ticket === suggestTicket) suggestions.value = next;
}

async function switchType(value?: string): Promise<void> {
  contentType.value = value;
  if (searched.value) await runSearch();
}

async function clearHistory(): Promise<void> {
  try {
    await searchApi.clearHistory();
    history.value = [];
  } catch {
    // 失败提示由请求层统一给出，保留本地历史以便重试
  }
}

function openItem(item: SearchItemDto): void {
  const targets: Record<string, { name: string; params: Record<string, string> }> = {
    user: { name: 'user-home', params: { userId: item.id } },
    video: { name: 'video-detail', params: { id: item.id } },
    blog: { name: 'blog-detail', params: { id: item.id } },
    forum: { name: 'topic-detail', params: { id: item.id } },
    feed: { name: 'feed-detail', params: { id: item.id } },
    space: { name: 'feed-detail', params: { id: item.id } },
    podcast: { name: 'podcast-detail', params: { id: item.id } },
  };
  const target = targets[item.type];
  if (target) router.push(target);
}

onMounted(loadLanding);
</script>

<template>
  <div class="search-page">
    <header class="search-head">
      <van-search
        :model-value="keyword"
        autofocus
        show-action
        placeholder="搜索用户、视频、博客、论坛…"
        @update:model-value="onInput"
        @search="runSearch"
        @cancel="router.back()"
      />
    </header>

    <main class="page search-main">
      <template v-if="showLanding">
        <section v-if="hot.length" class="search-section">
          <h2>热搜</h2>
          <div class="chip-list">
            <button v-for="item in hot" :key="item.keyword" class="chip" @click="runSearch(item.keyword)">
              {{ item.keyword }}
            </button>
          </div>
        </section>

        <section v-if="history.length" class="search-section">
          <div class="section-head">
            <h2>搜索历史</h2>
            <button class="text-action" @click="clearHistory">清空</button>
          </div>
          <div class="chip-list">
            <button v-for="item in history" :key="item.keyword" class="chip" @click="runSearch(item.keyword)">
              {{ item.keyword }}
            </button>
          </div>
        </section>
      </template>

      <div v-else-if="suggestions.length && !searched" class="suggestions">
        <button v-for="item in suggestions" :key="item" @click="runSearch(item)">{{ item }}</button>
      </div>

      <template v-if="searched">
        <div class="type-tabs">
          <button
            v-for="tab in tabs"
            :key="tab.text"
            :class="['type-tab', { active: contentType === tab.value }]"
            @click="switchType(tab.value)"
          >
            {{ tab.text }}
          </button>
        </div>

        <StateBlock :loading="loading" :error="error" :empty="!loading && !error && items.length === 0" empty-text="没有找到相关内容" @retry="runSearch">
          <div class="result-list">
            <button v-for="item in items" :key="`${item.type}-${item.id}`" class="result-row" @click="openItem(item)">
              <img v-if="item.cover" :src="item.cover" class="result-cover" alt="" />
              <div class="result-main">
                <div class="result-meta"><span>{{ item.type }}</span><span v-if="item.author">{{ item.author }}</span></div>
                <strong>{{ item.title }}</strong>
                <p v-if="item.summary">{{ item.summary }}</p>
              </div>
            </button>
          </div>
        </StateBlock>
      </template>
    </main>
  </div>
</template>

<style scoped>
.search-head { position: sticky; top: 0; z-index: 5; background: var(--h5-bg); border-bottom: 1px solid var(--h5-border); }
.search-main { padding-top: 12px; }
.search-section { margin-bottom: 24px; }
.search-section h2 { margin: 0 0 12px; font-size: 16px; }
.section-head { display: flex; align-items: center; justify-content: space-between; }
.chip-list { display: flex; flex-wrap: wrap; gap: 8px; }
.chip, .type-tab, .text-action, .suggestions button, .result-row { border: 0; background: none; font: inherit; }
.chip { padding: 7px 11px; border-radius: 6px; background: var(--h5-fill); color: var(--h5-text); }
.text-action { color: var(--h5-text-secondary); }
.suggestions button { display: block; width: 100%; min-height: 44px; text-align: left; border-bottom: 1px solid var(--h5-border); }
.type-tabs { display: flex; gap: 4px; overflow-x: auto; margin-bottom: 12px; }
.type-tab { flex: none; padding: 7px 10px; color: var(--h5-text-secondary); border-radius: 6px; }
.type-tab.active { background: var(--h5-fill); color: var(--h5-text); font-weight: 600; }
.result-row { display: flex; width: 100%; gap: 12px; padding: 14px 0; text-align: left; border-bottom: 1px solid var(--h5-border); }
.result-cover { width: 88px; height: 64px; flex: none; object-fit: cover; border-radius: 6px; }
.result-main { min-width: 0; flex: 1; }
.result-meta { display: flex; gap: 8px; margin-bottom: 4px; font-size: 12px; color: var(--h5-text-secondary); }
.result-main strong { display: block; font-size: 15px; }
.result-main p { margin: 5px 0 0; color: var(--h5-text-secondary); font-size: 13px; line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
</style>
