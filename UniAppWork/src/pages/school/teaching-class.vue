<template>
  <view class="klass">
    <view v-if="classes.length > 1" class="bar">
      <picker mode="selector" :range="classLabels" :value="classIndex" @change="onClassChange">
        <view class="bar__picker hui-row-line" hover-class="hui-press">
          <text class="bar__text hui-ellipsis">{{ classLabels[classIndex] }}</text>
          <view class="hui-icon is-xs hui-icon--chevron-down" />
        </view>
      </picker>
    </view>

    <state-block
      :state="state"
      empty-text="暂无任教教学班"
      empty-hint="教学班由教务排课分配"
      :error-text="errorText"
      @retry="reload"
    >
      <view v-if="detail" class="head">
        <view class="head__top">
          <text class="head__name hui-ellipsis">{{ detail.courseName }}</text>
          <text class="hui-chip">{{ classStatusText }}</text>
        </view>
        <text class="head__line hui-ellipsis">{{ detail.code }} · {{ detail.name }}</text>
        <text class="head__line">{{ detail.termName }} · {{ fixed(detail.credits, 1) }} 学分</text>
        <text class="head__line">
          第 {{ detail.startWeek }}-{{ detail.endWeek }} 周 · {{ detail.studentCount }}/{{ detail.capacity }} 人
        </text>
      </view>

      <view v-if="stats" class="metrics">
        <view class="metrics__cell">
          <text class="metrics__value">{{ stats.completedSessionCount }}/{{ stats.sessionCount }}</text>
          <text class="metrics__label">已完成节次</text>
        </view>
        <view class="metrics__cell">
          <text class="metrics__value">{{ stats.attendanceRecordCount }}</text>
          <text class="metrics__label">点名记录</text>
        </view>
        <view class="metrics__cell">
          <text class="metrics__value is-warn">{{ stats.absenceCount }}</text>
          <text class="metrics__label">缺勤</text>
        </view>
        <view class="metrics__cell">
          <text class="metrics__value">{{ stats.leaveCount }}</text>
          <text class="metrics__label">请假</text>
        </view>
      </view>

      <view v-if="distribution" class="section">
        <view class="section__head">
          <text class="section__title">成绩分布</text>
          <text class="section__meta">
            {{ distribution.recordedCount }}/{{ distribution.studentCount }} 已录入
          </text>
        </view>
        <view class="figures">
          <view class="figures__cell">
            <text class="figures__value">{{ fixed(distribution.averageScore, 1) }}</text>
            <text class="figures__label">平均</text>
          </view>
          <view class="figures__cell">
            <text class="figures__value">{{ fixed(distribution.highestScore, 1) }}</text>
            <text class="figures__label">最高</text>
          </view>
          <view class="figures__cell">
            <text class="figures__value">{{ fixed(distribution.lowestScore, 1) }}</text>
            <text class="figures__label">最低</text>
          </view>
        </view>
        <view class="bars">
          <view v-for="band in bands" :key="band.label" class="bars__row">
            <text class="bars__label">{{ band.label }}</text>
            <view class="bars__track">
              <view class="bars__fill" :class="band.tone" :style="{ width: band.width }" />
            </view>
            <text class="bars__count">{{ band.count }}</text>
          </view>
        </view>
        <text class="section__note">
          草稿 {{ distribution.draftCount }} · 已提交 {{ distribution.submittedCount }} · 已发布
          {{ distribution.publishedCount }} · 未录入 {{ distribution.unrecordedCount }}
        </text>
      </view>

      <view class="section">
        <view class="section__head">
          <text class="section__title">考勤趋势</text>
          <text class="section__meta">最近 {{ trend.length }} 次课</text>
        </view>
        <view v-if="trend.length" class="rows">
          <view v-for="item in trend" :key="item.sessionId" class="row hui-row-line">
            <view class="row__main">
              <text class="row__title hui-ellipsis">
                {{ item.sessionDate }} · 第{{ item.startSection }}-{{ item.endSection }}节
              </text>
              <text class="row__sub hui-ellipsis">
                正常 {{ item.normalCount }} · 迟到 {{ item.lateCount }} · 早退 {{ item.earlyCount }} · 缺勤
                {{ item.absentCount }} · 请假 {{ item.leaveCount }}
              </text>
            </view>
            <text class="row__tail" :class="{ 'is-warn': item.unrecordedCount > 0 }">
              {{ item.unrecordedCount > 0 ? `未点 ${item.unrecordedCount}` : '已点全' }}
            </text>
          </view>
        </view>
        <text v-else class="section__empty">暂无已完成的课次</text>
      </view>

      <view class="section">
        <view class="section__head">
          <text class="section__title">学生名单</text>
          <text class="section__meta">{{ students.length }} 人</text>
        </view>
        <view v-if="students.length" class="rows">
          <view
            v-for="item in students"
            :key="item.studentId"
            class="row hui-row-line"
            hover-class="hui-press"
            @tap="openStudent(item)"
          >
            <view class="row__main">
              <text class="row__title hui-ellipsis">{{ item.name }}</text>
              <text class="row__sub hui-ellipsis">{{ item.studentNo }} · {{ item.className }}</text>
            </view>
            <text class="row__tail">{{ item.status }}</text>
          </view>
        </view>
        <text v-else class="section__empty">名册由教务选课生成</text>
      </view>
    </state-block>

    <view v-if="studentLoading || studentDetail" class="sheet">
      <view class="sheet__mask" @tap="closeStudent" />
      <scroll-view class="sheet__panel" scroll-y>
        <view v-if="studentLoading" class="sheet__hint">加载中…</view>
        <template v-else-if="studentDetail">
          <text class="sheet__title">{{ studentDetail.name }} · {{ studentDetail.studentNo }}</text>
          <text class="sheet__hint">
            {{ studentDetail.className }} / {{ studentDetail.majorName }} / {{ studentDetail.gradeName }}
          </text>
          <text class="sheet__hint">{{ studentDetail.studentStatus }} · {{ studentDetail.enrollmentStatus }}</text>

          <view class="metrics metrics--flat">
            <view class="metrics__cell">
              <text class="metrics__value">{{ studentDetail.attendanceCount }}</text>
              <text class="metrics__label">出勤</text>
            </view>
            <view class="metrics__cell">
              <text class="metrics__value is-warn">{{ studentDetail.absenceCount }}</text>
              <text class="metrics__label">缺勤</text>
            </view>
            <view class="metrics__cell">
              <text class="metrics__value">{{ studentDetail.lateCount }}</text>
              <text class="metrics__label">迟到</text>
            </view>
            <view class="metrics__cell">
              <text class="metrics__value">{{ studentDetail.leaveCount }}</text>
              <text class="metrics__label">请假</text>
            </view>
          </view>

          <view class="sheet__block">
            <text class="sheet__block-title">课程成绩</text>
            <text v-if="studentDetail.courseGrade" class="sheet__line">
              平时 {{ fixed(studentDetail.courseGrade.usualScore, 1) }} · 期中
              {{ fixed(studentDetail.courseGrade.midtermScore, 1) }} · 期末
              {{ fixed(studentDetail.courseGrade.finalScore, 1) }} · 总评
              {{ fixed(studentDetail.courseGrade.totalScore, 1) }}
            </text>
            <text v-else class="sheet__line">尚未录入</text>
          </view>

          <view class="sheet__block">
            <text class="sheet__block-title">考试成绩</text>
            <view v-for="exam in studentDetail.exams" :key="exam.examId" class="sheet__row">
              <text class="sheet__row-main hui-ellipsis">{{ exam.examName }}</text>
              <text class="sheet__row-tail">{{ exam.score === null ? '未录' : `${exam.score}/${exam.maxScore}` }}</text>
            </view>
            <text v-if="!studentDetail.exams.length" class="sheet__line">暂无考试</text>
          </view>

          <view class="sheet__block">
            <text class="sheet__block-title">请假记录</text>
            <view v-for="leave in studentDetail.leaves" :key="leave.id" class="sheet__row">
              <text class="sheet__row-main hui-ellipsis">
                {{ leave.startDate }} ~ {{ leave.endDate }} · {{ leave.leaveType }}
              </text>
              <text class="sheet__row-tail">{{ leave.status }}</text>
            </view>
            <text v-if="!studentDetail.leaves.length" class="sheet__line">暂无请假</text>
          </view>

          <view class="sheet__block">
            <text class="sheet__block-title">近期考勤</text>
            <view v-for="record in studentDetail.attendance.slice(0, 5)" :key="record.sessionId" class="sheet__row">
              <text class="sheet__row-main hui-ellipsis">
                {{ record.sessionDate }} · 第{{ record.startSection }}-{{ record.endSection }}节
              </text>
              <text class="sheet__row-tail">{{ record.status }}</text>
            </view>
            <text v-if="!studentDetail.attendance.length" class="sheet__line">暂无考勤</text>
          </view>
        </template>
      </scroll-view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onPullDownRefresh } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import type { ListState } from '@/composables/use-paged-list';
