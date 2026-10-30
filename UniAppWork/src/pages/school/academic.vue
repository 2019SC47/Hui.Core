<template>
  <view class="academic">
    <state-block
      :state="state"
      empty-text="暂无学业档案"
      empty-hint="档案随教务选课与成绩发布生成"
      :error-text="errorText"
      @retry="load"
    >
      <view v-if="overview" class="profile">
        <view class="profile__head">
          <text class="profile__name hui-ellipsis">{{ overview.name }}</text>
          <text class="profile__no">{{ overview.studentNo }}</text>
        </view>
        <text class="profile__line">{{ overview.className }}</text>
        <text class="profile__line">{{ overview.departmentName }} / {{ overview.majorName }} / {{ overview.gradeName }}</text>
        <text v-if="overview.currentTermName" class="hui-chip is-accent profile__term">
          {{ overview.currentTermName }}
        </text>
      </view>

      <view v-if="overview" class="metrics">
        <view class="metrics__cell">
          <text class="metrics__value">{{ overview.publishedCourseCount }}</text>
          <text class="metrics__label">已发布课程</text>
        </view>
        <view class="metrics__cell">
          <text class="metrics__value">{{ fixed(overview.totalCredits, 1) }}</text>
          <text class="metrics__label">总学分</text>
        </view>
        <view class="metrics__cell">
          <text class="metrics__value">{{ fixed(overview.averageScore, 1) }}</text>
          <text class="metrics__label">平均分</text>
        </view>
        <view class="metrics__cell">
          <text class="metrics__value">{{ fixed(overview.weightedGpa, 2) }}</text>
          <text class="metrics__label">加权绩点</text>
        </view>
      </view>

      <view v-if="overview" class="section">
        <text class="section__title">考勤概览</text>
        <view class="checks">
          <view class="checks__cell">
            <text class="checks__value is-warn">{{ overview.absenceCount }}</text>
            <text class="checks__label">缺勤</text>
          </view>
          <view class="checks__cell">
            <text class="checks__value">{{ overview.lateCount }}</text>
            <text class="checks__label">迟到</text>
          </view>
          <view class="checks__cell">
            <text class="checks__value">{{ overview.leaveCount }}</text>
            <text class="checks__label">请假</text>
          </view>
          <view class="checks__cell">
            <text class="checks__value is-warn">{{ overview.pendingLeaveCount }}</text>
            <text class="checks__label">待审请假</text>
          </view>
        </view>
      </view>

      <view v-if="today" class="section">
        <view class="section__head">
          <text class="section__title">今日</text>
          <text class="section__meta">{{ today.date }}</text>
        </view>
        <view v-if="today.courses.length" class="rows">
          <view v-for="item in today.courses" :key="item.sessionId" class="row hui-row-line">
            <view class="row__main">
              <text class="row__title hui-ellipsis">{{ item.courseName }}</text>
              <text class="row__sub hui-ellipsis">{{ item.classroomName || '未排教室' }} · {{ item.teacherName }}</text>
            </view>
            <text class="row__tail">第{{ item.startSection }}-{{ item.endSection }}节</text>
          </view>
        </view>
        <text v-else class="section__empty">今天没有排课</text>

        <view v-if="today.todos.length" class="rows">
          <view v-for="(todo, index) in today.todos" :key="`${todo.type}-${index}`" class="row hui-row-line">
            <view class="row__main">
              <text class="row__title hui-ellipsis">{{ todo.title }}</text>
              <text v-if="todo.description" class="row__sub hui-ellipsis">{{ todo.description }}</text>
            </view>
            <text v-if="todo.dueAt" class="row__tail">{{ shortDate(todo.dueAt) }}</text>
          </view>
        </view>
      </view>

      <view class="section">
        <view class="section__head">
          <text class="section__title">宿舍</text>
          <text class="section__action" hover-class="hui-press" @tap="refreshDormitory">刷新</text>
        </view>
        <view v-if="dormitory" class="dorm">
          <text class="dorm__room">{{ dormitory.buildingName }} {{ dormitory.roomName }}</text>
          <text class="dorm__meta">{{ dormitory.bedNo }} 号床 · {{ dormitory.status }}</text>
          <text class="dorm__meta">入住 {{ dormitory.checkInDate }}</text>
        </view>
        <text v-else class="section__empty">暂无在住宿舍</text>

        <view v-if="dormitoryHistory.length" class="rows">
          <view v-for="item in dormitoryHistory" :key="item.assignmentId" class="row hui-row-line">
            <view class="row__main">
              <text class="row__title hui-ellipsis">{{ item.buildingName }} {{ item.roomName }}</text>
              <text class="row__sub hui-ellipsis">{{ item.bedNo }} 号床 · {{ item.status }}</text>
            </view>
            <text class="row__tail">{{ item.checkInDate }} 起</text>
          </view>
        </view>
      </view>

      <view class="section">
        <text class="section__title">学期成绩</text>
        <view v-if="summaries.length" class="rows">
          <view v-for="item in summaries" :key="item.termId" class="row hui-row-line">
            <view class="row__main">
              <text class="row__title hui-ellipsis">{{ item.termName }}</text>
              <text class="row__sub hui-ellipsis">
                {{ item.courseCount }} 门 · {{ fixed(item.totalCredits, 1) }} 学分 · 绩点
                {{ fixed(item.weightedGpa, 2) }}
              </text>
            </view>
            <text class="row__tail">{{ fixed(item.averageScore, 1) }}</text>
          </view>
        </view>
        <text v-else class="section__empty">暂无已发布成绩</text>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad, onPullDownRefresh } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import type { ListState } from '@/composables/use-paged-list';
