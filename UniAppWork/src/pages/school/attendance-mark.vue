<template>
  <view class="mark">
    <view class="head">
      <text class="head__course">{{ course || '课堂点名' }}</text>
      <text class="head__class">{{ className }}</text>
    </view>

    <state-block
      :state="state"
      empty-text="该课堂暂无在读学生"
      empty-hint="教学班学生名单由教务维护"
      :error-text="errorText"
      @retry="load"
    >
      <view class="tools">
        <text class="tools__all" hover-class="hui-press" @tap="markAllNormal">全部正常</text>
        <text class="tools__count">已点 {{ recordedCount }}/{{ rows.length }}</text>
      </view>

      <view class="list">
        <view v-for="row in rows" :key="row.studentId" class="student hui-row-line">
          <view class="student__info">
            <text class="student__no">{{ row.studentNo }}</text>
            <text class="student__name hui-ellipsis">{{ row.studentName }}</text>
          </view>
          <view class="student__right" hover-class="hui-press" @tap="pickStatus(row)">
            <text class="hui-chip" :class="schoolAttendanceChip(row.status)">
              {{ SCHOOL_ATTENDANCE_STATUS_TEXT[row.status] || row.status }}
            </text>
          </view>
        </view>
      </view>
    </state-block>

    <view v-if="state === 'ready'" class="bar">
      <button class="save" hover-class="hui-press-dark" :disabled="saving" @tap="save">
        {{ saving ? '提交中' : '提交点名' }}
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import type { ListState } from '@/composables/use-paged-list';
import {
  getSessionAttendance,
  saveTeacherAttendance,
  schoolAttendanceChip,
  SCHOOL_ATTENDANCE_MARK_OPTIONS,
  SCHOOL_ATTENDANCE_STATUS,
  SCHOOL_ATTENDANCE_STATUS_TEXT,
  type SchoolSessionStudentAttendance,
} from '@/api/school';
import { navigateBack } from '@/utils/navigate';
import { showToast, toastError } from '@/utils/ui';

/** 课堂点名：默认全员正常，逐人可改；点名在服务端按堂次幂等覆盖。 */

const sessionId = ref('');
const schoolId = ref('');
const course = ref('');
const className = ref('');

const state = ref<ListState>('loading');
const errorText = ref('加载失败');
const saving = ref(false);
const rows = ref<SchoolSessionStudentAttendance[]>([]);

const recordedCount = computed(() => rows.value.filter((row) => row.status && row.status !== '').length);

async function load(): Promise<void> {
  state.value = 'loading';
  try {
    const list = await getSessionAttendance(sessionId.value, schoolId.value || undefined);
    rows.value = list ?? [];
    state.value = rows.value.length ? 'ready' : 'empty';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

function pickStatus(row: SchoolSessionStudentAttendance): void {
  const items = SCHOOL_ATTENDANCE_MARK_OPTIONS.map((status) => SCHOOL_ATTENDANCE_STATUS_TEXT[status] ?? status);
  uni.showActionSheet({
    itemList: items,
    success: (result) => {
      const status = SCHOOL_ATTENDANCE_MARK_OPTIONS[result.tapIndex];
      if (status) {
        row.status = status;
      }
    },
  });
}

function markAllNormal(): void {
  rows.value = rows.value.map((row) => ({ ...row, status: SCHOOL_ATTENDANCE_STATUS.normal }));
}

async function save(): Promise<void> {
  if (saving.value || !rows.value.length) {
    return;
  }
  saving.value = true;
  try {
    await saveTeacherAttendance({
      schoolId: schoolId.value || undefined,
      sessionId: sessionId.value,
      items: rows.value.map((row) => ({ studentId: row.studentId, status: row.status || SCHOOL_ATTENDANCE_STATUS.normal })),
    });
    showToast('点名已提交', 'success');
    navigateBack();
  } catch (error) {
    toastError(error, '提交失败');
  } finally {
    saving.value = false;
  }
}

onLoad((options) => {
  sessionId.value = String(options?.sessionId ?? '');
  schoolId.value = String(options?.schoolId ?? '');
  course.value = options?.course ? decodeURIComponent(String(options.course)) : '';
  className.value = options?.class ? decodeURIComponent(String(options.class)) : '';
  if (!sessionId.value) {
    showToast('缺少课堂信息');
    navigateBack();
    return;
  }
  void load();
});
</script>

<style lang="scss" scoped>
.mark {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + 120rpx + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.head {
  padding: $hui-spacing-base $hui-gap-page-x;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;

  &__course {
    display: block;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__class {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: $hui-spacing-sm $hui-gap-page-x;

  &__all {
    padding: 0 $hui-spacing-base;
    height: 56rpx;
    line-height: 56rpx;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary-text;
    background: $hui-color-primary-light;
    border-radius: $hui-radius-pill;
  }

  &__count {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.list {
  margin: 0 $hui-gap-page-x;
  padding: 0 $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;
}

.student {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $hui-spacing-sm;
  padding: $hui-spacing-sm 0;

  &__info {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }

  &__no {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__name {
    font-size: $hui-font-size-md;
    color: $hui-text-color;
  }

  &__right {
    flex-shrink: 0;
  }
}

.bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: $hui-spacing-sm $hui-gap-page-x calc($hui-spacing-sm + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  border-top: $hui-hairline;
}

.save {
  height: 96rpx;
  line-height: 96rpx;
  font-size: $hui-font-size-md;
  font-weight: $hui-font-weight-semibold;
  color: $hui-text-color-inverse;
  background-color: $hui-color-primary;
  border-radius: $hui-radius-btn;

  &::after {
    border: none;
  }

  &[disabled] {
    opacity: 0.7;
  }
}
</style>
