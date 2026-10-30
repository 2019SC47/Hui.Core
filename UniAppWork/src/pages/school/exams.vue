<template>
  <view class="exams">
    <state-block
      :state="list.state.value"
      empty-text="暂无考试安排"
      empty-hint="排考后会在课程下展示"
      :error-text="list.errorText.value"
      @retry="reload"
    >
      <view class="list">
        <view v-for="row in list.items.value" :key="row.id" class="card">
          <view class="card__head">
            <text class="card__name hui-ellipsis">{{ row.name }}</text>
            <text class="hui-chip is-accent">{{ row.examType }}</text>
          </view>
          <text class="card__course hui-ellipsis">{{ row.courseName }}</text>
          <view class="card__meta">
            <text class="card__meta-item">{{ formatTime(row.startTime) }}</text>
            <text class="card__meta-item">{{ row.classroomName || '未排考场' }}</text>
          </view>
          <view class="card__score">
            <text class="card__score-value">{{ row.score ?? '未录入' }}</text>
            <text class="card__score-label">满分 {{ row.maxScore }}</text>
          </view>
        </view>

        <view v-if="list.loadingMore.value" class="list__more">加载中…</view>
        <view v-else-if="list.finished.value && list.items.value.length" class="list__more">
          共 {{ list.totalCount.value }} 场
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
import { formatTime } from '@/utils/format';
import { listStudentExams } from '@/api/school';

/** 我的考试：本人所属教学班的考试安排与已录入成绩。 */

const schoolId = ref('');

const list = usePagedList((pageIndex, pageSize) =>
  listStudentExams({ schoolId: schoolId.value || undefined, pageIndex, pageSize })
);

function reload(): Promise<void> {
  return list.loadQuiet(true);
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
.exams {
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

  &__name {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__course {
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

  &__score {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-top: $hui-spacing-sm;
    padding-top: $hui-spacing-sm;
    border-top: $hui-hairline;
  }

  &__score-value {
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    color: $hui-color-primary-text;
  }

  &__score-label {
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
