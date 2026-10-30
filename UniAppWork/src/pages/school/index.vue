<template>
  <view class="school">
    <view class="hui-cover school__cover">
      <view class="hui-cover__row">
        <text class="hui-cover__title">校园服务</text>
        <text class="hui-cover__sub">{{ identity ? identity.schoolName : 'Hui School' }}</text>
      </view>
      <text class="hui-cover__sub">{{ identity ? `${identity.name} · ${subjectText}` : '师生移动办理' }}</text>
    </view>

    <view class="hui-sheet school__sheet">
      <state-block
        :state="state"
        empty-text="当前账号未绑定学校身份"
        empty-hint="请联系教务在教务后台绑定学生或教师身份后再使用"
        :error-text="errorText"
        @retry="load"
      >
        <view v-if="identities.length > 1" class="pick hui-row-line">
          <text class="pick__label">当前身份</text>
          <picker mode="selector" :range="identityLabels" :value="activeIndex" @change="onIdentityChange">
            <view class="pick__value" hover-class="hui-press">
              <text class="pick__text">{{ identityLabels[activeIndex] }}</text>
              <view class="hui-icon is-xs hui-icon--chevron-down" />
            </view>
          </picker>
        </view>

        <view v-if="studentDash" class="dash">
          <view class="dash__head">
            <text class="dash__title">我的学业</text>
            <text class="hui-chip is-outline">{{ subjectText }}</text>
          </view>
          <view class="dash__stats">
            <view class="dash__stat">
              <text class="dash__num">{{ studentDash.todayClassCount }}</text>
              <text class="dash__label">今日课程</text>
            </view>
            <view class="dash__stat">
              <text class="dash__num">{{ studentDash.pendingLeaveCount }}</text>
              <text class="dash__label">待审批请假</text>
            </view>
            <view class="dash__stat">
              <text class="dash__num">{{ studentDash.absenceCount }}</text>
              <text class="dash__label">缺勤次数</text>
            </view>
          </view>
          <text class="dash__meta">
            {{ studentDash.currentTermName || '未设当前学期' }}{{ studentDash.dormitory ? ` · 宿舍 ${studentDash.dormitory}` : '' }}
          </text>
        </view>

        <view v-if="teacherDash" class="dash">
          <view class="dash__head">
            <text class="dash__title">我的教学</text>
            <text class="hui-chip is-outline">{{ subjectText }}</text>
          </view>
          <view class="dash__stats">
            <view class="dash__stat">
              <text class="dash__num">{{ teacherDash.todayClassCount }}</text>
              <text class="dash__label">今日课程</text>
            </view>
            <view class="dash__stat">
              <text class="dash__num">{{ teacherDash.pendingLeaveCount }}</text>
              <text class="dash__label">待审请假</text>
            </view>
            <view class="dash__stat">
              <text class="dash__num">{{ teacherDash.activeTeachingClassCount }}</text>
              <text class="dash__label">在授教学班</text>
            </view>
          </view>
          <text class="dash__meta">{{ teacherDash.currentTermName || '未设当前学期' }}</text>
        </view>

        <view v-if="entries.length" class="tiles hui-tile-grid">
          <view
            v-for="entry in entries"
            :key="entry.label"
            class="hui-tile"
            hover-class="hui-press"
            @tap="openEntry(entry)"
          >
            <view class="hui-magnet">
              <view class="hui-icon" :class="`hui-icon--primary-${entry.icon}`" />
            </view>
            <text class="hui-tile__label">{{ entry.label }}</text>
          </view>
        </view>
      </state-block>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import type { ListState } from '@/composables/use-paged-list';
import {
  getStudentDashboard,
  getTeacherDashboard,
  getSchoolMe,
  SCHOOL_SUBJECT_TYPE_TEXT,
  SCHOOL_SUBJECT_TYPES,
  type SchoolIdentity,
  type SchoolStudentDashboard,
  type SchoolTeacherDashboard,
} from '@/api/school';
import { navigateTo } from '@/utils/navigate';
import { requireLogin } from '@/utils/auth-guard';

/** School 聚合入口：按绑定身份分发学生 / 教师两侧的轻量移动办理入口。 */

interface SchoolEntry {
  label: string;
  icon: string;
  url: string;
}

const state = ref<ListState>('loading');
const errorText = ref('加载失败');
const identities = ref<SchoolIdentity[]>([]);
const activeIndex = ref(0);
const studentDash = ref<SchoolStudentDashboard | null>(null);
const teacherDash = ref<SchoolTeacherDashboard | null>(null);

