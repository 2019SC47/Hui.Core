<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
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
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { checkin, getMemberProfile, getRecentCheckins } from '@/api/modules/member';
import { useAuthStore } from '@/stores/auth';
import { vipBenefits } from '@/mock/portal';
import type { MemberCheckinDto, MemberProfileDto } from '@/types/member';

const auth = useAuthStore();

const profile = ref<MemberProfileDto | null>(null);
const records = ref<MemberCheckinDto[]>([]);
const loading = ref(true);
const loadFailed = ref(false);
const checkingIn = ref(false);

const iconMap: Record<string, object> = {
  quality: VideoCameraFilled,
  content: Film,
  emoji: MagicStick,
  badge: Medal,
  decorate: Brush,
  discount: Present,
};

const levelLabel = computed(() => (profile.value?.isSuper ? '超级会员' : '平台会员'));
const growthPercent = computed(() => {
  if (!profile.value || profile.value.nextLevelExperience <= 0) return 0;
  return Math.min(100, Math.round((profile.value.experience / profile.value.nextLevelExperience) * 100));
});

function shortDate(iso: string | null): string {
  return iso ? iso.slice(0, 10) : '';
}

async function loadAll() {
  loading.value = true;
  loadFailed.value = false;
  try {
    const [profileResult, recordsResult] = await Promise.all([getMemberProfile(), getRecentCheckins(30)]);
    profile.value = profileResult;
    records.value = recordsResult;
  } catch {
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

async function handleCheckin() {
  if (checkingIn.value) return;
  checkingIn.value = true;
  try {
    const result = await checkin();
    if (result.checkedIn) {
      ElMessage.success(`签到成功：连续 ${result.continuousCheckinDays} 天，经验 +${result.experienceGained}`);
    } else {
      ElMessage.info('今日已签到');
    }
    await loadAll();
  } finally {
    checkingIn.value = false;
  }
}

function subscribe() {
  ElMessage.info('「开通超级会员」为演示入口');
}

onMounted(() => {
  if (auth.isLogin) {
    void loadAll();
  } else {
    loading.value = false;
  }
});
</script>

<template>
  <PageContainer>
    <h1 class="page-title">大会员</h1>

    <StateEmpty v-if="!auth.isLogin" description="登录后可查看会员状态并参与每日签到" />
    <StateLoading v-else-if="loading" :rows="4" />
    <StateError v-else-if="loadFailed" @retry="loadAll" />
    <template v-else-if="profile">
      <div class="vip-hero">
        <div class="hero-info">
          <div class="hero-badge">
            <el-icon :size="18"><Star /></el-icon>
            <span>{{ levelLabel }}</span>
          </div>
          <div class="hero-title">解锁专属画质与影剧特权</div>
          <div class="hero-sub">
            <template v-if="profile.isSuper && profile.superExpiresAt">超级会员有效期至 {{ shortDate(profile.superExpiresAt) }} · </template>
            成长等级 Lv.{{ profile.growthLevel }} · 经验 {{ profile.experience }}/{{ profile.nextLevelExperience }}
          </div>
          <el-progress class="growth-bar" :percentage="growthPercent" :stroke-width="8" />
          <div class="hero-actions">
            <button
              type="button"
              class="hero-btn"
              :disabled="profile.checkedInToday || checkingIn"
              @click="handleCheckin"
            >
              {{ profile.checkedInToday ? '今日已签到' : '签到' }}
            </button>
            <button type="button" class="hero-btn ghost" @click="subscribe">开通超级会员</button>
          </div>
        </div>
        <div class="hero-stats">
          <div class="stat-block">
            <span class="stat-num">{{ profile.totalCheckinCount }}</span>
            <span class="stat-label">累计签到</span>
          </div>
          <div class="stat-block">
            <span class="stat-num">{{ profile.continuousCheckinDays }}</span>
            <span class="stat-label">连续签到（天）</span>
          </div>
          <div class="stat-block">
            <span class="stat-num">{{ records.length }}</span>
            <span class="stat-label">近 30 天</span>
          </div>
        </div>
        <svg class="hero-decor" viewBox="0 0 200 160" width="200" height="160">
          <circle cx="150" cy="60" r="70" fill="rgba(255,255,255,0.14)" />
          <circle cx="60" cy="130" r="46" fill="rgba(255,255,255,0.12)" />
          <circle cx="110" cy="40" r="10" fill="rgba(255,255,255,0.5)" />
          <circle cx="40" cy="60" r="6" fill="rgba(255,255,255,0.4)" />
        </svg>
      </div>

      <div class="checkin-card">
        <h2 class="section-title">最近签到记录</h2>
        <StateEmpty v-if="!records.length" description="还没有签到记录，今天来签一个吧" />
        <ul v-else class="checkin-list">
          <li v-for="record in records" :key="record.checkinDate" class="checkin-item">
            <span class="checkin-date">{{ record.checkinDate }}</span>
            <span class="checkin-streak">连续 {{ record.continuousDays }} 天</span>
            <span class="checkin-exp">经验 +{{ record.experienceGained }}</span>
          </li>
        </ul>
      </div>
    </template>

    <h2 class="section-title">会员特权<span class="section-tag">示例</span></h2>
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

.section-title {
  margin: 22px 0 12px;
  font-size: 17px;
  color: var(--text-primary);
}

.section-tag {
  margin-left: 8px;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--el-fill-color);
  font-size: 11px;
  font-weight: 400;
  line-height: 18px;
  color: var(--text-secondary);
  vertical-align: 2px;
}

.vip-hero {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 30px 40px;
  border-radius: 12px;
  background: linear-gradient(120deg, #ff6d9e 0%, #fb7299 45%, #f085ad 100%);
  color: #fff;
  overflow: hidden;
}

.hero-info {
  position: relative;
  z-index: 1;
  min-width: 0;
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
  margin-top: 12px;
  font-size: 24px;
  font-weight: 700;
}

.hero-sub {
  margin-top: 8px;
  font-size: 13px;
  opacity: 0.92;
}

.growth-bar {
  width: 260px;
  max-width: 100%;
  margin-top: 10px;
}

.hero-actions {
  display: flex;
  gap: 10px;
  margin-top: 16px;
}

.hero-btn {
  padding: 9px 26px;
  border: none;
  border-radius: 999px;
  background: var(--bg-card);
  color: #fb7299;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
}

.hero-btn:hover:enabled {
  background: var(--el-color-primary-light-9);
}

.hero-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.hero-btn.ghost {
  background: transparent;
  border: 1px solid rgba(255, 255, 255, 0.7);
  color: #fff;
}

.hero-stats {
  position: relative;
  z-index: 1;
  display: flex;
  gap: 28px;
  flex-shrink: 0;
  margin-right: 160px;
}

.stat-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.stat-num {
  font-size: 22px;
  font-weight: 700;
}

.stat-label {
  font-size: 12px;
  opacity: 0.88;
}

.hero-decor {
  position: absolute;
  right: 24px;
  top: 50%;
  transform: translateY(-50%);
  opacity: 0.9;
}

.checkin-card {
  padding: 18px 20px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
}

.checkin-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.checkin-item {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 2px;
  border-bottom: 1px solid var(--border-line);
  font-size: 13px;
}

.checkin-item:last-child {
  border-bottom: none;
}

.checkin-date {
  min-width: 96px;
  color: var(--text-primary);
  font-weight: 600;
}

.checkin-streak {
  color: var(--text-regular);
}

.checkin-exp {
  margin-left: auto;
  color: var(--el-color-primary);
  font-weight: 600;
}

.benefit-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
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

  .hero-decor,
  .hero-stats {
    display: none;
  }
}
</style>
