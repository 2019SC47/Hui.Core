<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import {
  Calendar,
  Coin,
  CreditCard,
  Medal,
  Money,
  Star,
  Trophy,
} from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import {
  checkin,
  getAccountFlows,
  getMemberAccount,
  getMemberProfile,
  getRecentCheckins,
} from '@/api/modules/member';
import { useAuthStore } from '@/stores/auth';
import type {
  MemberAccountFlowDto,
  MemberCheckinDto,
  MemberProfileDto,
} from '@/types/member';

const auth = useAuthStore();

const profile = ref<MemberProfileDto | null>(null);
const records = ref<MemberCheckinDto[]>([]);
const flows = ref<MemberAccountFlowDto[]>([]);
const flowTotal = ref(0);
const flowPageIndex = ref(1);
const flowPageSize = ref(10);
const flowAssetType = ref<string>(''); // '' | 'balance' | 'points'

const loading = ref(true);
const loadFailed = ref(false);
const flowsLoading = ref(false);
const checkingIn = ref(false);
const activeTab = ref<'checkin' | 'flows'>('checkin');

const levelLabel = computed(() => (profile.value?.isSuper ? '超级会员' : '平台普通会员'));
const growthPercent = computed(() => {
  if (!profile.value || profile.value.nextLevelExperience <= 0) return 0;
  return Math.min(100, Math.round((profile.value.experience / profile.value.nextLevelExperience) * 100));
});

function shortDate(iso: string | null): string {
  return iso ? iso.slice(0, 10) : '';
}

function formatMoney(amount: number): string {
  return Number(amount || 0).toFixed(2);
}

function formatFlowTime(iso: string): string {
  return iso ? iso.replace('T', ' ').slice(0, 16) : '';
}