import { toastError } from '@/utils/ui';
import {
  getTeacherClassGradeDistribution,
  getTeacherClassStats,
  getTeacherClassStudentDetail,
  getTeacherTeachingClass,
  listTeacherClassAttendanceTrend,
  listTeacherClassStudents,
  listTeacherTeachingClasses,
  SCHOOL_CLASS_STATUS_TEXT,
  type SchoolTeacherAttendanceTrendItem,
  type SchoolTeacherGradeDistribution,
  type SchoolTeacherStudentDetail,
  type SchoolTeacherTeachingClass,
  type SchoolTeacherTeachingClassDetail,
  type SchoolTeacherTeachingClassStats,
  type SchoolTeacherTeachingClassStudent,
} from '@/api/school';

/** 教学班分析：先取班况与统计，再按需加载分布、考勤趋势与名册，点学生看单人档案。 */

const TREND_TAKE = 20;

const schoolId = ref('');
const explicitId = ref('');
const classes = ref<SchoolTeacherTeachingClass[]>([]);
const classIndex = ref(0);
const state = ref<ListState>('loading');
const errorText = ref('加载失败');
const detail = ref<SchoolTeacherTeachingClassDetail | null>(null);
const stats = ref<SchoolTeacherTeachingClassStats | null>(null);
const distribution = ref<SchoolTeacherGradeDistribution | null>(null);
const trend = ref<SchoolTeacherAttendanceTrendItem[]>([]);
const students = ref<SchoolTeacherTeachingClassStudent[]>([]);
const studentDetail = ref<SchoolTeacherStudentDetail | null>(null);
const studentLoading = ref(false);

