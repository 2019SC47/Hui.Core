<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { Coin, Wallet } from '@element-plus/icons-vue';

import * as memberApi from '@/api/modules/member';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import type { MemberAccountFlowDto, MemberCheckinDto, MemberProfileDto } from '@/types/member';
import { formatDateTime } from '@/utils/format';

/** 会员与签到：走 Core /api/v1/member */

const FLOW_PAGE_SIZE = 20;
const CHECKIN_DAYS = 30;

const profile = ref<MemberProfileDto | null>(null);
const checkins = ref<MemberCheckinDto[]>([]);
const flows = ref<MemberAccountFlowDto[]>([]);
const flowTotal = ref(0);
const flowPage = ref(1);
const loading = ref(false);
const error = ref('');
const checkingIn = ref(false);
const flowLoading = ref(false);

const growthPercent = computed(() => {
  if (!profile.value || profile.value.nextLevelExperience <= 0) {
    return 0;
  }
  return Math.min(100, Math.round((profile.value.experience / profile.value.nextLevelExperience) * 100));
});

const hasMoreFlows = computed(() => flows.value.length < flowTotal.value);

async function load() {
  loading.value = true;
  error.value = '';
  try {
    profile.value = await memberApi.getProfile();
    await Promise.all([loadCheckins(), loadFlows(true)]);
  } catch {
    error.value = '会员信息加载失败，请稍后重试';
  } finally {
    loading.value = false;
  }
}

async function loadCheckins() {
  try {
    checkins.value = await memberApi.getCheckins(CHECKIN_DAYS);
  } catch {
    checkins.value = [];
  }
}

async function loadFlows(reset = false) {
  if (reset) {
    flowPage.value = 1;
    flowLoading.value = true;
  }
  try {
    const page = await memberApi.getAccountFlows({
      pageIndex: flowPage.value,
      pageSize: FLOW_PAGE_SIZE,
    });
    flows.value = flowPage.value === 1 ? page.items : [...flows.value, ...page.items];
    flowTotal.value = page.totalCount;
  } catch {
    // 流水失败不影响签到与账户余额展示
  } finally {
    flowLoading.value = false;
  }
}

async function doCheckin() {
  if (checkingIn.value || profile.value?.checkedInToday) {
    return;
  }
  checkingIn.value = true;
  try {
    const result = await memberApi.checkin();
    ElMessage.success(
      result.checkedIn
        ? `签到成功，连续 ${result.continuousCheckinDays} 天，积分 +${result.pointsGained}`
        : '今天已经签到过了',
    );
    await load();
  } finally {
    checkingIn.value = false;
  }
}

function levelLabel(level: string): string {
  return level === 'super' ? '超级会员' : '普通会员';
}

function flowAmount(flow: MemberAccountFlowDto): string {
  const sign = flow.changeAmount >= 0 ? '+' : '';
  return `${sign}${flow.changeAmount}`;
}

onMounted(() => {
  void load();
});
</script>