async function loadAll() {
  if (!auth.isLogin) {
    loading.value = false;
    return;
  }
  loading.value = true;
  loadFailed.value = false;
  try {
    const [profileResult, recordsResult] = await Promise.all([
      getMemberProfile(),
      getRecentCheckins(30),
    ]);
    profile.value = profileResult;
    records.value = recordsResult;
    await loadFlows();
  } catch {
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

async function loadFlows() {
  if (!auth.isLogin) return;
  flowsLoading.value = true;
  try {
    const res = await getAccountFlows({
      pageIndex: flowPageIndex.value,
      pageSize: flowPageSize.value,
      assetType: flowAssetType.value || undefined,
    });
    flows.value = res.items || [];
    flowTotal.value = res.totalCount || 0;
  } catch {
    flows.value = [];
    flowTotal.value = 0;
  } finally {
    flowsLoading.value = false;
  }
}

function handleFlowTypeChange(type: string) {
  flowAssetType.value = type;
  flowPageIndex.value = 1;
  void loadFlows();
}

function handleFlowPageChange(page: number) {
  flowPageIndex.value = page;
  void loadFlows();
}

async function handleCheckin() {
  if (checkingIn.value) return;
  checkingIn.value = true;
  try {
    const result = await checkin();
    if (result.checkedIn) {
      ElMessage.success(
        `签到成功：连续 ${result.continuousCheckinDays} 天，经验 +${result.experienceGained}，积分 +${result.pointsGained}`,
      );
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
    <div class="vip-center">
      <div class="head-row">
        <h1 class="page-title">会员中心</h1>
        <span class="page-sub">个人会员权益、资产钱包与成长打卡</span>
      </div>

      <StateEmpty v-if="!auth.isLogin" description="登录后可查看会员状态、资产余额并参与每日成长签到" />
      <StateLoading v-else-if="loading" :rows="5" />
      <StateError v-else-if="loadFailed" description="会员信息加载失败" @retry="loadAll" />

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
              <span class="stat-label">累计打卡（天）</span>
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

        <!-- 资产与权益指标栏 -->
        <div class="assets-row">
          <div class="asset-card">
            <div class="asset-icon balance-icon">
              <el-icon :size="24"><Money /></el-icon>
            </div>
            <div class="asset-meta">
              <span class="asset-label">钱包余额</span>
              <span class="asset-value">¥{{ formatMoney(profile.balance) }}</span>
            </div>
          </div>

          <div class="asset-card">
            <div class="asset-icon points-icon">
              <el-icon :size="24"><Coin /></el-icon>
            </div>
            <div class="asset-meta">
              <span class="asset-label">会员积分</span>
              <span class="asset-value">{{ profile.points }}</span>
            </div>
          </div>

          <div class="asset-card">
            <div class="asset-icon privilege-icon">
              <el-icon :size="24"><Medal /></el-icon>
            </div>
            <div class="asset-meta">
              <span class="asset-label">商城专属特权</span>
              <span class="asset-value small-text">
                {{ profile.isSuper ? '全场 8.8 折专享' : '积分兑换 / 会员价' }}
              </span>
            </div>
          </div>
        </div>

        <!-- 标签卡片：签到打卡 vs 资产流水 -->
        <div class="details-card">
          <div class="tabs-header">
            <div class="tab-buttons">
              <button
                type="button"
                class="tab-btn"
                :class="{ active: activeTab === 'checkin' }"
                @click="activeTab = 'checkin'"
              >
                <el-icon><Calendar /></el-icon>
                <span>签到打卡记录</span>
              </button>
              <button
                type="button"
                class="tab-btn"
                :class="{ active: activeTab === 'flows' }"
                @click="activeTab = 'flows'"
              >
                <el-icon><CreditCard /></el-icon>
                <span>资产明细流水</span>
              </button>
            </div>

            <!-- 流水子筛选 -->
            <div v-if="activeTab === 'flows'" class="flow-filters">
              <button
                type="button"
                class="chip-btn"
                :class="{ active: flowAssetType === '' }"
                @click="handleFlowTypeChange('')"
              >
                全部流水
              </button>
              <button
                type="button"
                class="chip-btn"
                :class="{ active: flowAssetType === 'balance' }"
                @click="handleFlowTypeChange('balance')"
              >
                余额
              </button>
              <button
                type="button"
                class="chip-btn"
                :class="{ active: flowAssetType === 'points' }"
                @click="handleFlowTypeChange('points')"
              >
                积分
              </button>
            </div>
          </div>

          <!-- 签到打卡记录 -->
          <div v-if="activeTab === 'checkin'" class="tab-pane">
            <StateEmpty v-if="!records.length" description="还没有签到记录，今天来签一个吧" />
            <ul v-else class="checkin-list">
              <li v-for="record in records" :key="record.checkinDate" class="checkin-item">
                <span class="checkin-date">{{ record.checkinDate }}</span>
                <span class="checkin-streak">连续签到 {{ record.continuousDays }} 天</span>
                <div class="checkin-rewards">
                  <span class="reward-tag exp">+{{ record.experienceGained }} 成长值</span>
                  <span v-if="record.pointsGained > 0" class="reward-tag points">
                    +{{ record.pointsGained }} 积分
                  </span>
                </div>
              </li>
            </ul>
          </div>

          <!-- 资产明细流水 -->
          <div v-else class="tab-pane">
            <StateLoading v-if="flowsLoading && !flows.length" :rows="4" />
            <StateEmpty v-else-if="!flows.length" description="暂无资产交易流水" />
            <div v-else class="flows-table-wrap">
              <table class="flows-table">
                <thead>
                  <tr>
                    <th>交易时间</th>
                    <th>资产类型</th>
                    <th>业务类型</th>
                    <th>变更金额</th>
                    <th>变动后结余</th>
                    <th>备注说明</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="item in flows" :key="item.id">
                    <td class="time-col">{{ formatFlowTime(item.createdAt) }}</td>
                    <td>
                      <span
                        class="type-badge"
                        :class="item.assetType === 'balance' ? 'badge-balance' : 'badge-points'"
                      >
                        {{ item.assetType === 'balance' ? '钱包余额' : '会员积分' }}
                      </span>
                    </td>
                    <td>{{ item.bizType || '常规变动' }}</td>
                    <td :class="item.changeAmount >= 0 ? 'text-positive' : 'text-negative'">
                      {{ item.changeAmount >= 0 ? '+' : '' }}{{ item.assetType === 'balance' ? formatMoney(item.changeAmount) : item.changeAmount }}
                    </td>
                    <td>
                      {{ item.assetType === 'balance' ? '¥' + formatMoney(item.balanceAfter) : item.balanceAfter }}
                    </td>
                    <td class="remark-col" :title="item.remark || ''">{{ item.remark || '-' }}</td>
                  </tr>
                </tbody>
              </table>

              <div v-if="flowTotal > flowPageSize" class="flow-pagination">
                <el-pagination
                  background
                  layout="prev, pager, next"
                  :current-page="flowPageIndex"
                  :page-size="flowPageSize"
                  :total="flowTotal"
                  @current-change="handleFlowPageChange"
                />
              </div>
            </div>
          </div>
        </div>
      </template>
    </div>
  </PageContainer>
</template>

<style scoped>
.vip-center {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.head-row {
  display: flex;
  align-items: baseline;
  gap: 12px;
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

.assets-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.asset-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 18px 24px;
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 12px;
}

.asset-icon {
  width: 48px;
  height: 48px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.balance-icon {
  background: rgba(250, 140, 22, 0.12);
  color: #fa8c16;
}

.points-icon {
  background: rgba(47, 84, 235, 0.12);
  color: #2f54eb;
}

.privilege-icon {
  background: rgba(82, 196, 26, 0.12);
  color: #52c41a;
}

.asset-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.asset-label {
  font-size: 13px;
  color: var(--text-secondary, #86909c);
}

.asset-value {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary, #1f2329);
}

.small-text {
  font-size: 15px;
  font-weight: 600;
}

.details-card {
  padding: 24px;
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 12px;
}

.tabs-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--border-line, #f0f2f5);
  padding-bottom: 16px;
  margin-bottom: 16px;
}

.tab-buttons {
  display: flex;
  align-items: center;
  gap: 12px;
}

.tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--text-regular, #4e5969);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
}

.tab-btn:hover {
  color: var(--primary-color, #2f54eb);
}

.tab-btn.active {
  background: rgba(47, 84, 235, 0.08);
  color: var(--primary-color, #2f54eb);
  font-weight: 600;
}

.flow-filters {
  display: flex;
  align-items: center;
  gap: 8px;
}

.chip-btn {
  padding: 4px 12px;
  border-radius: 14px;
  border: 1px solid var(--border-line, #e5e6eb);
  background: transparent;
  color: var(--text-secondary, #86909c);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.chip-btn.active {
  background: var(--primary-color, #2f54eb);
  border-color: var(--primary-color, #2f54eb);
  color: #ffffff;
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
  border-bottom: 1px solid var(--border-line, #f0f2f5);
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

.checkin-rewards {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}

.reward-tag {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
}

.reward-tag.exp {
  background: rgba(47, 84, 235, 0.1);
  color: #2f54eb;
}

.reward-tag.points {
  background: rgba(250, 140, 22, 0.1);
  color: #fa8c16;
}

.flows-table-wrap {
  overflow-x: auto;
}

.flows-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  text-align: left;
}

.flows-table th {
  padding: 12px 14px;
  color: var(--text-secondary, #86909c);
  font-weight: 600;
  border-bottom: 1px solid var(--border-line, #f0f2f5);
  background: var(--bg-secondary, #fafafa);
}

.flows-table td {
  padding: 12px 14px;
  color: var(--text-regular, #4e5969);
  border-bottom: 1px solid var(--border-line, #f0f2f5);
}

.time-col {
  color: var(--text-secondary, #86909c);
  white-space: nowrap;
}

.type-badge {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
}

.badge-balance {
  background: #fff7e6;
  color: #fa8c16;
}

.badge-points {
  background: #f0f5ff;
  color: #2f54eb;
}

.text-positive {
  color: #52c41a;
  font-weight: 600;
}

.text-negative {
  color: #f5222d;
  font-weight: 600;
}

.remark-col {
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.flow-pagination {
  display: flex;
  justify-content: flex-end;
  padding-top: 16px;
}

@media (max-width: 800px) {
  .hero-decor,
  .hero-stats {
    display: none;
  }
  .assets-row {
    grid-template-columns: 1fr;
  }
}
</style>
