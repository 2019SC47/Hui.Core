<template>
  <view class="aid">
    <view class="tabs">
      <view
        class="tabs__item"
        :class="{ 'is-active': activeTab === 'programs' }"
        hover-class="hui-press"
        @tap="switchTab('programs')"
      >
        <text class="tabs__text">开放项目</text>
      </view>
      <view
        class="tabs__item"
        :class="{ 'is-active': activeTab === 'applications' }"
        hover-class="hui-press"
        @tap="switchTab('applications')"
      >
        <text class="tabs__text">我的申请</text>
      </view>
    </view>

    <!-- 开放项目页签 -->
    <view v-if="activeTab === 'programs'">
      <state-block
        :state="programList.state.value"
        empty-text="暂无开放的资助项目"
        empty-hint="学校发布奖助学金与困难补助项目后将在此显示"
        :error-text="programList.errorText.value"
        @retry="() => programList.beginLoad(true)"
      >
        <view class="list">
          <view v-for="item in programList.items.value" :key="item.id" class="card">
            <view class="card__head">
              <text class="card__title">{{ item.name }}</text>
              <text class="hui-chip" :class="item.status === 'OPEN' ? 'is-on' : 'is-outline'">
                {{ item.status === 'OPEN' ? '开放申请' : '已截止' }}
              </text>
            </view>
            <view class="card__amount">
              资助标准：<text class="amount-num">¥{{ item.amountPerPerson }}</text>
            </view>
            <text class="card__range">申请周期：{{ formatDate(item.startsAt) }} 至 {{ formatDate(item.endsAt) }}</text>
            <text v-if="item.description" class="card__reason hui-clamp-2">{{ item.description }}</text>
            <view class="card__foot">
              <text class="card__time">编号 {{ item.code }}</text>
              <text
                v-if="item.status === 'OPEN'"
                class="card__action is-primary"
                hover-class="hui-press"
                @tap="openApply(item)"
              >
                立即申请
              </text>
            </view>
          </view>

          <view v-if="programList.loadingMore.value" class="list__more">加载中…</view>
          <view v-else-if="programList.finished.value && programList.items.value.length" class="list__more">
            共 {{ programList.totalCount.value }} 个项目
          </view>
        </view>
      </state-block>
    </view>

    <!-- 我的申请页签 -->
    <view v-else>
      <scroll-view class="filters" scroll-x>
        <view
          v-for="option in STATUS_FILTERS"
          :key="option.value"
          class="chip"
          :class="{ 'is-active': appFilterStatus === option.value }"
          hover-class="hui-press"
          @tap="onFilterStatus(option.value)"
        >
          {{ option.label }}
        </view>
      </scroll-view>

      <state-block
        :state="appList.state.value"
        empty-text="暂无资助申请记录"
        empty-hint="切换到开放项目页签可提交申请"
        :error-text="appList.errorText.value"
        @retry="() => appList.beginLoad(true)"
      >
        <view class="list">
          <view v-for="row in appList.items.value" :key="row.id" class="card">
            <view class="card__head">
              <text class="card__title">{{ row.programName }}</text>
              <text class="hui-chip" :class="schoolAidChip(row.status)">
                {{ SCHOOL_AID_STATUS_TEXT[row.status] || row.status }}
              </text>
            </view>
            <view v-if="row.awardedAmount > 0" class="card__amount">
              获批金额：<text class="amount-num">¥{{ row.awardedAmount }}</text>
            </view>
            <text class="card__reason hui-clamp-2">申请事由：{{ row.reason }}</text>
            <view class="card__foot">
              <text class="card__time">申请于 {{ formatTime(row.createdAt) }}</text>
              <text
                v-if="row.status === SCHOOL_AID_STATUS.pending"
                class="card__action"
                hover-class="hui-press"
                @tap="onCancelApp(row)"
              >
                撤回
              </text>
            </view>
          </view>

          <view v-if="appList.loadingMore.value" class="list__more">加载中…</view>
          <view v-else-if="appList.finished.value && appList.items.value.length" class="list__more">
            共 {{ appList.totalCount.value }} 条
          </view>
        </view>
      </state-block>
    </view>

    <!-- 申请弹窗 -->
    <view v-if="applyModalVisible" class="modal-mask" @tap.self="applyModalVisible = false">
      <view class="modal-box">
        <view class="modal-head">
          <text class="modal-title">申请资助项目</text>
          <text class="modal-sub">{{ applyingProgram?.name }}</text>
        </view>
        <view class="modal-body">
          <text class="modal-standard">资助标准：¥{{ applyingProgram?.amountPerPerson }}</text>
          <textarea
            v-model="applyReason"
            class="modal-input"
            maxlength="1000"
            placeholder="请详细阐述申请事由与个人困难情况（最多1000字）…"
          />
          <text class="modal-count">{{ applyReason.length }}/1000</text>
        </view>
        <view class="modal-foot">
          <button class="modal-btn is-cancel" hover-class="hui-press" @tap="applyModalVisible = false">取消</button>
          <button class="modal-btn is-submit" hover-class="hui-press-dark" :disabled="submitting" @tap="submitApply">
            {{ submitting ? '提交中…' : '确认提交' }}
          </button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import { usePagedList } from '@/composables/use-paged-list';