const classLabels = computed(() => classes.value.map((item) => `${item.code} ${item.name}`));
const classId = computed(() => classes.value[classIndex.value]?.id ?? '');

const classStatusText = computed(() =>
  detail.value ? SCHOOL_CLASS_STATUS_TEXT[detail.value.status] ?? detail.value.status : ''
);

/** 五档按学生总数取占比，总数为 0 时不画条，避免除零得出 NaN 宽度。 */
const bands = computed(() => {
  const value = distribution.value;
  const total = value?.studentCount ?? 0;
  const rows = [
    { label: '优秀', count: value?.excellentCount ?? 0, tone: 'is-excellent' },
    { label: '良好', count: value?.goodCount ?? 0, tone: 'is-good' },
    { label: '中等', count: value?.mediumCount ?? 0, tone: 'is-medium' },
    { label: '及格', count: value?.passCount ?? 0, tone: 'is-pass' },
    { label: '不及格', count: value?.failCount ?? 0, tone: 'is-fail' },
  ];
  return rows.map((row) => ({ ...row, width: total > 0 ? `${Math.round((row.count / total) * 100)}%` : '0%' }));
});

function fixed(value: number | null | undefined, digits: number): string {
  return value === null || value === undefined ? '—' : Number(value).toFixed(digits);
}

/** 磁贴进入没有 id，先取任教教学班；带 id 进入则定位到对应班。 */
async function loadClasses(): Promise<void> {
  state.value = 'loading';
  try {
    const page = await listTeacherTeachingClasses({
      schoolId: schoolId.value || undefined,
      pageIndex: 1,
      pageSize: 100,
    });
    classes.value = page.items;
    if (!classes.value.length) {
      state.value = 'empty';
      return;
    }
    const matched = explicitId.value ? classes.value.findIndex((item) => item.id === explicitId.value) : -1;
    classIndex.value = matched >= 0 ? matched : 0;
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '教学班加载失败';
    state.value = 'error';
    return;
  }
  await load();
}

function reload(): Promise<void> {
  return classes.value.length ? load() : loadClasses();
}

function onClassChange(event: { detail: { value: number | string } }): void {
  classIndex.value = Number(event.detail.value);
  void load();
}

