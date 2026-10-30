<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import {
  ArrowLeft,
  ChatDotRound,
  Connection,
  FolderOpened,
  Link,
  Reading,
  Star,
  StarFilled,
  Trophy,
} from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { followGame, getGame, unfollowGame } from '@/api/modules/game';
import { useAuthStore } from '@/stores/auth';
import type { GameDetailDto } from '@/types/game';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const gameId = computed(() => route.params.id as string);
const game = ref<GameDetailDto | null>(null);
const loading = ref(false);
const error = ref<string | null>(null);
const followLoading = ref(false);
const coverFailed = ref(false);
const bannerFailed = ref(false);

async function loadDetail() {
  if (!gameId.value) return;
  loading.value = true;
  error.value = null;
  try {
    game.value = await getGame(gameId.value);
  } catch (err: unknown) {
    error.value = (err as Error)?.message || '获取游戏详情失败';
  } finally {
    loading.value = false;
  }
}

async function handleToggleFollow() {
  if (!game.value) return;
  if (!auth.isLogin) {
    ElMessage.info('请先登录后再关注游戏');
    return;
  }
  if (followLoading.value) return;

  followLoading.value = true;
  const previousState = game.value.followed;
  const previousCount = game.value.followCount;

  game.value.followed = !previousState;
  game.value.followCount = previousState ? Math.max(0, previousCount - 1) : previousCount + 1;

  try {
    if (previousState) {
      await unfollowGame(game.value.id);
      ElMessage.success(`已取消关注《${game.value.name}》`);
    } else {
      await followGame(game.value.id);
      ElMessage.success(`已关注《${game.value.name}》`);
    }
  } catch {
    game.value.followed = previousState;
    game.value.followCount = previousCount;
    ElMessage.error(previousState ? '取消关注失败' : '关注游戏失败');
  } finally {
    followLoading.value = false;
  }
}

function formatScore(score: number): string {
  return score > 0 ? (score >= 10 ? (score / 10).toFixed(1) : score.toFixed(1)) : '暂无评分';
}

function goBack() {
  router.push('/game');
}

function goForum(boardId: string) {
  router.push(`/forum/board/${boardId}`);
}

function goChat(sessionId: string) {
  router.push(`/chat?session=${sessionId}`);
}

onMounted(() => {
  void loadDetail();
});
</script>

