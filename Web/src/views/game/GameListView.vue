<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { Search, Star, StarFilled, Trophy } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { followGame, getGames, unfollowGame } from '@/api/modules/game';
import { useAuthStore } from '@/stores/auth';
import type { GameDto } from '@/types/game';

const router = useRouter();
const auth = useAuthStore();

const games = ref<GameDto[]>([]);
const total = ref(0);
const pageIndex = ref(1);
const pageSize = ref(16);
const keyword = ref('');
const activePlatform = ref('');
const showOnlyFollowed = ref(false);

const loading = ref(false);
const error = ref<string | null>(null);
const followLoadingId = ref<string | null>(null);
const failedCovers = ref<Set<string>>(new Set());

const platforms = [
  { label: '全部平台', value: '' },
  { label: 'Steam', value: 'Steam' },
  { label: 'Epic', value: 'Epic' },
  { label: 'PlayStation', value: 'PlayStation' },
  { label: 'Xbox', value: 'Xbox' },
  { label: 'Switch', value: 'Switch' },
];

const displayedGames = computed(() => {
  if (showOnlyFollowed.value) {
    return games.value.filter((g) => g.followed);
  }
  return games.value;
});

async function loadData() {
  loading.value = true;
  error.value = null;
  try {
    const res = await getGames({
      pageIndex: pageIndex.value,
      pageSize: pageSize.value,
      keyword: keyword.value.trim() || undefined,
      platform: activePlatform.value || undefined,
    });
    games.value = res.items || [];
    total.value = res.totalCount || 0;
  } catch (err: unknown) {
    error.value = (err as Error)?.message || '加载游戏列表失败';
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  pageIndex.value = 1;
  void loadData();
}

function handlePlatformSelect(platform: string) {
  activePlatform.value = platform;
  pageIndex.value = 1;
  void loadData();
}

function handlePageChange(page: number) {
  pageIndex.value = page;
  void loadData();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function handleImageError(id: string) {
  failedCovers.value.add(id);
}

function goDetail(id: string) {
  router.push(`/game/${id}`);
}

async function handleToggleFollow(game: GameDto, e: Event) {
  e.stopPropagation();
  if (!auth.isLogin) {
    ElMessage.info('请先登录后再关注游戏');
    return;
  }
  if (followLoadingId.value) return;

  followLoadingId.value = game.id;
  const previousState = game.followed;
  const previousCount = game.followCount;

  // Optimistic update
  game.followed = !previousState;
  game.followCount = previousState ? Math.max(0, previousCount - 1) : previousCount + 1;

  try {
    if (previousState) {
      await unfollowGame(game.id);
      ElMessage.success(`已取消关注《${game.name}》`);
    } else {
      await followGame(game.id);
      ElMessage.success(`已关注《${game.name}》`);
    }
  } catch {
    // Rollback
    game.followed = previousState;
    game.followCount = previousCount;
    ElMessage.error(previousState ? '取消关注失败' : '关注游戏失败');
  } finally {
    followLoadingId.value = null;
  }
}

function formatScore(score: number): string {
  return score > 0 ? (score >= 10 ? (score / 10).toFixed(1) : score.toFixed(1)) : '暂无评分';
}

onMounted(() => {
  void loadData();
});
</script>

<template>
  <PageContainer>
    <div class="game-channel">
      <!-- 频道头部 -->
      <header class="channel-header">
        <div class="header-left">
          <div class="title-row">
            <el-icon class="title-icon"><Trophy /></el-icon>
            <h1 class="channel-title">游戏中心</h1>
          </div>
          <p class="channel-desc">探索热门游戏、跨平台成就与社区讨论板块</p>
        </div>

        <div class="header-search">
          <el-input
            v-model="keyword"
            placeholder="搜索游戏名称、发行商..."
            clearable
            :prefix-icon="Search"
            class="search-input"
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          >
            <template #append>
              <el-button @click="handleSearch">搜索</el-button>
            </template>
          </el-input>
        </div>
      </header>

      <!-- 平台筛选标签栏 -->
      <div class="filter-bar">
        <div class="platform-chips">
          <button
            v-for="p in platforms"
            :key="p.value"
            type="button"
            class="platform-chip"
            :class="{ active: activePlatform === p.value }"
            @click="handlePlatformSelect(p.value)"
          >
            {{ p.label }}
          </button>
        </div>

        <div v-if="auth.isLogin" class="filter-actions">
          <el-checkbox v-model="showOnlyFollowed" label="仅看我关注的" />
        </div>
      </div>

      <!-- 内容区 -->
      <StateLoading v-if="loading && !games.length" :rows="6" />

      <StateError
        v-else-if="error"
        :description="error"
        @retry="loadData"
      />

      <StateEmpty
        v-else-if="!displayedGames.length"
        :description="keyword ? '未找到符合条件的游戏' : '暂无游戏数据'"
      />

      <div v-else class="games-grid">
        <article
          v-for="game in displayedGames"
          :key="game.id"
          class="game-card"
          tabindex="0"
          role="button"
          :aria-label="`查看游戏详情：${game.name}`"
          @click="goDetail(game.id)"
          @keydown.enter.prevent="goDetail(game.id)"
          @keydown.space.prevent="goDetail(game.id)"
        >
          <!-- 封面图 -->
          <div class="card-cover-wrap">
            <img
              v-if="game.cover && !failedCovers.has(game.id)"
              :src="game.cover"
              :alt="game.name"
              class="card-cover"
              loading="lazy"
              @error="handleImageError(game.id)"
            />
            <div v-else class="card-cover-fallback">
              <el-icon :size="40" class="fallback-icon"><Trophy /></el-icon>
              <span class="fallback-text">{{ game.name }}</span>
            </div>

            <!-- 评分角标 -->
            <div v-if="game.score > 0" class="score-badge">
              <span class="score-val">{{ formatScore(game.score) }}</span>
            </div>
          </div>

          <!-- 游戏信息 -->
          <div class="card-info">
            <h2 class="game-title" :title="game.name">{{ game.name }}</h2>
            <div v-if="game.nameEn" class="game-subtitle" :title="game.nameEn">
              {{ game.nameEn }}
            </div>

            <div class="meta-row">
              <span v-if="game.developer" class="meta-item">
                开发：{{ game.developer }}
              </span>
              <span v-if="game.releaseDate" class="meta-item">
                发售：{{ game.releaseDate }}
              </span>
            </div>

            <div class="card-footer">
              <span class="followers-count">
                {{ game.followCount }} 人关注
              </span>

              <button
                type="button"
                class="follow-btn"
                :class="{ followed: game.followed }"
                :disabled="followLoadingId === game.id"
                @click="handleToggleFollow(game, $event)"
              >
                <el-icon :size="14">
                  <StarFilled v-if="game.followed" />
                  <Star v-else />
                </el-icon>
                <span>{{ game.followed ? '已关注' : '关注' }}</span>
              </button>
            </div>
          </div>
        </article>
      </div>

      <!-- 分页栏 -->
      <footer v-if="total > pageSize" class="pagination-bar">
        <el-pagination
          background
          layout="total, prev, pager, next, jumper"
          :current-page="pageIndex"
          :page-size="pageSize"
          :total="total"
          @current-change="handlePageChange"
        />
      </footer>
    </div>
  </PageContainer>
</template>

<style scoped>
.game-channel {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.channel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 24px;
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 12px;
}

.header-left {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.title-icon {
  font-size: 26px;
  color: var(--primary-color, #2f54eb);
}

.channel-title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary, #1f2329);
}

.channel-desc {
  margin: 0;
  font-size: 13px;
  color: var(--text-secondary, #86909c);
}

.header-search {
  width: 320px;
  max-width: 100%;
}

.filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.platform-chips {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.platform-chip {
  padding: 6px 16px;
  border-radius: 20px;
  border: 1px solid var(--border-line, #e5e6eb);
  background: var(--bg-card, #ffffff);
  color: var(--text-regular, #4e5969);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.platform-chip:hover {
  color: var(--primary-color, #2f54eb);
  border-color: var(--primary-color, #2f54eb);
}

.platform-chip.active {
  background: var(--primary-color, #2f54eb);
  border-color: var(--primary-color, #2f54eb);
  color: #ffffff;
  font-weight: 500;
}

.filter-actions {
  display: flex;
  align-items: center;
}

.games-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 20px;
}

.game-card {
  display: flex;
  flex-direction: column;
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 10px;
  overflow: hidden;
  cursor: pointer;
  outline: none;
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
}

.game-card:hover,
.game-card:focus-visible {
  transform: translateY(-3px);
  border-color: var(--primary-color, #2f54eb);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.08);
}

.card-cover-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 10;
  background: var(--bg-secondary, #f2f3f5);
  overflow: hidden;
}

.card-cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.3s ease;
}

.game-card:hover .card-cover {
  transform: scale(1.04);
}

.card-cover-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 16px;
  background: linear-gradient(135deg, #f5f7fa 0%, #e4e7ed 100%);
  color: var(--text-secondary, #909399);
}

.fallback-icon {
  color: #b1b5be;
}

.fallback-text {
  font-size: 13px;
  text-align: center;
  max-width: 90%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.score-badge {
  position: absolute;
  top: 8px;
  right: 8px;
  padding: 2px 8px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.72);
  backdrop-filter: blur(4px);
  color: #52c41a;
  font-weight: 700;
  font-size: 12px;
}

.card-info {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: 14px;
  gap: 8px;
}

.game-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.game-subtitle {
  font-size: 12px;
  color: var(--text-secondary, #86909c);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.meta-row {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 12px;
  color: var(--text-secondary, #86909c);
}

.meta-item {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-footer {
  margin-top: auto;
  padding-top: 10px;
  border-top: 1px solid var(--border-line, #f0f2f5);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.followers-count {
  font-size: 12px;
  color: var(--text-secondary, #86909c);
}

.follow-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 12px;
  border-radius: 14px;
  border: 1px solid var(--primary-color, #2f54eb);
  background: transparent;
  color: var(--primary-color, #2f54eb);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.follow-btn:hover {
  background: rgba(47, 84, 235, 0.08);
}

.follow-btn.followed {
  background: var(--bg-secondary, #f2f3f5);
  border-color: var(--border-line, #dcdfe6);
  color: var(--text-secondary, #606266);
}

.follow-btn.followed:hover {
  background: #fde2e2;
  border-color: #f56c6c;
  color: #f56c6c;
}

.pagination-bar {
  display: flex;
  justify-content: center;
  padding: 16px 0;
}

@media (max-width: 768px) {
  .channel-header {
    flex-direction: column;
    align-items: flex-start;
  }
  .header-search {
    width: 100%;
  }
}
</style>
