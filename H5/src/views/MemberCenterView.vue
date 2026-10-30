<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { showToast } from 'vant';

import * as memberApi from '@/api/modules/member';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { useProfileStore } from '@/stores/profile';
import type { MemberCheckinRecordDto, MemberProfileDto } from '@/types/member';
import { formatDateTime } from '@/utils/format';

const router = useRouter();
const goBack = useNavBack();
const profileStore = useProfileStore();

const loading = ref(false);
const error = ref(false);
const checked = ref(false);
const checkedInToday = ref(false);
const profile = ref<MemberProfileDto | null>(null);
const records = ref<MemberCheckinRecordDto[]>([]);

async function load() {
  loading.value = true;
  error.value = false;
  try {
    const [data, list] = await Promise.all([
      memberApi.getProfile(),
      memberApi.getCheckins(90).catch(() => [] as MemberCheckinRecordDto[]),
    ]);
    profile.value = data;
    records.value = list;
    checkedInToday.value = data.checkedInToday;
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  void profileStore.load().catch(() => undefined);
  void load();
});

const nickname = computed(() => {
  const user = profileStore.profile;
  return user ? user.nickname || user.account : '会员';
});

/** 成长进度：nextLevelExperience 为升级门槛，达到即满格 */
const growthPercent = computed(() => {
  if (!profile.value) {
    return 0;
  }
  const { experience, nextLevelExperience } = profile.value;
  if (nextLevelExperience <= 0) {
    return 100;
  }
  return Math.min(100, Math.round((experience / nextLevelExperience) * 100));
});

/** 今日已签时展示最近一条记录的真实收益，未签展示上一条作为参考 */
const recentRecord = computed(() => records.value[0] ?? null);

async function doCheckin() {
  if (!profile.value || checked.value || checkedInToday.value) {
    return;
  }
  checked.value = true;
  try {
    const result = await memberApi.checkin();
    if (!result.checkedIn) {
      showToast('今天已经签到啦');
      checkedInToday.value = true;
      return;
    }
    profile.value.checkedInToday = true;
    profile.value.continuousCheckinDays = result.continuousCheckinDays;
    profile.value.totalCheckinCount = result.totalCheckinCount;
    profile.value.points = result.points;
    profile.value.experience = result.experience;
    profile.value.growthLevel = result.growthLevel;
    profile.value.lastCheckinDate = result.checkinDate;
    checkedInToday.value = true;
    records.value = await memberApi.getCheckins(90).catch(() => records.value);
    showToast(`签到成功 +${result.pointsGained} 积分`);
  } catch {
    // 拒绝文案由请求层统一提示；这里必须吸收掉，避免未处理的 rejection
  } finally {
    checked.value = false;
  }
}
</script>

<template>
  <div class="mc-page">
    <van-nav-bar title="会员中心" left-arrow fixed placeholder @click-left="goBack">
      <template #right>
        <span class="nav-action" @click="router.push({ name: 'member-flows' })">资产流水</span>
      </template>
    </van-nav-bar>

    <StateBlock :loading="loading" :error="error" :empty="!profile" empty-text="会员信息读取失败" @retry="load">
      <div v-if="profile" class="mc-body">
        <!-- 会员横幅：等级 + 余额 / 积分 -->
        <section class="mc-hero" :class="{ 'mc-hero--super': profile.isSuper }">
          <div class="mc-hero-top">
            <div class="mc-hero-name">
              <p class="mc-hero-nick">{{ nickname }}</p>
              <span class="mc-hero-level">
                {{ profile.isSuper ? `超级会员 · ${formatDateTime(profile.superExpiresAt, false)} 到期` : '普通会员' }}
              </span>
            </div>
            <span class="chip mc-hero-tag">LV{{ profile.growthLevel }}</span>
          </div>
          <div class="mc-asset">
            <div class="mc-asset-cell">
              <b class="num">{{ profile.balance.toFixed(2) }}</b>
              <span>余额（元）</span>
            </div>
            <div class="mc-asset-split" />
            <div class="mc-asset-cell">
              <b class="num">{{ profile.points }}</b>
              <span>积分</span>
            </div>
            <div class="mc-asset-split" />
            <div class="mc-asset-cell">
              <b class="num">{{ profile.experience }}</b>
              <span>成长值</span>
            </div>
          </div>
        </section>

        <!-- 成长等级进度 -->
        <section class="card mc-growth">
          <div class="mc-growth-head">
            <span class="mc-growth-title">成长等级 LV{{ profile.growthLevel }}</span>
            <span class="mc-growth-next num">
              距升级还需 {{ Math.max(0, profile.nextLevelExperience - profile.experience) }} 成长值
            </span>
          </div>
          <div class="mc-bar"><i class="mc-bar-fill" :style="{ width: `${growthPercent}%` }" /></div>
        </section>

        <!-- 签到卡：收益全部用 Core 返回值 -->
        <section class="card mc-checkin">
          <div class="mc-checkin-main">
            <p class="mc-checkin-days num">已连续签到 {{ profile.continuousCheckinDays }} 天</p>
            <p class="mc-checkin-sub num">
              累计 {{ profile.totalCheckinCount }} 天 ·
              {{ checkedInToday && recentRecord ? `本次 +${recentRecord.pointsGained} 积分 +${recentRecord.experienceGained} 成长值` : '签到领积分' }}
            </p>
          </div>
          <van-button
            class="mc-checkin-btn"
            round
            type="primary"
            :loading="checked"
            :disabled="checkedInToday"
            @click="doCheckin"
          >
            {{ checkedInToday ? '今日已签' : '立即签到' }}
          </van-button>
        </section>

        <!-- 签到记录（Core 返回数组，非分页） -->
        <section class="card mc-records">
          <h2 class="section-head mc-records-head">签到记录</h2>
          <p v-if="!records.length" class="mc-records-empty">最近还没有签到记录</p>
          <ul v-else class="mc-record-list">
            <li v-for="record in records" :key="record.checkinDate" class="mc-record">
              <span class="mc-record-date num">{{ record.checkinDate }}</span>
              <span class="mc-record-main">
                <span class="num">连续 {{ record.continuousDays }} 天</span>
              </span>
              <span class="mc-record-gain num">+{{ record.pointsGained }} 积分 · +{{ record.experienceGained }} 成长值</span>
            </li>
          </ul>
        </section>
      </div>
    </StateBlock>
  </div>
