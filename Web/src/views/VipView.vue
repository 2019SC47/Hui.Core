<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { Star } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { checkin, getMemberProfile, getRecentCheckins } from '@/api/modules/member';
import { useAuthStore } from '@/stores/auth';
import type { MemberCheckinDto, MemberProfileDto } from '@/types/member';

const auth = useAuthStore();

const profile = ref<MemberProfileDto | null>(null);
const records = ref<MemberCheckinDto[]>([]);
const loading = ref(true);
const loadFailed = ref(false);
const checkingIn = ref(false);

const levelLabel = computed(() => (profile.value?.isSuper ? '超级会员' : '平台普通会员'));
const growthPercent = computed(() => {
  if (!profile.value || profile.value.nextLevelExperience <= 0) return 0;
  return Math.min(100, Math.round((profile.value.experience / profile.value.nextLevelExperience) * 100));
});

function shortDate(iso: string | null): string {
  return iso ? iso.slice(0, 10) : '';
}

async function loadAll() {
  if (!auth.isLogin) {
    loading.value = false;
    return;
  }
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
  } catch {
    ElMessage.error('签到失败');
  } finally {
    checkingIn.value = false;
  }
}

onMounted(() => {
  void loadAll();
});
</script>

<template>
  <PageContainer>
    <div class="head-row">
      <h1 class="page-title">会员中心</h1>
      <span class="page-sub">个人会员权益、成长等级与签到打卡</span>
    </div>

    <StateEmpty v-if="!auth.isLogin" description="登录后可查看会员状态并参与每日成长签到" />
    <StateLoading v-else-if="loading" :rows="4" />
    <StateError v-else-if="loadFailed" message="会员信息加载失败" @retry="loadAll" />

    <template v-else-if="profile">
      <!-- 会员主卡片 -->
      <div class="vip-hero">
        <div class="hero-info">
          <div class="hero-badge">
            <el-icon :size="18"><Star /></el-icon>
            <span>{{ levelLabel }}</span>
          </div>
          <div class="hero-title">成长等级 Lv.{{ profile.growthLevel }}</div>
          <div class="hero-sub">
            <template v-if="profile.isSuper && profile.superExpiresAt">
              超级会员有效期至 {{ shortDate(profile.superExpiresAt) }} ·
            </template>
            成长经验值 {{ profile.experience }} / {{ profile.nextLevelExperience }}
          </div>
          <el-progress class="growth-bar" :percentage="growthPercent" :stroke-width="8" color="#fff" />
          <div class="hero-actions">
            <button
              type="button"
              class="hero-btn"
              :disabled="profile.checkedInToday || checkingIn"
              @click="handleCheckin"
            >
              {{ profile.checkedInToday ? '今日已签到' : '每日签到打卡' }}
            </button>
          </div>
        </div>

        <div class="hero-stats">
          <div class="stat-block">
            <span class="stat-num">{{ profile.totalCheckinCount }}</span>
            <span class="stat-label">累计签到（天）</span>
          </div>
          <div class="stat-block">
            <span class="stat-num">{{ profile.continuousCheckinDays }}</span>
            <span class="stat-label">连续签到（天）</span>
          </div>
          <div class="stat-block">
            <span class="stat-num">{{ records.length }}</span>
            <span class="stat-label">近 30 天记录</span>
          </div>
        </div>

        <svg class="hero-decor" viewBox="0 0 200 160" width="200" height="160">
          <circle cx="150" cy="60" r="70" fill="rgba(255,255,255,0.14)" />
          <circle cx="60" cy="130" r="46" fill="rgba(255,255,255,0.12)" />
          <circle cx="110" cy="40" r="10" fill="rgba(255,255,255,0.5)" />
          <circle cx="40" cy="60" r="6" fill="rgba(255,255,255,0.4)" />
        </svg>
      </div>

      <!-- 签到打卡记录 -->
      <div class="checkin-card">
        <h2 class="section-title">最近签到流水（近 30 天）</h2>
        <StateEmpty v-if="!records.length" description="还没有签到记录，今天来签一个吧" />
        <ul v-else class="checkin-list">
          <li v-for="record in records" :key="record.checkinDate" class="checkin-item">
            <span class="checkin-date">{{ record.checkinDate }}</span>
            <span class="checkin-streak">连续签到 {{ record.continuousDays }} 天</span>
            <span class="checkin-exp">+{{ record.experienceGained }} 成长值</span>
          </li>
        </ul>
      </div>
    </template>
  </PageContainer>
</template>

<style scoped>
.head-row {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 20px;
}

.page-title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
}

.page-sub {
  font-size: 13px;
  color: var(--text-secondary);
}

.section-title {
  margin: 0 0 16px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.vip-hero {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 30px 40px;
  border-radius: 12px;
  background: linear-gradient(135deg, #4a77d4 0%, #2f54eb 60%, #1d39c4 100%);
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
  gap: 6px;
  padding: 4px 14px;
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
  font-size: 13px;
  opacity: 0.9;
}

.growth-bar {
  width: 280px;
  max-width: 100%;
  margin-top: 12px;
}

.hero-actions {
  display: flex;
  gap: 12px;
  margin-top: 18px;
}

.hero-btn {
  padding: 9px 28px;
  border: none;
  border-radius: 999px;
  background: #fff;
  color: #2f54eb;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
}

.hero-btn:hover:enabled {
  background: #f0f5ff;
}

.hero-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.hero-stats {
  position: relative;
  z-index: 1;
  display: flex;
  gap: 32px;
  flex-shrink: 0;
  margin-right: 140px;
}

.stat-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.stat-num {
  font-size: 24px;
  font-weight: 700;
}

.stat-label {
  font-size: 12px;
  opacity: 0.85;
}

.hero-decor {
  position: absolute;
  right: 24px;
  top: 50%;
  transform: translateY(-50%);
  opacity: 0.8;
}

.checkin-card {
  margin-top: 20px;
  padding: 24px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
}

.checkin-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.checkin-item {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 12px 4px;
  border-bottom: 1px solid var(--el-border-color-lighter);
  font-size: 13px;
}

.checkin-item:last-child {
  border-bottom: none;
}

.checkin-date {
  min-width: 100px;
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

@media (max-width: 800px) {
  .hero-decor,
  .hero-stats {
    display: none;
  }
}
</style>