import { toastError } from '@/utils/ui';
import {
  getStudentAcademicOverview,
  getStudentDormitory,
  getStudentToday,
  listStudentDormitoryHistory,
  listStudentGradeSummaries,
  type SchoolDormitoryInfo,
  type SchoolStudentAcademicOverview,
  type SchoolStudentTermGradeSummary,
  type SchoolStudentToday,
} from '@/api/school';

/** 学业档案：总览指标、考勤概览、今日安排、宿舍与学期成绩汇总一次聚合。 */

const schoolId = ref('');
const state = ref<ListState>('loading');
const errorText = ref('加载失败');
const overview = ref<SchoolStudentAcademicOverview | null>(null);
const summaries = ref<SchoolStudentTermGradeSummary[]>([]);
const today = ref<SchoolStudentToday | null>(null);
const dormitory = ref<SchoolDormitoryInfo | null>(null);
const dormitoryHistory = ref<SchoolDormitoryInfo[]>([]);

/** 汇总为可空字段，缺失时展示占位符而不是 NaN。 */
function fixed(value: number | null | undefined, digits: number): string {
  return value === null || value === undefined ? '—' : Number(value).toFixed(digits);
}

function shortDate(value: string): string {
  return value.length >= 10 ? value.slice(5, 10) : value;
}

async function load(): Promise<void> {
  state.value = 'loading';
  try {
    const scope = schoolId.value || undefined;
    const [head, terms, day, history] = await Promise.all([
      getStudentAcademicOverview(scope),
      listStudentGradeSummaries(scope).catch(() => [] as SchoolStudentTermGradeSummary[]),
      getStudentToday(scope).catch(() => null),
      listStudentDormitoryHistory(scope).catch(() => [] as SchoolDormitoryInfo[]),
    ]);
    overview.value = head;
    summaries.value = terms;
    today.value = day;
    dormitory.value = head.dormitory ?? null;
    dormitoryHistory.value = history;
    state.value = 'ready';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

/** 宿舍可单独刷新，避免为了换个床位信息重拉整页学业档案。 */
async function refreshDormitory(): Promise<void> {
  try {
    dormitory.value = await getStudentDormitory(schoolId.value || undefined);
  } catch (error) {
    toastError(error, '宿舍信息刷新失败');
  }
}

onLoad((options) => {
  schoolId.value = String(options?.schoolId ?? '');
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
.academic {
  min-height: 100vh;
  padding: calc($hui-spacing-sm + env(safe-area-inset-top)) 0 calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.profile {
  margin: 0 $hui-gap-page-x;
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__head {
    display: flex;
    align-items: baseline;
    gap: $hui-spacing-sm;
  }

  &__name {
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__no {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__line {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__term {
    margin-top: $hui-spacing-sm;
  }
}

.metrics {
  display: flex;
  margin: $hui-spacing-sm $hui-gap-page-x 0;
  padding: $hui-spacing-base 0;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__cell {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4rpx;
  }

  &__value {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__label {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.section {
  margin: $hui-spacing-sm $hui-gap-page-x 0;
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__title {
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__meta {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__action {
    padding: 0 $hui-spacing-sm;
    height: 48rpx;
    line-height: 48rpx;
    font-size: $hui-font-size-xs;
    color: $hui-color-primary;
    border: 1rpx solid $hui-color-primary;
    border-radius: $hui-radius-pill;
  }

  &__empty {
    display: block;
    padding: $hui-spacing-sm 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-placeholder;
  }
}

.checks {
  display: flex;
  margin-top: $hui-spacing-sm;

  &__cell {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4rpx;
  }

  &__value {
    font-size: $hui-font-size-sm;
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
}

.rows {
  margin-top: $hui-spacing-xs;
}

.row {
  display: flex;
  align-items: center;
  gap: $hui-spacing-sm;
  padding: $hui-spacing-sm 0;

  &:last-child {
    border-bottom: none;
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__title {
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }

  &__sub {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__tail {
    flex-shrink: 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.dorm {
  margin-top: $hui-spacing-sm;

  &__room {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__meta {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}
</style>
