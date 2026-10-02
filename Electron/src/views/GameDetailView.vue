<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { Star, StarFilled } from '@element-plus/icons-vue';

import * as gameApi from '@/api/modules/game';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import type { GameDetailDto } from '@/types/game';

/** 游戏详情：资料、平台、社区关联与关注，数据对齐 Core /v1/games/{id} */

const router = useRouter();

const gameId = computed(() => String(router.currentRoute.value.params.id ?? ''));

const game = ref<GameDetailDto | null>(null);
const loading = ref(true);
const failed = ref(false);
const acting = ref(false);

function formatScore(value: number): string {
  return value > 0 ? value.toFixed(1) : '暂无评分';
}

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    game.value = await gameApi.getGame(gameId.value);
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function toggleFollow() {
  if (!game.value || acting.value) return;
  acting.value = true;
  try {
    if (game.value.followed) {
      await gameApi.unfollow(game.value.id);
      game.value.followed = false;
      game.value.followCount = Math.max(0, game.value.followCount - 1);
      ElMessage.success('已取消关注');
    } else {
      await gameApi.follow(game.value.id);
      game.value.followed = true;
      game.value.followCount += 1;
      ElMessage.success('已关注');
    }
  } finally {
    acting.value = false;
  }
}

function openCommunity() {
  if (!game.value?.community) return;
  const { forumBoardId, chatSessionId } = game.value.community;
  if (chatSessionId) {
    router.push({ name: 'messages', query: { sessionId: chatSessionId } });
    return;
  }
  if (forumBoardId) {
    router.push({ name: 'forum' });
  }
}

onMounted(() => {
  void load();
});
</script>

<template>
  <div class="game-detail-page">
    <div class="inner">
      <nav class="breadcrumb">
        <a @click="router.push({ name: 'game' })">游戏</a>
        <span class="sep">/</span>
        <span class="current">{{ game?.name ?? '游戏详情' }}</span>
      </nav>

      <StateLoading v-if="loading" :rows="5" />
      <StateError v-else-if="failed" description="游戏加载失败" @retry="load" />
      <StateEmpty v-else-if="!game" description="游戏不存在" />
      <template v-else>
        <section class="hero-card">
          <div class="cover-wrap">
            <img v-if="game.cover" :src="game.cover" :alt="game.name" class="cover" />
            <span v-else class="cover cover-placeholder">{{ game.name.slice(0, 2) }}</span>
          </div>
          <div class="info-main">
            <h1 class="game-name">
              {{ game.name }}
              <span v-if="game.nameEn" class="name-en">{{ game.nameEn }}</span>
            </h1>

            <div class="stat-row">
              <span class="score">{{ formatScore(game.score) }}</span>
              <span class="follow-count">{{ game.followCount }} 人关注</span>
              <el-button
                size="small"
                :type="game.followed ? 'warning' : 'primary'"
                :icon="game.followed ? StarFilled : Star"
                :loading="acting"
                @click="toggleFollow"
              >
                {{ game.followed ? '已关注' : '关注' }}
              </el-button>
            </div>

            <dl class="meta-list">
              <div v-if="game.developer">
                <dt>开发商</dt>
                <dd>{{ game.developer }}</dd>
              </div>
              <div v-if="game.publisher">
                <dt>发行商</dt>
                <dd>{{ game.publisher }}</dd>
              </div>
              <div v-if="game.releaseDate">
                <dt>发行日期</dt>
                <dd>{{ game.releaseDate }}</dd>
              </div>
              <div v-if="game.platforms.length">
                <dt>平台</dt>
                <dd>{{ game.platforms.map((p) => p.platform).join(' / ') }}</dd>
              </div>
            </dl>

            <div v-if="game.community && (game.community.chatSessionId || game.community.forumBoardId)" class="community-row">
              <el-button size="small" @click="openCommunity">进入游戏社区</el-button>
            </div>
          </div>
        </section>

        <section v-if="game.description" class="card">
          <h3 class="card-title">游戏介绍</h3>
          <p class="description">{{ game.description }}</p>
        </section>

        <section v-if="game.platforms.length" class="card">
          <h3 class="card-title">发售平台</h3>
          <ul class="platform-list">
            <li v-for="p in game.platforms" :key="p.platform + p.externalId" class="platform-item">
              <span class="platform-name">{{ p.platform }}</span>
              <a v-if="p.url" :href="p.url" target="_blank" rel="noopener noreferrer" class="platform-link">
                商店页面
              </a>
            </li>
          </ul>
        </section>

        <section v-if="game.officialUrl" class="card">
          <h3 class="card-title">官方网站</h3>
          <a :href="game.officialUrl" target="_blank" rel="noopener noreferrer" class="official-link">
            {{ game.officialUrl }}
          </a>
        </section>
      </template>
    </div>
  </div>
</template>

<style scoped>
.game-detail-page {
  height: 100%;
  overflow: auto;
  background: var(--bg-app);
}

.inner {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 960px;
  margin: 0 auto;
  padding: 20px 24px 32px;
}

.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-secondary);
}

.breadcrumb a {
  cursor: pointer;
}

.breadcrumb a:hover {
  color: var(--el-color-primary);
}

.breadcrumb .sep {
  opacity: 0.5;
}

.breadcrumb .current {
  color: var(--text-primary);
  font-weight: 500;
}

.hero-card {
  display: flex;
  gap: 24px;
  padding: 20px;
  border: 1px solid var(--border-line);
  border-radius: 10px;
  background: var(--bg-panel);
}

.cover-wrap {
  width: 220px;
  flex: none;
  aspect-ratio: 3 / 4;
  border-radius: 10px;
  overflow: hidden;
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
  font-size: 28px;
  font-weight: 600;
  color: var(--text-placeholder);
}

.info-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.game-name {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1.4;
}

.name-en {
  margin-left: 8px;
  font-size: 14px;
  font-weight: 400;
  color: var(--text-secondary);
}

.stat-row {
  display: flex;
  align-items: center;
  gap: 14px;
}

.score {
  font-size: 20px;
  font-weight: 700;
  color: var(--el-color-warning);
}

.follow-count {
  font-size: 13px;
  color: var(--text-secondary);
}

.meta-list {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 24px;
}

.meta-list div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.meta-list dt {
  font-size: 11px;
  color: var(--text-secondary);
}

.meta-list dd {
  margin: 0;
  font-size: 13px;
  color: var(--text-primary);
}

.community-row {
  padding-top: 2px;
}

.card {
  padding: 16px 18px;
  border: 1px solid var(--border-line);
  border-radius: 10px;
  background: var(--bg-panel);
}

.card-title {
  margin: 0 0 10px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.description {
  margin: 0;
  font-size: 13px;
  line-height: 1.8;
  color: var(--text-regular);
  white-space: pre-wrap;
}

.platform-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.platform-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;
}

.platform-name {
  color: var(--text-primary);
}

.platform-link {
  color: var(--el-color-primary);
}

.official-link {
  font-size: 13px;
  color: var(--el-color-primary);
  word-break: break-all;
}
</style>
