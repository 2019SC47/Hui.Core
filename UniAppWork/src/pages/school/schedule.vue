<template>
  <view class="sch">
    <view class="bar">
      <view class="bar__nav" hover-class="hui-press" @tap="shiftWeek(-1)">
        <view class="hui-icon is-xs hui-icon--back" />
      </view>
      <text class="bar__range">{{ rangeLabel }}</text>
      <view class="bar__nav" hover-class="hui-press" @tap="shiftWeek(1)">
        <view class="hui-icon is-xs hui-icon--chevron-right" />
      </view>
    </view>

    <state-block
      :state="state"
      empty-text="该时段没有排课"
      empty-hint="换个周次看看"
      :error-text="errorText"
      @retry="load"
    >
      <view class="list">
        <view v-for="day in days" :key="day.date" class="day">
          <view class="day__head">
            <text class="day__date">{{ day.date }}</text>
            <text class="day__week">{{ day.week }}</text>
          </view>
          <view v-for="item in day.items" :key="item.sessionId" class="card">
            <view class="card__head">
              <text class="card__course hui-ellipsis">{{ item.courseName }}</text>
              <text class="hui-chip is-accent">第{{ item.startSection }}-{{ item.endSection }}节</text>
            </view>
            <text class="card__class hui-ellipsis">{{ item.teachingClassName }}</text>
            <view class="card__meta">
              <text class="card__meta-item">{{ item.classroomName || '未排教室' }}</text>
              <text class="card__meta-item">{{ isTeacher ? `学生班课` : item.teacherName }}</text>
            </view>
            <text v-if="item.status === 'CANCELLED'" class="card__flag">已停课</text>
          </view>
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onPullDownRefresh } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import type { ListState } from '@/composables/use-paged-list';
import {
  listStudentSchedule,
  listTeacherSchedule,
  SCHOOL_SUBJECT_TYPES,
  type SchoolScheduleItem,
} from '@/api/school';

/** 课表：学生与教师共用同一 DTO，按 ?role= 选择端点。默认展示今天起一周，可前后翻周。 */

const WEEK_TEXT = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

const role = ref<string>(SCHOOL_SUBJECT_TYPES.student);
const schoolId = ref('');
const weekOffset = ref(0);
const state = ref<ListState>('loading');
const errorText = ref('加载失败');
const items = ref<SchoolScheduleItem[]>([]);

const isTeacher = computed(() => role.value === SCHOOL_SUBJECT_TYPES.teacher);

function pad(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

function toDateText(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const range = computed(() => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() + weekOffset.value * 7);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  return { start: toDateText(start), end: toDateText(end) };
});

const rangeLabel = computed(() => `${range.value.start} ~ ${range.value.end}`);

const days = computed(() =>
  Array.from({ length: 7 }, (_, index) => {
    const date = new Date(`${range.value.start}T00:00:00`);
    date.setDate(date.getDate() + index);
    const text = toDateText(date);
    return {
      date: text,
      week: WEEK_TEXT[date.getDay()],
      items: items.value.filter((item) => item.sessionDate === text),
    };
  }).filter((day) => day.items.length)
);

async function load(): Promise<void> {
  state.value = 'loading';
  try {
    const query = { schoolId: schoolId.value || undefined, startDate: range.value.start, endDate: range.value.end };
    items.value = isTeacher.value ? await listTeacherSchedule(query) : await listStudentSchedule(query);
    state.value = items.value.length ? 'ready' : 'empty';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

function shiftWeek(delta: number): void {
  weekOffset.value += delta;
  void load();
}

onLoad((options) => {
  role.value = String(options?.role ?? SCHOOL_SUBJECT_TYPES.student);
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
.sch {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.bar {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: $hui-spacing-sm $hui-gap-page-x;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;

  &__nav {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 64rpx;
    height: 64rpx;
  }

  &__range {
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }
}

.list {
  padding: $hui-spacing-sm $hui-gap-page-x 0;
}

.day {
  &__head {
    display: flex;
    align-items: baseline;
    gap: $hui-spacing-xs;
    padding: $hui-spacing-sm 0;
  }

  &__date {
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__week {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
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

  &__course {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-md;
    color: $hui-text-color;
  }

  &__class {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__meta {
    display: flex;
    gap: $hui-spacing-base;
    margin-top: $hui-spacing-xs;
  }

  &__meta-item {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__flag {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-color-danger;
  }
}
</style>
