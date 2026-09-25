<script setup lang="ts">
import { ElMessage } from 'element-plus';
import {
  Brush,
  Film,
  MagicStick,
  Medal,
  Present,
  Star,
  VideoCameraFilled,
} from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import { vipBenefits } from '@/mock/portal';

const iconMap: Record<string, object> = {
  quality: VideoCameraFilled,
  content: Film,
  emoji: MagicStick,
  badge: Medal,
  decorate: Brush,
  discount: Present,
};

function subscribe() {
  ElMessage.info('「开通大会员」为演示入口');
}
</script>

<template>
  <PageContainer>
    <h1 class="page-title">大会员</h1>

    <div class="vip-hero">
      <div class="hero-info">
        <div class="hero-badge">
          <el-icon :size="18"><Star /></el-icon>
          <span>大会员</span>
        </div>
        <div class="hero-title">解锁专属画质与影剧特权</div>
        <div class="hero-sub">4K / 杜比视界 / 大会员专享内容，一卡全通</div>
        <button type="button" class="hero-btn" @click="subscribe">立即开通</button>
      </div>
      <svg class="hero-decor" viewBox="0 0 200 160" width="200" height="160">
        <circle cx="150" cy="60" r="70" fill="rgba(255,255,255,0.14)" />
        <circle cx="60" cy="130" r="46" fill="rgba(255,255,255,0.12)" />
        <circle cx="110" cy="40" r="10" fill="rgba(255,255,255,0.5)" />
        <circle cx="40" cy="60" r="6" fill="rgba(255,255,255,0.4)" />
      </svg>
    </div>

    <div class="benefit-grid">
      <div v-for="benefit in vipBenefits" :key="benefit.id" class="benefit-card">
        <span class="benefit-icon">
          <el-icon :size="22"><component :is="iconMap[benefit.icon]" /></el-icon>
        </span>
        <div class="benefit-title">{{ benefit.title }}</div>
        <div class="benefit-desc">{{ benefit.desc }}</div>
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

.vip-hero {
  position: relative;
  display: flex;
  align-items: center;
  padding: 34px 40px;
  border-radius: 12px;
  background: linear-gradient(120deg, #ff6d9e 0%, #fb7299 45%, #f085ad 100%);
  color: #fff;
  overflow: hidden;
}

.hero-info {
  position: relative;
  z-index: 1;
}

.hero-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 12px;
  border: 1px solid rgba(255, 255, 255, 0.6);
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
}

.hero-title {
  margin-top: 14px;
  font-size: 26px;
  font-weight: 700;
}

.hero-sub {
  margin-top: 8px;
  font-size: 14px;
  opacity: 0.9;
}

.hero-btn {
  margin-top: 20px;
  padding: 10px 32px;
  border: none;
  border-radius: 999px;
  background: var(--bg-card);
  color: #fb7299;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
}

.hero-btn:hover {
  background: var(--el-color-primary-light-9);
}

.hero-decor {
  position: absolute;
  right: 40px;
  top: 50%;
  transform: translateY(-50%);
}

.benefit-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  margin-top: 16px;
}

.benefit-card {
  padding: 22px 20px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
}

.benefit-card:hover {
  border-color: var(--el-color-primary-light-5);
  box-shadow: 0 4px 14px rgba(251, 114, 153, 0.12);
}

.benefit-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
}

.benefit-title {
  margin-top: 12px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.benefit-desc {
  margin-top: 6px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-regular);
}

@media (max-width: 800px) {
  .benefit-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .hero-decor {
    display: none;
  }
}
</style>
