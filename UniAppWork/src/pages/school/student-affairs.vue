<template>
  <view class="affairs">
    <view class="tabs">
      <view
        class="tabs__item"
        :class="{ 'is-active': activeTab === 'awards' }"
        hover-class="hui-press"
        @tap="switchTab('awards')"
      >
        <text class="tabs__text">奖惩记录</text>
      </view>
      <view
        class="tabs__item"
        :class="{ 'is-active': activeTab === 'changes' }"
        hover-class="hui-press"
        @tap="switchTab('changes')"
      >
        <text class="tabs__text">学籍异动</text>
      </view>
    </view>

    <view v-if="activeTab === 'awards'">
      <view class="filters">
        <view
          v-for="option in RECORD_FILTERS"
          :key="option.value"
          class="filters__item"
          :class="{ 'is-active': recordFilter === option.value }"
          hover-class="hui-press"
          @tap="pickRecordFilter(option.value)"
        >
          {{ option.label }}
        </view>
      </view>

      <state-block
        :state="awards.state.value"
        empty-text="暂无奖惩记录"
        empty-hint="奖励与处分发布后会在这里显示"
        :error-text="awards.errorText.value"
        @retry="reloadAwards"
      >
        <view class="list">
          <view
            v-for="row in awards.items.value"
            :key="row.id"
            class="card hui-row-line"
            hover-class="hui-press"
            @tap="openAward(row)"
          >
            <view class="card__main">
              <view class="card__head">
                <text class="card__title hui-ellipsis">{{ row.title }}</text>
                <text class="hui-chip" :class="awardChip(row.status)">{{ awardStatusText(row.status) }}</text>
              </view>
              <text class="card__sub hui-ellipsis">
                {{ awardTypeText(row.recordType) }} · {{ row.code }}
              </text>
              <text class="card__sub">生效 {{ row.effectiveDate }}</text>
            </view>
          </view>

          <view v-if="awards.loadingMore.value" class="list__more">加载中…</view>
        </view>
      </state-block>
    </view>

    <view v-else>
      <view class="filters">
        <view
          v-for="option in CHANGE_FILTERS"
          :key="option.value"
          class="filters__item"
          :class="{ 'is-active': changeFilter === option.value }"
          hover-class="hui-press"
          @tap="pickChangeFilter(option.value)"
        >
          {{ option.label }}
        </view>
      </view>

      <state-block
        :state="changes.state.value"
        empty-text="暂无学籍异动"
        empty-hint="休学、复学、退学与转班的申请与结果都会记在这里"
        :error-text="changes.errorText.value"
        @retry="reloadChanges"
      >
        <view class="list">
          <view
            v-for="row in changes.items.value"
            :key="row.id"
            class="card hui-row-line"
            hover-class="hui-press"
            @tap="openChange(row)"
          >
            <view class="card__main">
              <view class="card__head">
                <text class="card__title hui-ellipsis">{{ changeTypeText(row.changeType) }}</text>
                <text class="hui-chip" :class="changeChip(row.status)">{{ changeStatusText(row.status) }}</text>
              </view>
              <text class="card__sub hui-ellipsis">
                {{ studentStatusText(row.oldStatus) }} → {{ studentStatusText(row.newStatus) }}
              </text>
              <text class="card__sub">申请 {{ displayDate(row.createdAt) }}</text>
            </view>
          </view>

          <view v-if="changes.loadingMore.value" class="list__more">加载中…</view>
        </view>
      </state-block>
    </view>

    <view v-if="detailOpen" class="sheet">
      <view class="sheet__mask" @tap="closeDetail" />
      <scroll-view class="sheet__panel" scroll-y>
        <view v-if="detailLoading" class="sheet__hint">加载中…</view>

        <template v-else-if="awardDetail">
          <view class="sheet__head">
            <text class="sheet__title hui-ellipsis">{{ awardDetail.title }}</text>
            <text class="hui-chip" :class="awardChip(awardDetail.status)">
              {{ awardStatusText(awardDetail.status) }}
            </text>
          </view>
          <text class="sheet__hint">{{ awardTypeText(awardDetail.recordType) }} · {{ awardDetail.code }}</text>

          <view class="field">
            <text class="field__label">生效日期</text>
            <text class="field__value">{{ awardDetail.effectiveDate }}</text>
          </view>
          <view class="field">
            <text class="field__label">事由</text>
            <text class="field__value">{{ awardDetail.reason || '未填写' }}</text>
          </view>
          <view class="field">
            <text class="field__label">发布时间</text>
            <text class="field__value">{{ displayDate(awardDetail.publishedAt) }}</text>
          </view>
          <view v-if="awardDetail.revokedAt" class="field">
            <text class="field__label">撤销时间</text>
            <text class="field__value">{{ displayDate(awardDetail.revokedAt) }}</text>
          </view>

          <view class="flow">
            <text class="flow__title">处理记录</text>
            <view v-for="action in awardActions" :key="`${action.revision}-${action.actionType}`" class="flow__row">
              <view class="flow__dot" :class="{ 'is-revoke': action.actionType === 'REVOKE' }" />
              <view class="flow__main">
                <text class="flow__name">
                  {{ SCHOOL_AWARD_ACTION_TEXT[action.actionType] || action.actionType }} · 第 {{ action.revision }} 版
                </text>
                <text v-if="action.reason" class="flow__reason">{{ action.reason }}</text>
                <text class="flow__time">{{ displayDate(action.createdAt) }}</text>
              </view>
            </view>
            <text v-if="!awardActions.length" class="sheet__hint">暂无处理记录</text>
          </view>
        </template>

        <template v-else-if="changeDetail">
          <view class="sheet__head">
            <text class="sheet__title hui-ellipsis">{{ changeTypeText(changeDetail.changeType) }}</text>
            <text class="hui-chip" :class="changeChip(changeDetail.status)">
              {{ changeStatusText(changeDetail.status) }}
            </text>
          </view>

          <view class="field">
            <text class="field__label">学籍变化</text>
            <text class="field__value">
              {{ studentStatusText(changeDetail.oldStatus) }} → {{ studentStatusText(changeDetail.newStatus) }}
            </text>
          </view>
          <view class="field">
            <text class="field__label">申请事由</text>
            <text class="field__value">{{ changeDetail.reason || '未填写' }}</text>
          </view>
          <view class="field">
            <text class="field__label">申请时间</text>
            <text class="field__value">{{ displayDate(changeDetail.createdAt) }}</text>
          </view>
          <view v-if="changeDetail.reviewedAt" class="field">
            <text class="field__label">审核时间</text>
            <text class="field__value">{{ displayDate(changeDetail.reviewedAt) }}</text>
          </view>
          <view v-if="changeDetail.reviewComment" class="field">
            <text class="field__label">审核意见</text>
            <text class="field__value">{{ changeDetail.reviewComment }}</text>
          </view>
        </template>
      </scroll-view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import { usePagedList } from '@/composables/use-paged-list';
