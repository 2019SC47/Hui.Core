<template>
  <view class="course">
    <state-block
      :state="state"
      empty-text="课程不存在"
      empty-hint="仅本人已选课程可查看"
      :error-text="errorText"
      @retry="load"
    >
      <view v-if="detail" class="head">
        <text class="head__name">{{ detail.courseName }}</text>
        <text class="head__line">{{ detail.courseCode }} · {{ detail.teachingClassCode }}</text>
        <text class="head__line">{{ detail.termName }} · {{ fixed(detail.credits, 1) }} 学分</text>
        <text class="head__line">
          {{ detail.courseType }} · {{ detail.assessmentMethod }}
        </text>
        <text class="head__line">
          {{ detail.teacherName }}<template v-if="detail.teacherTitle">（{{ detail.teacherTitle }}）</template>
        </text>
      </view>

      <view v-if="detail" class="metrics">
        <view class="metrics__cell">
          <text class="metrics__value">{{ detail.completedSessionCount }}/{{ detail.sessionCount }}</text>
          <text class="metrics__label">已上课次</text>
        </view>
        <view class="metrics__cell">
          <text class="metrics__value">{{ detail.attendanceCount }}</text>
          <text class="metrics__label">出勤</text>
        </view>
        <view class="metrics__cell">
          <text class="metrics__value is-warn">{{ detail.absenceCount }}</text>
          <text class="metrics__label">缺勤</text>
        </view>
        <view class="metrics__cell">
          <text class="metrics__value">{{ detail.leaveCount }}</text>
          <text class="metrics__label">请假</text>
        </view>
      </view>

      <view v-if="detail" class="section">
        <text class="section__title">课程成绩</text>
        <view v-if="detail.publishedGrade" class="figures">
          <view class="figures__cell">
            <text class="figures__value">{{ fixed(detail.publishedGrade.usualScore, 1) }}</text>
            <text class="figures__label">平时</text>
          </view>
          <view class="figures__cell">
            <text class="figures__value">{{ fixed(detail.publishedGrade.midtermScore, 1) }}</text>
            <text class="figures__label">期中</text>
          </view>
          <view class="figures__cell">
            <text class="figures__value">{{ fixed(detail.publishedGrade.finalScore, 1) }}</text>
            <text class="figures__label">期末</text>
          </view>
          <view class="figures__cell">
            <text class="figures__value is-accent">{{ fixed(detail.publishedGrade.totalScore, 1) }}</text>
            <text class="figures__label">总评</text>
          </view>
          <view class="figures__cell">
            <text class="figures__value">{{ fixed(detail.publishedGrade.gradePoint, 2) }}</text>
            <text class="figures__label">绩点</text>
          </view>
        </view>
        <text v-else class="section__empty">成绩尚未发布</text>
      </view>

      <view v-if="detail" class="section">
        <view class="section__head">
          <text class="section__title">考试</text>
          <text class="section__meta">{{ detail.exams.length }} 场</text>
        </view>
        <view v-if="detail.exams.length" class="rows">
          <view v-for="exam in detail.exams" :key="exam.id" class="row hui-row-line">
            <view class="row__main">
              <text class="row__title hui-ellipsis">{{ exam.name }}</text>
              <text class="row__sub hui-ellipsis">{{ exam.examType }} · 满分 {{ exam.maxScore }}</text>
            </view>
            <text class="row__tail">{{ exam.score === null || exam.score === undefined ? '未公布' : exam.score }}</text>
          </view>
        </view>
        <text v-else class="section__empty">暂无考试安排</text>
      </view>

      <view v-if="detail" class="section">
        <view class="section__head">
          <text class="section__title">课次</text>
          <text class="section__meta">{{ detail.sessions.length }} 节</text>
        </view>
        <view v-if="detail.sessions.length" class="rows">
          <view v-for="session in detail.sessions" :key="session.sessionId" class="row hui-row-line">
            <view class="row__main">
              <text class="row__title hui-ellipsis">{{ session.sessionDate }}</text>
              <text class="row__sub hui-ellipsis">
                第{{ session.startSection }}-{{ session.endSection }}节 · {{ session.classroomName || '未排教室' }}
              </text>
            </view>
            <text class="row__tail">{{ session.status }}</text>
          </view>
        </view>
        <text v-else class="section__empty">暂无排课</text>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad, onPullDownRefresh } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import type { ListState } from '@/composables/use-paged-list';
import { getStudentCourseDetail, type SchoolStudentCourseDetail } from '@/api/school';

/** 课程详情：从成绩单进入，展示课程属性、本人成绩、考试与课次。 */

const schoolId = ref('');
const teachingClassId = ref('');
const state = ref<ListState>('loading');
const errorText = ref('加载失败');
const detail = ref<SchoolStudentCourseDetail | null>(null);

function fixed(value: number | null | undefined, digits: number): string {
  return value === null || value === undefined ? '—' : Number(value).toFixed(digits);
}

async function load(): Promise<void> {
  if (!teachingClassId.value) {
    state.value = 'empty';
    return;
  }
  state.value = 'loading';
  try {
    detail.value = await getStudentCourseDetail(teachingClassId.value, schoolId.value || undefined);
    state.value = 'ready';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

onLoad((options) => {
  teachingClassId.value = String(options?.teachingClassId ?? '');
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
.course {
  min-height: 100vh;
  padding: $hui-spacing-sm 0 calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.head {
  margin: 0 $hui-gap-page-x;
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__name {
    display: block;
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

    &.is-accent {
      color: $hui-color-primary-text;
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
</style>