<template>
  <PageContainer>
    <div class="game-detail-page">
      <!-- 顶部面包屑与返回导航 -->
      <nav class="detail-nav" aria-label="页面导航">
        <button type="button" class="back-btn" @click="goBack">
          <el-icon><ArrowLeft /></el-icon>
          <span>返回游戏库</span>
        </button>
        <span class="nav-divider">/</span>
        <span class="nav-current">{{ game?.name || '游戏详情' }}</span>
      </nav>

      <StateLoading v-if="loading" :rows="8" />

      <StateError
        v-else-if="error"
        :description="error"
        @retry="loadDetail"
      />

      <StateEmpty
        v-else-if="!game"
        description="未找到该游戏信息"
      />

      <div v-else class="detail-content">
        <!-- 游戏主视觉 Banner 区域 -->
        <section class="hero-banner">
          <div
            v-if="game.banner && !bannerFailed"
            class="banner-bg"
            :style="{ backgroundImage: `url(${game.banner})` }"
          />
          <div v-else class="banner-bg-default" />
          <div class="banner-mask" />

          <div class="hero-body">
            <!-- 封面图 -->
            <div class="cover-box">
              <img
                v-if="game.cover && !coverFailed"
                :src="game.cover"
                :alt="game.name"
                class="cover-img"
                @error="coverFailed = true"
              />
              <div v-else class="cover-fallback">
                <el-icon :size="48"><Trophy /></el-icon>
                <span>{{ game.name }}</span>
              </div>
            </div>

            <!-- 主信息 -->
            <div class="hero-info">
              <div class="title-wrap">
                <h1 class="game-name">{{ game.name }}</h1>
                <div v-if="game.nameEn" class="game-name-en">{{ game.nameEn }}</div>
              </div>

              <div class="meta-tags">
                <div v-if="game.score > 0" class="score-tag">
                  <span class="score-label">综合评分</span>
                  <span class="score-number">{{ formatScore(game.score) }}</span>
                </div>
                <div class="followers-tag">
                  <span>{{ game.followCount }} 人关注</span>
                </div>
              </div>

              <div class="meta-grid">
                <div v-if="game.developer" class="meta-cell">
                  <span class="cell-label">开发商：</span>
                  <span class="cell-value">{{ game.developer }}</span>
                </div>
                <div v-if="game.publisher" class="meta-cell">
                  <span class="cell-label">发行商：</span>
                  <span class="cell-value">{{ game.publisher }}</span>
                </div>
                <div v-if="game.releaseDate" class="meta-cell">
                  <span class="cell-label">发售日期：</span>
                  <span class="cell-value">{{ game.releaseDate }}</span>
                </div>
                <div v-if="game.officialUrl" class="meta-cell">
                  <span class="cell-label">官方网站：</span>
                  <a :href="game.officialUrl" target="_blank" rel="noopener noreferrer" class="cell-link">
                    访问官网 <el-icon><Link /></el-icon>
                  </a>
                </div>
              </div>

              <!-- 关注与操作栏 -->
              <div class="action-row">
                <el-button @click="router.push({ path: '/mods', query: { gameId: game.id } })">
                  查看游戏模组
                </el-button>
                <button
                  type="button"
                  class="follow-btn"
                  :class="{ followed: game.followed }"
                  :disabled="followLoading"
                  @click="handleToggleFollow"
                >
                  <el-icon :size="16">
                    <StarFilled v-if="game.followed" />
                    <Star v-else />
                  </el-icon>
                  <span>{{ game.followed ? '已关注游戏' : '关注游戏' }}</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        <!-- 主体布局：左侧介绍 + 右侧平台与社区 -->
        <div class="detail-main-layout">
          <!-- 左侧：游戏简介 -->
          <main class="main-left">
            <section class="section-card">
              <h2 class="card-title">关于这款游戏</h2>
              <div v-if="game.description" class="game-description">
                {{ game.description }}
              </div>
              <StateEmpty v-else description="暂无游戏简介说明" />
            </section>
          </main>

          <!-- 右侧：平台支持 & 社区通道 -->
          <aside class="main-right">
            <!-- 社区联动卡片 -->
            <section
              v-if="game.community?.forumBoardId || game.community?.chatSessionId"
              class="section-card community-card"
            >
              <h2 class="card-title">专属社区交流</h2>
              <div class="community-actions">
                <button
                  v-if="game.community?.forumBoardId"
                  type="button"
                  class="community-btn forum-btn"
                  @click="goForum(game.community.forumBoardId)"
                >
                  <el-icon :size="18"><Reading /></el-icon>
                  <div class="btn-text">
                    <span class="primary-text">进入游戏论坛专区</span>
                    <span class="sub-text">查看攻略与玩家讨论</span>
                  </div>
                </button>

                <button
                  v-if="game.community?.chatSessionId"
                  type="button"
                  class="community-btn chat-btn"
                  @click="goChat(game.community.chatSessionId)"
                >
                  <el-icon :size="18"><ChatDotRound /></el-icon>
                  <div class="btn-text">
                    <span class="primary-text">加入游戏群聊频道</span>
                    <span class="sub-text">即时组队与语音开黑</span>
                  </div>
                </button>
              </div>
            </section>

            <!-- 发售平台与商店直达 -->
            <section v-if="game.platforms?.length" class="section-card platforms-card">
              <h2 class="card-title">支持平台与商店</h2>
              <ul class="platforms-list">
                <li
                  v-for="platform in game.platforms"
                  :key="platform.externalId || platform.platform"
                  class="platform-item"
                >
                  <div class="platform-info">
                    <span class="platform-name">{{ platform.platform }}</span>
                    <span v-if="platform.externalId" class="external-id">
                      ID: {{ platform.externalId }}
                    </span>
                  </div>
                  <a
                    v-if="platform.url"
                    :href="platform.url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="store-link"
                  >
                    前往商店 <el-icon><Connection /></el-icon>
                  </a>
                </li>
              </ul>
            </section>
          </aside>
        </div>
      </div>
    </div>
  </PageContainer>
</template>