</template>

<style scoped>
.mc-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

.mc-body {
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-md) var(--h5-gap-lg) 0;
}

.mc-hero {
  padding: var(--h5-gap-lg);
  border-radius: var(--h5-radius-card);
  background: var(--h5-primary);
  color: var(--h5-on-cover);
}

.mc-hero--super {
  background: var(--h5-member-super);
}

.mc-hero-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}

.mc-hero-name {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.mc-hero-nick {
  margin: 0;
  overflow: hidden;
  font-size: 18px;
  font-weight: 600;
  line-height: 26px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mc-hero-level {
  font-size: 12px;
  opacity: 0.9;
}

.mc-hero-tag {
  flex: none;
  border-color: transparent;
  background: rgb(255 255 255 / 20%);
  color: var(--h5-on-cover);
}

.mc-asset {
  display: flex;
  align-items: center;
  margin-top: var(--h5-gap-lg);
}

.mc-asset-cell {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.mc-asset-cell b {
  font-size: 20px;
  font-weight: 600;
  line-height: 28px;
}

.mc-asset-cell span {
  font-size: 12px;
  opacity: 0.85;
}

.mc-asset-split {
  flex: none;
  width: 1px;
  height: 28px;
  background: rgb(255 255 255 / 25%);
}

.mc-growth {
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.mc-growth-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: var(--h5-gap-sm);
}

.mc-growth-title {
  font-size: 15px;
  font-weight: 600;
}

.mc-growth-next {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.mc-bar {
  height: 6px;
  overflow: hidden;
  border-radius: var(--h5-radius-pill);
  background: var(--h5-fill);
}

.mc-bar-fill {
  display: block;
  height: 100%;
  border-radius: var(--h5-radius-pill);
  background: var(--h5-primary);
}

.mc-checkin {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.mc-checkin-main {
  min-width: 0;
}

.mc-checkin-days {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}

.mc-checkin-sub {
  margin: 2px 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.mc-checkin-btn {
  flex: none;
  min-width: 88px;
}

.mc-records {
  overflow: hidden;
}

.mc-records-head {
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-gap-sm);
  margin: 0;
}

.mc-records-empty {
  padding: var(--h5-gap-lg) var(--h5-gap-lg) var(--h5-gap-xl);
  color: var(--h5-text-tertiary);
  font-size: 13px;
  text-align: center;
}

.mc-record-list {
  margin: 0;
  padding: 0 var(--h5-gap-lg) var(--h5-gap-sm);
  list-style: none;
}

.mc-record {
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: var(--h5-gap-md);
  align-items: center;
  padding: var(--h5-gap-sm) 0;
  border-top: 1px solid var(--h5-hairline);
  font-size: 13px;
}

.mc-record-date {
  color: var(--h5-text);
  font-weight: 600;
}

.mc-record-main {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.mc-record-gain {
  color: var(--h5-primary);
  font-size: 12px;
}
</style>
