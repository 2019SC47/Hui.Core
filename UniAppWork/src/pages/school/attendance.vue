<template>
  <view class="att">
    <scroll-view class="filters" scroll-x>
      <view
        v-for="option in FILTERS"
        :key="option.value"
        class="chip"
        :class="{ 'is-active': status === option.value }"
        hover-class="hui-press"
        @tap="onFilter(option.value)"
      >
        {{ option.label }}
      </view>
    </scroll-view>

    <state-block
      :state="list.state.value"
      empty-text="暂无考勤记录"
      empty-hint="考勤由任课教师点名生成"
      :error-text="list.errorText.value"
      @retry="reload"
    >
      <view class="list">
        <view v-for="row in list.items.value" :key="row.id" class="card">
          <view class="card__head">
            <text class="card__course hui-ellipsis">{{ row.courseName }}</text>
            <text class="hui-chip" :class="schoolAttendanceChip(row.status)">
              {{ SCHOOL_ATTENDANCE_STATUS_TEXT[row.status] || row.status }}
            </text>
          </view>
          <text class="card__date">上课日期 {{ row.sessionDate }}</text>
          <text v-if="row.remark" class="card__remark hui-ellipsis">备注：{{ row.remark }}</text>
        </view>

        <view v-if="list.loadingMore.value" class="list__more">加载中…</view>
        <view v-else-if="list.finished.value && list.items.value.length" class="list__more">
          共 {{ list.totalCount.value }} 条
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import { usePagedList } from '@/composables/use-paged-list';
import {
  listStudentAttendance,
  schoolAttendanceChip,
  SCHOOL_ATTENDANCE_STATUS,
  SCHOOL_ATTENDANCE_STATUS_TEXT,
} from '@/api/school';

/** 我的考勤：按状态筛选出勤记录，服务端 status 为空时不筛选。 */

const FILTERS = [
  { label: '全部', value: '' },
  { label: SCHOOL_ATTENDANCE_STATUS_TEXT[SCHOOL_ATTENDANCE_STATUS.normal], value: SCHOOL_ATTENDANCE_STATUS.normal },
  { label: SCHOOL_ATTENDANCE_STATUS_TEXT[SCHOOL_ATTENDANCE_STATUS.late], value: SCHOOL_ATTENDANCE_STATUS.late },
  { label: SCHOOL_ATTENDANCE_STATUS_TEXT[SCHOOL_ATTENDANCE_STATUS.early], value: SCHOOL_ATTENDANCE_STATUS.early },
  { label: SCHOOL_ATTENDANCE_STATUS_TEXT[SCHOOL_ATTENDANCE_STATUS.absent], value: SCHOOL_ATTENDANCE_STATUS.absent },
  { label: SCHOOL_ATTENDANCE_STATUS_TEXT[SCHOOL_ATTENDANCE_STATUS.leave], value: SCHOOL_ATTENDANCE_STATUS.leave },
];

const schoolId = ref('');
const status = ref('');

const list = usePagedList((pageIndex, pageSize) =>
  listStudentAttendance({ schoolId: schoolId.value || undefined, status: status.value || undefined, pageIndex, pageSize })
);

function reload(): Promise<void> {
  return list.loadQuiet(true);
}

function onFilter(value: string): void {
  if (value === status.value) {
    return;
  }
  status.value = value;
  void reload();
}

onLoad((options) => {
  schoolId.value = String(options?.schoolId ?? '');
  void reload();
});

onPullDownRefresh(async () => {
  try {
    await reload();
  } finally {
    uni.stopPullDownRefresh();
  }
});

onReachBottom(() => {
  void list.loadMore();
});
</script>

<style lang="scss" scoped>
.att {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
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

  &__course {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-md;
    color: $hui-text-color;
  }

  &__date {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__remark {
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
</style>