import { formatTime } from '@/utils/format';
import { toastError } from '@/utils/ui';
import {
  getStudentAcademicChange,
  getStudentAwardDiscipline,
  listStudentAcademicChanges,
  listStudentAwardActions,
  listStudentAwardDisciplines,
  SCHOOL_AWARD_ACTION_TEXT,
  SCHOOL_AWARD_RECORD_TYPE_TEXT,
  SCHOOL_AWARD_STATUS,
  SCHOOL_AWARD_STATUS_TEXT,
  SCHOOL_CHANGE_STATUS,
  SCHOOL_CHANGE_STATUS_TEXT,
  SCHOOL_CHANGE_TYPE_TEXT,
  SCHOOL_STUDENT_STATUS_TEXT,
  type SchoolStudentAcademicChange,
  type SchoolStudentAwardAction,
  type SchoolStudentAwardDiscipline,
} from '@/api/school';

/** 学生事务：奖惩记录与学籍异动两条只读流，详情走底部面板。 */

type Tab = 'awards' | 'changes';

const RECORD_FILTERS = [
  { label: '全部', value: '' },
  { label: '奖励', value: 'AWARD' },
  { label: '处分', value: 'DISCIPLINE' },
];

const CHANGE_FILTERS = [
  { label: '全部', value: '' },
  { label: '待审核', value: 'PENDING' },
  { label: '已通过', value: 'APPROVED' },
  { label: '已驳回', value: 'REJECTED' },
];

