<template>
  <view class="page">
    <state-block :state="state" :error-text="errorText" empty-text="暂无会员数据" @retry="loadAll">
      <template v-if="profile">
        <view class="asset" :class="{ 'asset--super': profile.isSuper }">
          <view class="asset__level">
            <text class="asset__level-text">{{ profile.isSuper ? '超级会员' : '普通会员' }}</text>
            <text v-if="profile.isSuper && profile.superExpiresAt" class="asset__level-expire">
              {{ formatTime(profile.superExpiresAt) }} 到期
            </text>
            <text v-else-if="!profile.isSuper" class="asset__level-expire">升级享更高签到积分</text>
          </view>
          <view class="asset__row">
            <view class="asset__cell">
              <text class="asset__value">{{ formatMoney(profile.balance) }}</text>
              <text class="asset__label">余额</text>
            </view>
            <view class="asset__cell">
              <text class="asset__value">{{ profile.points }}</text>
              <text class="asset__label">积分</text>
            </view>
            <view class="asset__cell">
              <text class="asset__value">Lv.{{ profile.growthLevel }}</text>
              <text class="asset__label">成长等级</text>
            </view>
          </view>
          <view class="growth">
            <view class="growth__bar">
              <view class="growth__fill" :style="{ width: growthPercent }" />
            </view>
            <text class="growth__text">{{ growthText }}</text>
          </view>
        </view>

        <view class="checkin">
          <view class="checkin__info">
            <text class="checkin__title">每日签到</text>
            <text class="checkin__meta">
              已连续 {{ profile.continuousCheckinDays }} 天 · 累计 {{ profile.totalCheckinCount }} 天
            </text>
            <text class="checkin__hint">
              {{ profile.checkedInToday ? lastCheckinText : '签到奖励以本次返回的积分、经验为准' }}
            </text>
          </view>
          <view
            class="checkin__action"
            :class="{ 'checkin__action--done': profile.checkedInToday || checking }"
            hover-class="hui-press-dark"
            @tap="doCheckin"
          >
            {{ checking ? '签到中' : profile.checkedInToday ? '今日已签到' : '立即签到' }}
          </view>
        </view>

        <view class="entry hui-row-line" hover-class="hui-press" @tap="goFlows">
          <view class="hui-icon is-sm entry__icon hui-icon--clock" />
          <text class="entry__text">余额与积分流水</text>
          <view class="hui-icon is-sm entry__arrow hui-icon--chevron-right" />
        </view>

        <view class="records">
          <text class="records__title">签到记录（近 90 天）</text>
          <view v-if="!records.length" class="records__empty">还没有签到记录，从这里开始</view>
          <view v-for="record in records" :key="record.checkinDate" class="records__row hui-row-line">
            <view class="records__left">
              <text class="records__date">{{ record.checkinDate }}</text>
              <text class="records__cont">连续 {{ record.continuousDays }} 天</text>
            </view>
            <view class="records__gain">
              <text class="records__points">+{{ record.pointsGained }} 积分</text>
              <text class="records__exp">+{{ record.experienceGained }} 经验</text>
            </view>
          </view>
        </view>
      </template>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import {
  checkin,
  getMemberProfile,
  listCheckins,
  type CheckinRecord,
  type MemberProfile,
} from '@/api/member';
import { formatTime } from '@/utils/format';
import { formatMoney } from '@/utils/mall';
import { requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { toastError, showToast } from '@/utils/ui';
import type { ListState } from '@/composables/use-paged-list';

const profile = ref<MemberProfile | null>(null);
const records = ref<CheckinRecord[]>([]);
const state = ref<ListState>('loading');
const errorText = ref('加载失败');
const checking = ref(false);

/** 进度条只按服务端给的两个数值画比例，不推算升级规则。 */
const growthPercent = computed(() => {
  const data = profile.value;
  if (!data || !data.nextLevelExperience) {
    return '100%';
  }

  const percent = Math.min(100, Math.round((data.experience / data.nextLevelExperience) * 100));

  return `${percent}%`;
});

const growthText = computed(() => {
  const data = profile.value;
  if (!data) {
    return '';
  }

  return data.nextLevelExperience
    ? `成长值 ${data.experience} / ${data.nextLevelExperience}`
    : `成长值 ${data.experience}，已达最高等级`;
});

const lastCheckinText = computed(() => {
  const data = profile.value;
  if (!data?.lastCheckinDate) {
    return '';
  }

  return `最近签到 ${data.lastCheckinDate}`;
});

async function loadAll(): Promise<void> {
  state.value = 'loading';
  try {
    const [memberProfile, checkinRecords] = await Promise.all([getMemberProfile(), listCheckins(90)]);
    profile.value = memberProfile;
    records.value = checkinRecords;
    state.value = 'ready';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

/** 签到结果一律展示接口返回值；checkedIn=false 是「今日已签」，不是失败。 */
async function doCheckin(): Promise<void> {
  if (!profile.value || profile.value.checkedInToday || checking.value) {
    return;
  }

  checking.value = true;
  try {
    const result = await checkin();
    if (!result.checkedIn) {
      showToast('今日已签到');
    } else {
      showToast(`签到成功 +${result.pointsGained} 积分 +${result.experienceGained} 经验`);
    }
    profile.value = {
      ...profile.value,
      checkedInToday: true,
      lastCheckinDate: result.checkinDate,
      totalCheckinCount: result.totalCheckinCount,
      continuousCheckinDays: result.continuousCheckinDays,
      points: result.points,
      experience: result.experience,
      growthLevel: result.growthLevel,
    };
    records.value = await listCheckins(90);
  } catch (error) {
    toastError(error, '签到失败');
  } finally {
    checking.value = false;
  }
}

function goFlows(): void {
  navigateTo('/pages/mine/asset-flows');
}

/** 每次显示都重拉：签到、支付、退款之后回到本页要立刻反映余额。 */
onShow(() => {
  if (!requireLogin()) {
    return;
  }

  void loadAll();
});
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  padding: $hui-spacing-sm $hui-gap-page-x $hui-spacing-xl;
  background: $hui-bg-color-page;
}

.asset {
  padding: $hui-spacing-md;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;
  box-shadow: $hui-shadow-card;

  &--super {
    background: $hui-member-super;

    .asset__level-text,
    .asset__value {
      color: $hui-text-color-inverse;
    }

    .asset__level-expire,
    .asset__label,
    .growth__text {
      color: rgba(255, 255, 255, 0.72);
    }

    .growth__bar {
      background: rgba(255, 255, 255, 0.22);
    }
  }

  &__level {
    display: flex;
    align-items: baseline;
  }

  &__level-text {
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__level-expire {
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__row {
    display: flex;
    margin-top: $hui-spacing-base;
  }

  &__cell {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
  }

  &__value {
    font-size: $hui-font-size-xl;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__label {
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.growth {
  display: flex;
  align-items: center;
  margin-top: $hui-spacing-base;

  &__bar {
    flex: 1;
    height: 12rpx;
    overflow: hidden;
    background: $hui-bg-color-subtle;
    border-radius: $hui-radius-pill;
  }

  &__fill {
    height: 100%;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;
  }

  &__text {
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.checkin {
  display: flex;
  align-items: center;
  margin-top: $hui-spacing-sm;
  padding: $hui-spacing-md;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;
  box-shadow: $hui-shadow-card;

  &__info {
    flex: 1;
    min-width: 0;
  }

  &__title {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__meta {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__hint {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__action {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    min-width: 176rpx;
    height: $hui-tap-height;
    margin-left: $hui-spacing-base;
    padding: 0 $hui-spacing-md;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;

    &--done {
      color: $hui-text-color-secondary;
      background: $hui-bg-color-subtle;
    }
  }
}

.entry {
  display: flex;
  align-items: center;
  min-height: $hui-tap-height;
  margin-top: $hui-spacing-sm;
  padding: $hui-spacing-sm $hui-spacing-md;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__icon {
    margin-right: $hui-spacing-sm;
  }

  &__text {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-color-primary-text;
  }
}

.records {
  margin-top: $hui-spacing-sm;
  padding: $hui-spacing-md;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__title {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__empty {
    padding: $hui-spacing-lg 0;
    font-size: $hui-font-size-sm;
    text-align: center;
    color: $hui-text-color-secondary;
  }

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: $hui-tap-height;
  }

  &__date {
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }

  &__cont {
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__gain {
    text-align: right;
  }

  &__points {
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-color-primary-text;
  }

  &__exp {
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}
</style>