const identity = computed(() => identities.value[activeIndex.value] ?? null);
const subjectText = computed(() => (identity.value ? SCHOOL_SUBJECT_TYPE_TEXT[identity.value.subjectType] ?? '' : ''));
const identityLabels = computed(() =>
  identities.value.map((item) => `${item.name} · ${SCHOOL_SUBJECT_TYPE_TEXT[item.subjectType] ?? ''}`)
);

const isStudent = computed(() => identity.value?.subjectType === SCHOOL_SUBJECT_TYPES.student);
const isTeacher = computed(() => identity.value?.subjectType === SCHOOL_SUBJECT_TYPES.teacher);

const entries = computed<SchoolEntry[]>(() => {
  const schoolId = identity.value?.schoolId ?? '';
  if (isStudent.value) {
    return [
      { label: '学业档案', icon: 'view', url: `/pages/school/academic?schoolId=${schoolId}` },
      { label: '课表', icon: 'clock', url: `/pages/school/schedule?role=student&schoolId=${schoolId}` },
      { label: '成绩', icon: 'doc', url: `/pages/school/grades?schoolId=${schoolId}` },
      { label: '考勤', icon: 'user', url: `/pages/school/attendance?schoolId=${schoolId}` },
      { label: '考试', icon: 'edit', url: `/pages/school/exams?schoolId=${schoolId}` },
      { label: '请假', icon: 'send', url: `/pages/school/leaves?schoolId=${schoolId}` },
      { label: '资助申请', icon: 'collect', url: `/pages/school/aid?schoolId=${schoolId}` },
      { label: '奖惩异动', icon: 'doc', url: `/pages/school/student-affairs?schoolId=${schoolId}` },
    ];
  }
  if (isTeacher.value) {
    return [
      { label: '今日课', icon: 'clock', url: `/pages/school/teacher-today?schoolId=${schoolId}` },
      { label: '课表', icon: 'doc', url: `/pages/school/schedule?role=teacher&schoolId=${schoolId}` },
      { label: '教学班', icon: 'users', url: `/pages/school/teaching-class?schoolId=${schoolId}` },
      { label: '班主任', icon: 'user', url: `/pages/school/advisor?schoolId=${schoolId}` },
      { label: '成绩录入', icon: 'edit', url: `/pages/school/grade-entry?schoolId=${schoolId}` },
      { label: '考试评分', icon: 'doc', url: `/pages/school/exam-scores?schoolId=${schoolId}` },
      { label: '请假审核', icon: 'filter', url: `/pages/school/leave-review?schoolId=${schoolId}` },
    ];
  }
  return [];
});

function onIdentityChange(event: { detail: { value: number | string } }): void {
  activeIndex.value = Number(event.detail.value);
  void loadDashboards();
}

async function loadDashboards(): Promise<void> {
  const current = identity.value;
  if (!current) {
    studentDash.value = null;
    teacherDash.value = null;
    return;
  }
  if (current.subjectType === SCHOOL_SUBJECT_TYPES.student) {
    teacherDash.value = null;
    studentDash.value = await getStudentDashboard(current.schoolId).catch(() => null);
  } else {
    studentDash.value = null;
    teacherDash.value = await getTeacherDashboard(current.schoolId).catch(() => null);
  }
}

async function load(): Promise<void> {
  state.value = 'loading';
  try {
    const me = await getSchoolMe();
    identities.value = me.identities ?? [];
    if (activeIndex.value >= identities.value.length) {
      activeIndex.value = 0;
    }
    state.value = identities.value.length ? 'ready' : 'empty';
    await loadDashboards();
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

function openEntry(entry: SchoolEntry): void {
  if (requireLogin()) {
    navigateTo(entry.url);
  }
}

onShow(() => {
  if (requireLogin()) {
    void load();
  }
});
</script>

<style lang="scss" scoped>
.school {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;

  &__sheet {
    padding: $hui-spacing-base;
  }
}

.pick {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $hui-spacing-sm;
  padding-bottom: $hui-spacing-sm;

  &__label {
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__value {
    display: flex;
    align-items: center;
    gap: $hui-spacing-xs;
  }

  &__text {
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }
}

.dash {
  padding: $hui-spacing-sm 0;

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

  &__stats {
    display: flex;
    justify-content: space-between;
    margin-top: $hui-spacing-sm;
  }

  &__stat {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    gap: 4rpx;
  }

  &__num {
    font-size: $hui-font-size-xl;
    font-weight: $hui-font-weight-semibold;
    line-height: 56rpx;
    color: $hui-text-color;
  }

  &__label {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__meta {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.tiles {
  margin-top: $hui-spacing-base;
}
</style>