const schoolId = ref('');
const activeTab = ref<Tab>('awards');
const recordFilter = ref('');
const changeFilter = ref('');

const awards = usePagedList<SchoolStudentAwardDiscipline>((pageIndex, pageSize) =>
  listStudentAwardDisciplines({
    schoolId: schoolId.value || undefined,
    recordType: recordFilter.value || undefined,
    pageIndex,
    pageSize,
  })
);

const changes = usePagedList<SchoolStudentAcademicChange>((pageIndex, pageSize) =>
  listStudentAcademicChanges({
    schoolId: schoolId.value || undefined,
    status: changeFilter.value || undefined,
    pageIndex,
    pageSize,
  })
);

const detailOpen = ref(false);
const detailLoading = ref(false);
const awardDetail = ref<SchoolStudentAwardDiscipline | null>(null);
const awardActions = ref<SchoolStudentAwardAction[]>([]);
const changeDetail = ref<SchoolStudentAcademicChange | null>(null);

function awardTypeText(value: string): string {
  return SCHOOL_AWARD_RECORD_TYPE_TEXT[value] || value;
}

function awardStatusText(value: string): string {
  return SCHOOL_AWARD_STATUS_TEXT[value] || value;
}

function awardChip(value: string): string {
  return value === SCHOOL_AWARD_STATUS.revoked ? 'is-warn' : 'is-accent';
}

function changeTypeText(value: string): string {
  return SCHOOL_CHANGE_TYPE_TEXT[value] || value;
}

function changeStatusText(value: string): string {
  return SCHOOL_CHANGE_STATUS_TEXT[value] || value;
}

function changeChip(value: string): string {
  if (value === SCHOOL_CHANGE_STATUS.pending) {
    return 'is-warn';
  }
  return value === SCHOOL_CHANGE_STATUS.approved ? 'is-accent' : '';
}

function studentStatusText(value: string): string {
  return SCHOOL_STUDENT_STATUS_TEXT[value] || value;
}

function displayDate(value: string | null | undefined): string {
  if (!value) {
    return '—';
  }
  return formatTime(value) || value;
}

function reloadAwards(): Promise<void> {
  return awards.loadQuiet(true);
}

function reloadChanges(): Promise<void> {
  return changes.loadQuiet(true);
}

function switchTab(tab: Tab): void {
  if (activeTab.value === tab) {
    return;
  }
  activeTab.value = tab;
  if (tab === 'awards' && !awards.items.value.length) {
    void reloadAwards();
  }
  if (tab === 'changes' && !changes.items.value.length) {
    void reloadChanges();
  }
}

function pickRecordFilter(value: string): void {
  if (recordFilter.value === value) {
    return;
  }
  recordFilter.value = value;
  void reloadAwards();
}

function pickChangeFilter(value: string): void {
  if (changeFilter.value === value) {
    return;
  }
  changeFilter.value = value;
  void reloadChanges();
}

function resetDetail(): void {
  awardDetail.value = null;
  awardActions.value = [];
  changeDetail.value = null;
}

async function openAward(row: SchoolStudentAwardDiscipline): Promise<void> {
  resetDetail();
  detailOpen.value = true;
  detailLoading.value = true;
  try {
    const [record, actions] = await Promise.all([
      getStudentAwardDiscipline(row.id, schoolId.value || undefined),
      listStudentAwardActions(row.id, schoolId.value || undefined).catch(() => [] as SchoolStudentAwardAction[]),
    ]);
    awardDetail.value = record;
    awardActions.value = actions;
  } catch (error) {
    detailOpen.value = false;
    toastError(error, '奖惩详情加载失败');
    return;
  } finally {
    detailLoading.value = false;
  }
}