import { formatTime } from '@/utils/format';
import { showConfirm, showToast, toastError } from '@/utils/ui';
import {
  listStudentAidPrograms,
  listStudentAidApplications,
  submitStudentAid,
  cancelStudentAid,
  schoolAidChip,
  SCHOOL_AID_STATUS,
  SCHOOL_AID_STATUS_TEXT,
  type SchoolStudentAidProgram,
  type SchoolStudentAidApplication,
} from '@/api/school';

const STATUS_FILTERS = [
  { label: '全部', value: '' },
  { label: SCHOOL_AID_STATUS_TEXT[SCHOOL_AID_STATUS.pending], value: SCHOOL_AID_STATUS.pending },
  { label: SCHOOL_AID_STATUS_TEXT[SCHOOL_AID_STATUS.approved], value: SCHOOL_AID_STATUS.approved },
  { label: SCHOOL_AID_STATUS_TEXT[SCHOOL_AID_STATUS.rejected], value: SCHOOL_AID_STATUS.rejected },
  { label: SCHOOL_AID_STATUS_TEXT[SCHOOL_AID_STATUS.cancelled], value: SCHOOL_AID_STATUS.cancelled },
];

const schoolId = ref('');
const activeTab = ref<'programs' | 'applications'>('programs');
const appFilterStatus = ref('');

const programList = usePagedList((pageIndex, pageSize) =>
  listStudentAidPrograms({
    schoolId: schoolId.value || undefined,
    pageIndex,
    pageSize,
  })
);

const appList = usePagedList((pageIndex, pageSize) =>
  listStudentAidApplications({
    schoolId: schoolId.value || undefined,
    pageIndex,
    pageSize,
  })
);

function switchTab(tab: 'programs' | 'applications'): void {
  activeTab.value = tab;
  if (tab === 'programs' && !programList.items.value.length) {
    programList.beginLoad(true);
  } else if (tab === 'applications' && !appList.items.value.length) {
    appList.beginLoad(true);
  }
}

function onFilterStatus(val: string): void {
  appFilterStatus.value = val;
  appList.beginLoad(true);
}

function formatDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${m}-${day}`;
}

// ---------------- 申请提交弹窗 ----------------
const applyModalVisible = ref(false);
const applyingProgram = ref<SchoolStudentAidProgram | null>(null);
const applyReason = ref('');
const submitting = ref(false);

function openApply(item: SchoolStudentAidProgram): void {
  applyingProgram.value = item;
  applyReason.value = '';
  applyModalVisible.value = true;
}

async function submitApply(): Promise<void> {
  const reason = applyReason.value.trim();
  if (!reason) {
    showToast('请填写申请事由');
    return;
  }
  if (!applyingProgram.value) return;

  submitting.value = true;
  try {
    await submitStudentAid({
      schoolId: schoolId.value || undefined,
      programId: applyingProgram.value.id,
      reason,
    });
    showToast('资助申请已提交');
    applyModalVisible.value = false;
    activeTab.value = 'applications';
    await appList.loadQuiet(true);
  } catch (error) {
    toastError(error, '资助申请提交失败');
  } finally {
    submitting.value = false;
  }
}

// ---------------- 撤回申请 ----------------
function newCommandId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const rand = (Math.random() * 16) | 0;
    const value = ch === 'x' ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}

async function onCancelApp(row: SchoolStudentAidApplication): Promise<void> {
  if (!(await showConfirm('确定撤回该资助申请吗？撤回后不可恢复。'))) {
    return;
  }
  try {
    await cancelStudentAid(row.id, {
      schoolId: schoolId.value || undefined,
      commandId: newCommandId(),
      expectedRevision: row.revision,
      reason: '学生本人撤回',
    });
    showToast('已撤回申请');
    await appList.loadQuiet(true);
  } catch (error) {
    toastError(error, '撤回失败');
  }
}

onLoad((query) => {
  if (query?.schoolId) {
    schoolId.value = String(query.schoolId);
  }
  programList.beginLoad(true);
});

onPullDownRefresh(async () => {
  if (activeTab.value === 'programs') {
    await programList.loadQuiet(true);
  } else {
    await appList.loadQuiet(true);
  }
  uni.stopPullDownRefresh();
});

onReachBottom(() => {
  if (activeTab.value === 'programs') {
    void programList.loadMore();
  } else {
    void appList.loadMore();
  }
});
</script>

<style scoped lang="scss">
.aid {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.tabs {
  display: flex;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;

  &__item {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 88rpx;
    font-size: $hui-font-size-md;
    color: $hui-text-color-secondary;
    position: relative;

    &.is-active {
      font-weight: $hui-font-weight-medium;
      color: $hui-color-primary;

      &::after {
        content: '';
        position: absolute;
        bottom: 0;
        left: 25%;
        right: 25%;
        height: 4rpx;
        background: $hui-color-primary;
        border-radius: $hui-radius-pill;
      }
    }
  }
}

.filters {
  position: sticky;
  top: 0;
  z-index: 2;
  white-space: nowrap;
  padding: $hui-spacing-sm $hui-gap-page-x;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;
}

.chip {
  display: inline-flex;
  align-items: center;
  height: $hui-tap-height;
  padding: 0 $hui-spacing-base;
  margin-right: $hui-spacing-sm;
  font-size: $hui-font-size-sm;
  color: $hui-text-color-secondary;
  background: $hui-bg-color-page;
  border-radius: $hui-radius-pill;

  &.is-active {
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
  }
}

.list {
  padding: $hui-spacing-sm $hui-gap-page-x 0;
}

.card {
  padding: $hui-spacing-base;
  margin-bottom: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $hui-spacing-sm;
  }

  &__title {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__amount {
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;

    .amount-num {
      font-size: $hui-font-size-md;
      font-weight: $hui-font-weight-medium;
      color: $hui-color-primary;
    }
  }

  &__range {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__reason {
    margin-top: 6rpx;
    font-size: $hui-font-size-sm;
    line-height: 40rpx;
    color: $hui-text-color;
  }

  &__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: $hui-spacing-sm;
    padding-top: $hui-spacing-xs;
    border-top: $hui-hairline;
  }

  &__time {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__action {
    padding: 0 $hui-spacing-base;
    height: 56rpx;
    line-height: 56rpx;
    font-size: $hui-font-size-sm;
    color: $hui-color-danger;
    border: $hui-hairline;
    border-radius: $hui-radius-pill;

    &.is-primary {
      color: $hui-text-color-inverse;
      background: $hui-color-primary;
      border: none;
    }
  }
}

.list__more {
  padding: $hui-spacing-base 0;
  font-size: $hui-font-size-xs;
  text-align: center;
  color: $hui-text-color-secondary;
}

.modal-mask {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.45);
}

.modal-box {
  width: 85vw;
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;
}

.modal-head {
  margin-bottom: $hui-spacing-sm;
}

.modal-title {
  display: block;
  font-size: $hui-font-size-lg;
  font-weight: $hui-font-weight-medium;
  color: $hui-text-color;
}

.modal-sub {
  display: block;
  margin-top: 4rpx;
  font-size: $hui-font-size-sm;
  color: $hui-text-color-secondary;
}

.modal-standard {
  display: block;
  margin-bottom: $hui-spacing-xs;
  font-size: $hui-font-size-sm;
  color: $hui-color-primary;
}

.modal-input {
  width: 100%;
  height: 200rpx;
  padding: $hui-spacing-sm;
  font-size: $hui-font-size-sm;
  line-height: 38rpx;
  color: $hui-text-color;
  background: $hui-bg-color-page;
  border-radius: $hui-radius-sm;
  box-sizing: border-box;
}

.modal-count {
  display: block;
  text-align: right;
  margin-top: 4rpx;
  font-size: $hui-font-size-xs;
  color: $hui-text-color-secondary;
}

.modal-foot {
  display: flex;
  gap: $hui-spacing-sm;
  margin-top: $hui-spacing-base;
}

.modal-btn {
  flex: 1;
  height: 72rpx;
  line-height: 72rpx;
  font-size: $hui-font-size-sm;
  border-radius: $hui-radius-pill;

  &.is-cancel {
    color: $hui-text-color;
    background: $hui-bg-color-page;
  }

  &.is-submit {
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
  }
}
</style>