<template>
  <div class="member-page">
    <div class="inner">
      <header class="head">
        <div>
          <h2 class="page-title">会员</h2>
          <p class="page-subtitle">签到、成长值与账户资产</p>
        </div>
        <el-button
          type="primary"
          size="small"
          :icon="Coin"
          :loading="checkingIn"
          :disabled="profile?.checkedInToday"
          @click="doCheckin"
        >
          {{ profile?.checkedInToday ? '今日已签到' : '每日签到' }}
        </el-button>
      </header>

      <StateLoading v-if="loading" :rows="6" />
      <StateError v-else-if="error" :description="error" @retry="load" />

      <template v-else-if="profile">
        <section class="card profile-card">
          <div class="level-row">
            <span class="level-tag" :class="{ super: profile.isSuper }">
              {{ levelLabel(profile.level) }}
            </span>
            <span v-if="profile.isSuper && profile.superExpiresAt" class="level-hint">
              到期 {{ profile.superExpiresAt.slice(0, 10) }}
            </span>
            <span class="spacer" />
            <span class="growth">成长等级 Lv.{{ profile.growthLevel }}</span>
          </div>
          <el-progress :percentage="growthPercent" :stroke-width="6" :show-text="false" />
          <p class="growth-text">
            成长值 {{ profile.experience }} / {{ profile.nextLevelExperience }}
          </p>
          <div class="stat-row">
            <div class="stat">
              <span class="num">{{ profile.totalCheckinCount }}</span>
              <span class="label">累计签到</span>
            </div>
            <div class="stat">
              <span class="num">{{ profile.continuousCheckinDays }}</span>
              <span class="label">连续天数</span>
            </div>
            <div class="stat">
              <span class="num">{{ profile.points }}</span>
              <span class="label">积分</span>
            </div>
            <div class="stat">
              <span class="num">{{ profile.balance }}</span>
              <span class="label">余额</span>
            </div>
          </div>
        </section>

        <section class="card">
          <div class="card-head">
            <h3>最近签到</h3>
            <span class="hint">近 {{ CHECKIN_DAYS }} 天</span>
          </div>
          <StateEmpty v-if="!checkins.length" description="还没有签到记录" />
          <div v-else class="checkin-list">
            <div v-for="item in checkins" :key="item.checkinDate" class="checkin-row">
              <span class="date">{{ item.checkinDate }}</span>
              <span class="days">连续 {{ item.continuousDays }} 天</span>
              <span class="gain">经验 +{{ item.experienceGained }} · 积分 +{{ item.pointsGained }}</span>
            </div>
          </div>
        </section>

        <section class="card">
          <div class="card-head">
            <h3><el-icon><Wallet /></el-icon> 账户流水</h3>
            <span class="hint">共 {{ flowTotal }} 条</span>
          </div>
          <StateEmpty v-if="!flows.length" description="暂无流水" />
          <div v-else class="flow-list">
            <div v-for="flow in flows" :key="flow.id" class="flow-row">
              <div class="flow-main">
                <span class="biz">{{ flow.bizType }}</span>
                <span v-if="flow.remark" class="remark ellipsis-1">{{ flow.remark }}</span>
              </div>
              <span class="amount num" :class="{ negative: flow.changeAmount < 0 }">
                {{ flowAmount(flow) }}
              </span>
              <span class="time">{{ formatDateTime(flow.createdAt) }}</span>
            </div>
            <div v-if="hasMoreFlows" class="load-more">
              <el-button size="small" :loading="flowLoading" @click="flowPage += 1; loadFlows()">
                加载更多
              </el-button>
            </div>
          </div>
        </section>
      </template>
    </div>
  </div>
</template>

<style scoped>
.member-page {
  height: 100%;
  overflow: auto;
  background: var(--bg-app);
}

.inner {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 900px;
  margin: 0 auto;
  padding: 20px 24px 32px;
}

.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.card {
  padding: 16px 18px;
  border: 1px solid var(--border-line);
  border-radius: 12px;
  background: var(--bg-panel);
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.card-head h3 {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.hint {
  font-size: 11px;
  color: var(--text-placeholder);
}

.level-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.level-tag {
  padding: 2px 10px;
  border-radius: 12px;
  background: var(--bg-panel-subtle);
  font-size: 12px;
  color: var(--el-color-primary);
}

.level-tag.super {
  background: var(--el-color-primary);
  color: #fff;
}

.level-hint {
  font-size: 11px;
  color: var(--text-secondary);
}

.spacer {
  flex: 1;
}

.growth {
  font-size: 12px;
  color: var(--text-secondary);
}

.growth-text {
  margin: 6px 0 12px;
  font-size: 11px;
  color: var(--text-placeholder);
}

.stat-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid var(--border-subtle);
}

.stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.stat .num {
  font-size: 17px;
  font-weight: 700;
  color: var(--text-primary);
  font-variant-numeric: tabular-nums;
}

.stat .label {
  font-size: 11px;
  color: var(--text-secondary);
}

.checkin-list,
.flow-list {
  display: flex;
  flex-direction: column;
}

.checkin-row,
.flow-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--border-subtle);
  font-size: 12px;
  color: var(--text-regular);
}

.checkin-row:last-child,
.flow-row:last-child {
  border-bottom: none;
}

.days,
.gain {
  color: var(--text-secondary);
}

.gain {
  margin-left: auto;
}

.flow-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
}

.biz {
  font-size: 13px;
  color: var(--text-primary);
}

.remark {
  max-width: 320px;
  font-size: 11px;
  color: var(--text-placeholder);
}

.amount {
  flex: none;
  font-weight: 600;
  color: var(--el-color-primary);
}

.amount.negative {
  color: var(--el-color-danger);
}

.time {
  flex: none;
  width: 120px;
  text-align: right;
  font-size: 11px;
  color: var(--text-placeholder);
}

.num {
  font-variant-numeric: tabular-nums;
}
</style>
