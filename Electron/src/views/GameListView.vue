<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';

import * as gameApi from '@/api/modules/game';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import type { GameDto } from '@/types/game';

/** 游戏库：全部 / 我的关注两个来源，关键词搜索 + 加载更多，数据对齐 Core /v1/games */

const router = useRouter();

const PAGE_SIZE = 18;

const source = ref<'all' | 'following'>('all');
const keyword = ref('');
const items = ref<GameDto[]>([]);
const totalCount = ref(0);
const pageIndex = ref(1);
const loading = ref(true);
const loadingMore = ref(false);
const failed = ref(false);

const hasMore = computed(() => items.value.length < totalCount.value);

async function load() {
  pageIndex.value = 1;
  loading.value = true;
  failed.value = false;
  try {
    if (source.value === 'following') {
      const list = await gameApi.getFollowing();
      items.value = list;
      totalCount.value = list.length;
    } else {
      const result = await gameApi.getGames({
        pageIndex: 1,
        pageSize: PAGE_SIZE,
        keyword: keyword.value.trim() || undefined,
      });
      items.value = result.items;
      totalCount.value = result.totalCount;
    }
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function loadMore() {
  if (loadingMore.value || !hasMore.value || source.value !== 'all') return;
  loadingMore.value = true;
  try {
    const next = pageIndex.value + 1;
    const result = await gameApi.getGames({
      pageIndex: next,
      pageSize: PAGE_SIZE,
      keyword: keyword.value.trim() || undefined,
    });
    items.value = [...items.value, ...result.items];
    totalCount.value = result.totalCount;
    pageIndex.value = next;
  } finally {
    loadingMore.value = false;
  }
}

watch(source, () => {
  void load();
});

function search() {
  source.value = 'all';
  void load();
}

onMounted(() => {
  void load();
});
</script>

<template>
  <div class="game-page">
    <div class="inner">
      <header class="head">
        <div class="head-titles">
          <h2 class="page-title">游戏</h2>
          <p class="page-subtitle">游戏库浏览与关注</p>
        </div>
        <div class="head-actions">
          <el-radio-group v-model="source" size="small">
            <el-radio-button value="all">全部</el-radio-button>
            <el-radio-button value="following">我的关注</el-radio-button>
          </el-radio-group>
          <el-input
            v-model="keyword"
            size="small"
            clearable
            placeholder="搜索游戏..."
            @keyup.enter="search"
            @clear="search"
          />
        </div>
      </header>

      <StateLoading v-if="loading" :rows="4" />
      <StateError v-else-if="failed" description="游戏列表加载失败" @retry="load" />
      <StateEmpty v-else-if="!items.length" :description="source === 'following' ? '还没有关注的游戏' : '没有找到相关游戏'" />
      <template v-else>
        <div class="game-grid">
          <article
            v-for="game in items"
            :key="game.id"
            class="game-card"
            @click="router.push({ name: 'game-detail', params: { id: game.id } })"
          >
            <div class="cover-wrap">
              <img v-if="game.cover" :src="game.cover" :alt="game.name" class="cover" />
              <span v-else class="cover cover-placeholder">{{ game.name.slice(0, 2) }}</span>
              <span v-if="game.followed" class="followed-tag">已关注</span>
            </div>
            <div class="card-main">
              <h3 class="game-name ellipsis-1">{{ game.name }}</h3>
              <span v-if="game.nameEn" class="game-name-en ellipsis-1">{{ game.nameEn }}</span>
              <div class="card-meta">
                <span class="score">{{ game.score > 0 ? game.score.toFixed(1) : '暂无评分' }}</span>
                <span class="follow-count">{{ game.followCount }} 人关注</span>
              </div>
            </div>
          </article>
        </div>
        <div v-if="hasMore && source === 'all'" class="load-more">
          <el-button :loading="loadingMore" @click="loadMore">加载更多</el-button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.game-page {
  height: 100%;
  overflow: auto;
  background: var(--bg-app);
}

.inner {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 1400px;
  margin: 0 auto;
  padding: 20px 24px 32px;
}

.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.head-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.page-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
}

.page-subtitle {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.game-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 14px;
}

.game-card {
  border: 1px solid var(--border-line);
  border-radius: 10px;
  background: var(--bg-panel);
  overflow: hidden;
  cursor: pointer;
  transition: transform 0.15s, box-shadow 0.15s;
}

.game-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--el-box-shadow-light);
}

.cover-wrap {
  position: relative;
  aspect-ratio: 3 / 4;
  background: var(--bg-panel-subtle);
}

.cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.cover-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  font-weight: 600;
  color: var(--text-placeholder);
}

.followed-tag {
  position: absolute;
  top: 8px;
  right: 8px;
  padding: 1px 8px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 11px;
}

.card-main {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 10px 12px 12px;
}

.game-name {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.game-name-en {
  font-size: 11px;
  color: var(--text-secondary);
}

.card-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 2px;
}

.score {
  font-size: 13px;
  font-weight: 700;
  color: var(--el-color-warning);
}

.follow-count {
  font-size: 11px;
  color: var(--text-placeholder);
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 4px 0;
}
</style>
