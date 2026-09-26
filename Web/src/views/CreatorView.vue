<script setup lang="ts">
import { Coin, StarFilled, UserFilled, View } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import { creatorStats, creatorVideos } from '@/mock/portal';

const statCards = [
  { key: 'play', label: '播放量', icon: View, value: creatorStats.playCount },
  { key: 'fan', label: '粉丝数', icon: UserFilled, value: creatorStats.fanCount },
  { key: 'like', label: '获赞数', icon: StarFilled, value: creatorStats.likeCount },
  { key: 'coin', label: '硬币数', icon: Coin, value: creatorStats.coinCount },
];

function formatCount(count: number) {
  return count >= 10000 ? `${(count / 10000).toFixed(1)}万` : String(count);
}

const subNav = [
  { to: '/creator', label: '内容管理' },
  { to: '/creator/drafts', label: '草稿箱' },
  { to: '/creator/replies', label: '我的回复' },
];

function statusClass(status: string) {
  if (status === '已发布') return 'published';
  if (status === '审核中') return 'reviewing';
  return 'draft';
}
</script>

<template>
  <PageContainer>
    <h1 class="page-title">创作中心</h1>

    <nav class="sub-nav">
      <router-link v-for="item in subNav" :key="item.to" :to="item.to" class="sub-link">
        {{ item.label }}
      </router-link>
    </nav>

    <div class="stat-grid">
      <div v-for="stat in statCards" :key="stat.key" class="stat-card">
        <span class="stat-icon">
          <el-icon :size="20"><component :is="stat.icon" /></el-icon>
        </span>
        <div class="stat-info">
          <div class="stat-value">{{ formatCount(stat.value) }}</div>
          <div class="stat-label">{{ stat.label }}</div>
        </div>
      </div>
    </div>

    <div class="content-card">
      <div class="card-head">内容管理</div>
      <div class="table-head">
        <span class="col-title">标题</span>
        <span class="col-num">播放量</span>
        <span class="col-num">点赞</span>
        <span class="col-status">状态</span>
      </div>
      <div v-for="video in creatorVideos" :key="video.id" class="table-row">
        <span class="col-title">{{ video.title }}</span>
        <span class="col-num">{{ formatCount(video.playCount) }}</span>
        <span class="col-num">{{ formatCount(video.likeCount) }}</span>
        <span class="col-status">
          <span class="status-pill" :class="statusClass(video.status)">{{ video.status }}</span>
        </span>
      </div>
    </div>
  </PageContainer>
</template>

<style scoped>
.page-title {
  margin: 0 0 16px;
  font-size: 22px;
  color: var(--text-primary);
}

.sub-nav {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}

.sub-link {
  padding: 6px 16px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 999px;
  background: var(--bg-card);
  color: var(--text-regular);
  font-size: 13px;
  text-decoration: none;
}

.sub-link:hover {
  border-color: var(--el-color-primary-light-3);
  color: var(--el-color-primary);
}

.sub-link.router-link-exact-active {
  border-color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-weight: 600;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 20px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
}

.stat-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  flex-shrink: 0;
}

.stat-value {
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
}

.stat-label {
  margin-top: 2px;
  font-size: 12px;
  color: var(--text-secondary);
}

.content-card {
  margin-top: 16px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  overflow: hidden;
}

.card-head {
  padding: 16px 20px 12px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.table-head,
.table-row {
  display: grid;
  grid-template-columns: 1fr 110px 90px 110px;
  align-items: center;
  gap: 12px;
  padding: 12px 20px;
}

.table-head {
  font-size: 12px;
  color: var(--text-secondary);
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.table-row {
  font-size: 14px;
  color: var(--text-primary);
}

.table-row + .table-row {
  border-top: 1px solid var(--el-border-color-lighter);
}

.col-title {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.col-num {
  font-variant-numeric: tabular-nums;
  color: var(--text-regular);
}

.status-pill {
  display: inline-block;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 12px;
}

.status-pill.published {
  background: rgba(42, 200, 120, 0.14);
  color: #2ac878;
}

.status-pill.reviewing {
  background: rgba(255, 159, 46, 0.14);
  color: #ff9f2e;
}

.status-pill.draft {
  background: var(--el-fill-color);
  color: var(--text-secondary);
}

@media (max-width: 800px) {
  .stat-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
