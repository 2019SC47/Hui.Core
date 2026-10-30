<template>
  <view class="today">
    <state-block
      :state="state"
      empty-text="今天没有排课"
      empty-hint="待办事项会随教学任务生成"
      :error-text="errorText"
      @retry="load"
    >
      <view class="list">
        <view v-for="item in data?.courses ?? []" :key="item.sessionId" class="card">
          <view class="card__head">
            <text class="card__course hui-ellipsis">{{ item.courseName }}</text>
            <text class="hui-chip is-accent">第{{ item.startSection }}-{{ item.endSection }}节</text>
          </view>
          <text class="card__class hui-ellipsis">{{ item.teachingClassName }}</text>
          <view class="card__meta">
            <text class="card__meta-item">{{ item.classroomName || '未排教室' }}</text>
            <text class="card__meta-item">{{ item.studentCount }} 名学生</text>
          </view>
          <view class="card__foot">
            <text class="card__progress" :class="{ 'is-done': item.attendanceComplete }">
              {{ item.status === 'CANCELLED' ? '已停课' : `已点 ${item.attendanceRecordedCount}/${item.studentCount}` }}
            </text>
            <text
              v-if="item.status !== 'CANCELLED'"
              class="card__action"
              hover-class="hui-press"
              @tap="goMark(item)"
            >
              {{ item.attendanceComplete ? '查看点名' : '去点名' }}
            </text>
          </view>
        </view>

        <view v-if="(data?.todos ?? []).length" class="todos">
          <text class="todos__title">待办</text>
          <view v-for="(todo, index) in data?.todos ?? []" :key="index" class="todo hui-row-line">
            <text class="todo__title hui-ellipsis">{{ todo.title }}</text>
            <text v-if="todo.description" class="todo__desc hui-ellipsis">{{ todo.description }}</text>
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
import { getTeacherToday, type SchoolTeacherToday, type SchoolTeacherTodaySession } from '@/api/school';
import { navigateTo } from '@/utils/navigate';

/** 教师今日课表：每节课直达点名录入，停课节不可点名。 */

const schoolId = ref('');
const state = ref<ListState>('loading');
const errorText = ref('加载失败');
const data = ref<SchoolTeacherToday | null>(null);
let firstShow = true;

async function load(): Promise<void> {
  state.value = 'loading';
  try {
    data.value = await getTeacherToday(schoolId.value || undefined);
    state.value = (data.value.courses ?? []).length || (data.value.todos ?? []).length ? 'ready' : 'empty';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

function goMark(item: SchoolTeacherTodaySession): void {
  navigateTo(
    `/pages/school/attendance-mark?sessionId=${item.sessionId}&schoolId=${schoolId.value}` +
      `&course=${encodeURIComponent(item.courseName)}&class=${encodeURIComponent(item.teachingClassName)}`
  );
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
.today {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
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

  &__course {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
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

  &__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: $hui-spacing-sm;
    padding-top: $hui-spacing-sm;
    border-top: $hui-hairline;
  }

  &__progress {
    font-size: $hui-font-size-sm;
    color: $hui-color-warning;

    &.is-done {
      color: $hui-color-success;
    }
  }

  &__action {
    padding: 0 $hui-spacing-base;
    height: 56rpx;
    line-height: 56rpx;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;
  }
}

.todos {
  padding-top: $hui-spacing-sm;

  &__title {
    display: block;
    margin-bottom: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }
}

.todo {
  padding: $hui-spacing-sm 0;

  &__title {
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }

  &__desc {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}
</style>