async function load(): Promise<void> {
  if (!classId.value) {
    state.value = 'empty';
    return;
  }
  state.value = 'loading';
  try {
    const scope = schoolId.value || undefined;
    const head = await getTeacherTeachingClass(classId.value, scope);
    detail.value = head;
    const [statResult, bandResult, trendResult, roster] = await Promise.all([
      getTeacherClassStats(classId.value, scope).catch(() => null),
      getTeacherClassGradeDistribution(classId.value, scope).catch(() => null),
      listTeacherClassAttendanceTrend(classId.value, TREND_TAKE, scope).catch(() => [] as SchoolTeacherAttendanceTrendItem[]),
      listTeacherClassStudents(classId.value, scope).catch(() => [] as SchoolTeacherTeachingClassStudent[]),
    ]);
    stats.value = statResult;
    distribution.value = bandResult;
    trend.value = trendResult;
    students.value = roster;
    state.value = 'ready';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

async function openStudent(item: SchoolTeacherTeachingClassStudent): Promise<void> {
  studentLoading.value = true;
  studentDetail.value = null;
  try {
    studentDetail.value = await getTeacherClassStudentDetail(
      classId.value,
      item.studentId,
      schoolId.value || undefined
    );
  } catch (error) {
    studentLoading.value = false;
    toastError(error, '学生档案加载失败');
    return;
  }
  studentLoading.value = false;
}

function closeStudent(): void {
  studentDetail.value = null;
  studentLoading.value = false;
}

onLoad((options) => {
  explicitId.value = String(options?.id ?? '');
  schoolId.value = String(options?.schoolId ?? '');
  void loadClasses();
});

onPullDownRefresh(async () => {
  try {
    await reload();
  } finally {
    uni.stopPullDownRefresh();
  }
});
</script>

<style lang="scss" scoped>
.klass {
  min-height: 100vh;
  padding: $hui-spacing-sm 0 calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.bar {
  position: sticky;
  top: 0;
  z-index: 2;
  padding: $hui-spacing-sm $hui-gap-page-x;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;

  &__picker {
    display: flex;
    align-items: center;
    gap: $hui-spacing-xs;
  }

  &__text {
    max-width: 460rpx;
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }
}

.head {
  margin: 0 $hui-gap-page-x;
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $hui-spacing-sm;
  }

  &__name {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__line {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }
}

.metrics {
  display: flex;
  margin: $hui-spacing-sm $hui-gap-page-x 0;
  padding: $hui-spacing-base 0;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &--flat {
    margin: $hui-spacing-base 0 0;
    padding: $hui-spacing-sm 0;
    background: $hui-fill;
  }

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

    &.is-warn {
      color: $hui-color-warning;
    }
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
    gap: $hui-spacing-sm;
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

  &__note {
    display: block;
    margin-top: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__empty {
    display: block;
    padding: $hui-spacing-sm 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-placeholder;
  }
}

.figures {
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
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__label {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.bars {
  margin-top: $hui-spacing-sm;

  &__row {
    display: flex;
    align-items: center;
    gap: $hui-spacing-sm;
    padding: 6rpx 0;
  }

  &__label {
    width: 96rpx;
    flex-shrink: 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__track {
    flex: 1;
    height: 16rpx;
    overflow: hidden;
    background: $hui-fill;
    border-radius: $hui-radius-pill;
  }

  &__fill {
    height: 100%;
    border-radius: $hui-radius-pill;

    &.is-excellent {
      background: $hui-color-success;
    }

    &.is-good {
      background: $hui-color-primary;
    }

    &.is-medium {
      background: $hui-text-color-secondary;
    }

    &.is-pass {
      background: $hui-color-warning;
    }

    &.is-fail {
      background: $hui-color-danger;
    }
  }

  &__count {
    width: 56rpx;
    flex-shrink: 0;
    text-align: right;
    font-size: $hui-font-size-xs;
    color: $hui-text-color;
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

    &.is-warn {
      color: $hui-color-warning;
    }
  }
}

.sheet {
  position: fixed;
  inset: 0;
  z-index: 20;

  &__mask {
    position: absolute;
    inset: 0;
    background: rgba(0, 0, 0, 0.45);
  }

  &__panel {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    max-height: 82vh;
    padding: $hui-spacing-base $hui-gap-page-x calc($hui-spacing-base + env(safe-area-inset-bottom));
    background: $hui-bg-color;
    border-radius: $hui-radius-lg $hui-radius-lg 0 0;
  }

  &__title {
    display: block;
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

  &__block {
    margin-top: $hui-spacing-base;
  }

  &__block-title {
    display: block;
    margin-bottom: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__line {
    display: block;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $hui-spacing-sm;
    padding: 6rpx 0;
  }

  &__row-main {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }

  &__row-tail {
    flex-shrink: 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}
</style>