async function openChange(row: SchoolStudentAcademicChange): Promise<void> {
  resetDetail();
  detailOpen.value = true;
  detailLoading.value = true;
  try {
    changeDetail.value = await getStudentAcademicChange(row.id, schoolId.value || undefined);
  } catch (error) {
    detailOpen.value = false;
    toastError(error, '学籍异动详情加载失败');
    return;
  } finally {
    detailLoading.value = false;
  }
}

function closeDetail(): void {
  detailOpen.value = false;
  detailLoading.value = false;
  resetDetail();
}

onLoad((options) => {
  schoolId.value = String(options?.schoolId ?? '');
  const tab = String(options?.tab ?? '');
  if (tab === 'changes') {
    activeTab.value = 'changes';
  }
  void (activeTab.value === 'awards' ? reloadAwards() : reloadChanges());
});

onPullDownRefresh(async () => {
  try {
    await (activeTab.value === 'awards' ? reloadAwards() : reloadChanges());
  } finally {
    uni.stopPullDownRefresh();
  }
});

onReachBottom(() => {
  void (activeTab.value === 'awards' ? awards.loadMore() : changes.loadMore());
});
</script>

<style lang="scss" scoped>
.affairs {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.tabs {
  display: flex;
  gap: $hui-spacing-sm;
  padding: $hui-spacing-sm $hui-gap-page-x 0;

  &__item {
    flex: 1;
    height: 64rpx;
    line-height: 64rpx;
    text-align: center;
    background: $hui-bg-color;
    border-radius: $hui-radius-pill;

    &.is-active {
      background: $hui-color-primary-light;
    }
  }

  &__text {
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__item.is-active &__text {
    color: $hui-color-primary-text;
    font-weight: $hui-font-weight-medium;
  }
}

.filters {
  display: flex;
  gap: $hui-spacing-xs;
  padding: $hui-spacing-sm $hui-gap-page-x 0;

  &__item {
    padding: 0 $hui-spacing-base;
    height: 56rpx;
    line-height: 56rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
    background: $hui-bg-color;
    border-radius: $hui-radius-pill;
    border: 1rpx solid $hui-border-color;

    &.is-active {
      color: $hui-color-primary-text;
      border-color: $hui-color-primary-border;
      background: $hui-color-primary-light;
    }
  }
}

.list {
  margin: $hui-spacing-sm $hui-gap-page-x 0;
  padding: 0 $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;
}

.card {
  display: flex;
  align-items: center;
  gap: $hui-spacing-sm;
  padding: $hui-spacing-sm 0;

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__head {
    display: flex;
    align-items: center;
    gap: $hui-spacing-sm;
  }

  &__title {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-md;
    color: $hui-text-color;
  }

  &__sub {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.list__more {
  padding: $hui-spacing-base 0;
  font-size: $hui-font-size-xs;
  text-align: center;
  color: $hui-text-color-secondary;
}

.sheet {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 20;

  &__mask {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    background: rgba(0, 0, 0, 0.45);
  }

  &__panel {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    max-height: 80vh;
    padding: $hui-spacing-base $hui-gap-page-x calc($hui-spacing-base + env(safe-area-inset-bottom));
    background: $hui-bg-color;
    border-radius: $hui-radius-lg $hui-radius-lg 0 0;
  }

  &__head {
    display: flex;
    align-items: center;
    gap: $hui-spacing-sm;
  }

  &__title {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__hint {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.field {
  display: flex;
  gap: $hui-spacing-sm;
  padding: $hui-spacing-sm 0;
  border-bottom: $hui-hairline;

  &__label {
    width: 160rpx;
    flex-shrink: 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__value {
    flex: 1;
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }
}

.flow {
  margin-top: $hui-spacing-base;

  &__title {
    display: block;
    margin-bottom: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__row {
    display: flex;
    gap: $hui-spacing-sm;
    padding: $hui-spacing-xs 0;
  }

  &__dot {
    flex-shrink: 0;
    width: 16rpx;
    height: 16rpx;
    margin-top: 10rpx;
    border-radius: 50%;
    background: $hui-color-success;

    &.is-revoke {
      background: $hui-color-warning;
    }
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__name {
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }

  &__reason {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__time {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }
}
</style>
