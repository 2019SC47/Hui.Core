<template>
  <view class="advisor">
    <state-block
      :state="state"
      empty-text="你还没有担任班主任的班级"
      empty-hint="教务把行政班指定给你之后，这里会列出班级人数、待审请假和预警学生"
      :error-text="errorText"
      @retry="load"
    >
      <view v-if="data" class="body">
        <view class="summary">
          <view class="summary__head">
            <text class="summary__name hui-ellipsis">{{ data.teacherName || '教师' }}</text>
            <text class="hui-chip is-outline">{{ data.currentTermName || '未设当前学期' }}</text>
          </view>
          <view class="summary__stats">
            <view class="summary__stat">
              <text class="summary__num">{{ data.classCount }}</text>
              <text class="summary__label">班级</text>
            </view>
            <view class="summary__stat">
              <text class="summary__num">{{ data.studentCount }}</text>
              <text class="summary__label">学生</text>
            </view>
            <view class="summary__stat">
              <text class="summary__num">{{ data.pendingLeaveCount }}</text>
              <text class="summary__label">待审请假</text>
            </view>
            <view class="summary__stat">
              <text class="summary__num" :class="{ 'is-warn': data.warningStudentCount > 0 }">
                {{ data.warningStudentCount }}
              </text>
              <text class="summary__label">预警学生</text>
            </view>
          </view>
          <text class="summary__note">本学期缺勤达到 3 次，或已发布成绩不及格达到 2 门。</text>
          <view
            v-if="data.pendingLeaveCount > 0"
            class="summary__action"
            hover-class="hui-press"
            @tap="goLeaveReview"
          >
            去审核请假
          </view>
        </view>

        <view v-for="item in data.classes" :key="item.classId" class="card">
          <text class="card__name hui-ellipsis">{{ classTitle(item) }}</text>
          <text class="card__meta hui-ellipsis">{{ classMeta(item) }}</text>
          <view class="card__stats">
            <text class="card__stat">学生 {{ item.studentCount }}</text>
            <text class="card__stat">待审请假 {{ item.pendingLeaveCount }}</text>
            <text class="card__stat" :class="{ 'is-warn': item.warningStudentCount > 0 }">
              预警 {{ item.warningStudentCount }}
            </text>
          </view>
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad, onPullDownRefresh, onShow } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import type { ListState } from '@/composables/use-paged-list';
import { getAdvisorDashboard, type SchoolAdvisorClassSummary, type SchoolAdvisorDashboard } from '@/api/school';
import { navigateTo } from '@/utils/navigate';

/** 班主任看的是行政班，不是另一套角色。没有班级时只给空态，页面不展示任何内部标识。 */

const schoolId = ref('');
const state = ref<ListState>('loading');
const errorText = ref('加载失败');
const data = ref<SchoolAdvisorDashboard | null>(null);
let firstShow = true;

function classTitle(item: SchoolAdvisorClassSummary): string {
  return item.className || '未命名班级';
}

function classMeta(item: SchoolAdvisorClassSummary): string {
  const parts = [item.classCode, item.majorName, item.gradeName].filter((part) => part);
  return parts.join(' · ') || '未填写专业和年级';
}

async function load(): Promise<void> {
  state.value = 'loading';
  try {
    const dashboard = await getAdvisorDashboard(schoolId.value || undefined);
    data.value = dashboard;
    state.value = (dashboard.classes ?? []).length ? 'ready' : 'empty';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

function goLeaveReview(): void {
  navigateTo(`/pages/school/leave-review?schoolId=${schoolId.value}`);
}

onLoad((options) => {
  schoolId.value = String(options?.schoolId ?? '');
  void load();
});

onShow(() => {
  if (firstShow) {
    firstShow = false;
    return;
  }
  void load();
});

onPullDownRefresh(async () => {
  try {
    await load();
  } finally {
    uni.stopPullDownRefresh();
  }
});
</script>

<style lang="scss" scoped>
.advisor {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.body {
  padding: $hui-spacing-sm $hui-gap-page-x 0;
}

.summary {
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

  &__name {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__stats {
    display: flex;
    margin-top: $hui-spacing-base;
  }

  &__stat {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4rpx;
  }

  &__num {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;

    &.is-warn {
      color: $hui-color-warning;
    }
  }

  &__label {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__note {
    display: block;
    margin-top: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    line-height: 1.5;
    color: $hui-text-color-secondary;
  }

  &__action {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 88rpx;
    margin-top: $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;
  }
}

.card {
  padding: $hui-spacing-base;
  margin-bottom: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__name {
    display: block;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__meta {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__stats {
    display: flex;
    flex-wrap: wrap;
    gap: $hui-spacing-sm $hui-spacing-base;
    margin-top: $hui-spacing-sm;
  }

  &__stat {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;

    &.is-warn {
      color: $hui-color-warning;
    }
  }
}
</style>