<style scoped>
.game-detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.detail-nav {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: var(--text-secondary, #86909c);
}

.back-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: transparent;
  border: none;
  color: var(--text-regular, #4e5969);
  font-size: 13px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
  transition: all 0.2s ease;
}

.back-btn:hover {
  background: var(--bg-secondary, #f2f3f5);
  color: var(--primary-color, #2f54eb);
}

.nav-divider {
  color: var(--border-line, #c9cdd4);
}

.nav-current {
  color: var(--text-primary, #1f2329);
  font-weight: 500;
}

.hero-banner {
  position: relative;
  min-height: 280px;
  border-radius: 12px;
  overflow: hidden;
  display: flex;
  align-items: flex-end;
}

.banner-bg {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center;
  filter: blur(16px);
  transform: scale(1.1);
  opacity: 0.45;
}

.banner-bg-default {
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, #1d2129 0%, #2f54eb 100%);
  opacity: 0.85;
}

.banner-mask {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.85) 0%, rgba(0, 0, 0, 0.4) 60%, rgba(0, 0, 0, 0.2) 100%);
}

.hero-body {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: flex-end;
  gap: 28px;
  padding: 32px;
  width: 100%;
}

.cover-box {
  width: 180px;
  aspect-ratio: 3 / 4;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  flex-shrink: 0;
  background: #1f2329;
}

.cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: #86909c;
  padding: 12px;
  text-align: center;
  font-size: 13px;
}

.hero-info {
  display: flex;
  flex-direction: column;
  gap: 14px;
  flex: 1;
  color: #ffffff;
}

.title-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.game-name {
  margin: 0;
  font-size: 28px;
  font-weight: 700;
  line-height: 1.25;
}

.game-name-en {
  font-size: 15px;
  color: rgba(255, 255, 255, 0.75);
}

.meta-tags {
  display: flex;
  align-items: center;
  gap: 12px;
}

.score-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  border-radius: 6px;
  background: rgba(82, 196, 26, 0.2);
  border: 1px solid rgba(82, 196, 26, 0.4);
}

.score-label {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.85);
}

.score-number {
  font-size: 16px;
  font-weight: 700;
  color: #52c41a;
}

.followers-tag {
  font-size: 13px;
  color: rgba(255, 255, 255, 0.8);
}

.meta-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 8px 16px;
  font-size: 13px;
}

.meta-cell {
  display: flex;
  align-items: center;
  gap: 4px;
}

.cell-label {
  color: rgba(255, 255, 255, 0.65);
}

.cell-value {
  color: rgba(255, 255, 255, 0.95);
}

.cell-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: #69b1ff;
  text-decoration: none;
}

.cell-link:hover {
  text-decoration: underline;
}

.action-row {
  margin-top: 6px;
}

.follow-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 24px;
  border-radius: 20px;
  border: 1px solid #fff;
  background: #fff;
  color: #1f2329;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.follow-btn:hover {
  background: rgba(255, 255, 255, 0.9);
  transform: translateY(-1px);
}

.follow-btn.followed {
  background: rgba(255, 255, 255, 0.2);
  border-color: rgba(255, 255, 255, 0.4);
  color: #ffffff;
}

.follow-btn.followed:hover {
  background: rgba(255, 77, 79, 0.2);
  border-color: #ff4d4f;
  color: #ff7875;
}

.detail-main-layout {
  display: grid;
  grid-template-columns: 1fr 340px;
  gap: 24px;
}

.section-card {
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 12px;
  padding: 24px;
}

.card-title {
  margin: 0 0 16px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.game-description {
  font-size: 14px;
  line-height: 1.8;
  color: var(--text-regular, #4e5969);
  white-space: pre-line;
}

.main-right {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.community-actions {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.community-btn {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 8px;
  border: 1px solid var(--border-line, #e5e6eb);
  background: var(--bg-secondary, #f7f8fa);
  cursor: pointer;
  text-align: left;
  transition: all 0.2s ease;
}

.community-btn:hover {
  border-color: var(--primary-color, #2f54eb);
  background: #f0f5ff;
}

.forum-btn .el-icon {
  color: #2f54eb;
}

.chat-btn .el-icon {
  color: #52c41a;
}

.btn-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.primary-text {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.sub-text {
  font-size: 12px;
  color: var(--text-secondary, #86909c);
}

.platforms-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.platform-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-radius: 6px;
  background: var(--bg-secondary, #f7f8fa);
}

.platform-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.platform-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.external-id {
  font-size: 11px;
  color: var(--text-secondary, #86909c);
}

.store-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--primary-color, #2f54eb);
  text-decoration: none;
}

.store-link:hover {
  text-decoration: underline;
}

@media (max-width: 900px) {
  .hero-body {
    flex-direction: column;
    align-items: flex-start;
  }
  .detail-main-layout {
    grid-template-columns: 1fr;
  }
}
</style>
