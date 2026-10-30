<template>
  <view class="grades">
    <state-block
      :state="list.state.value"
      empty-text="暂无已发布成绩"
      empty-hint="成绩发布后会在这里展示"
      :error-text="list.errorText.value"
      @retry="reload"
    >
      <view class="list">
        <view
          v-for="row in list.items.value"
          :key="row.id"
          class="card"
          hover-class="hui-press"
          @tap="openCourse(row)"
        >
          <view class="card__head">
            <text class="card__course hui-ellipsis">{{ row.courseName }}</text>
            <text class="card__total">{{ row.totalScore }}</text>
          </view>
          <view class="card__parts">
            <view class="card__part">
              <text class="card__part-value">{{ row.usualScore }}</text>
              <text class="card__part-label">平时</text>
            </view>
            <view class="card__part">
              <text class="card__part-value">{{ row.midtermScore }}</text>
              <text class="card__part-label">期中</text>
            </view>
            <view class="card__part">
              <text class="card__part-value">{{ row.finalScore }}</text>
              <text class="card__part-label">期末</text>
            </view>
            <view class="card__part">
              <text class="card__part-value">{{ row.gradePoint ?? '-' }}</text>
              <text class="card__part-label">绩点</text>
            </view>
          </view>
          <text class="card__time">发布于 {{ formatTime(row.publishedAt ?? undefined) }}</text>
        </view>

        <view v-if="list.loadingMore.value" class="list__more">加载中…</view>
        <view v-else-if="list.finished.value && list.items.value.length" class="list__more">
          共 {{ list.totalCount.value }} 门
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
import { navigateTo } from '@/utils/navigate';
import { listStudentGrades, type SchoolStudentGrade } from '@/api/school';

/** 我的成绩：服务端只回已发布（PUBLISHED）成绩，草稿与已提交对本人不可见。 */

const schoolId = ref('');

const list = usePagedList((pageIndex, pageSize) =>
  listStudentGrades({ schoolId: schoolId.value || undefined, pageIndex, pageSize })
);

/** 教学班标识缺失时不下钻，避免打开一个必然报错的详情页。 */
function openCourse(row: SchoolStudentGrade): void {
  if (!row.teachingClassId) {
    return;
  }
  navigateTo(`/pages/school/course-detail?teachingClassId=${row.teachingClassId}&schoolId=${schoolId.value}`);
}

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
.grades {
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
    align-items: baseline;
    justify-content: space-between;
    gap: $hui-spacing-sm;
  }

  &__course {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-md;
    color: $hui-text-color;
  }

  &__total {
    font-size: $hui-font-size-xl;
    font-weight: $hui-font-weight-semibold;
    color: $hui-color-primary-text;
  }

  &__parts {
    display: flex;
    justify-content: space-between;
    margin-top: $hui-spacing-sm;
    padding-top: $hui-spacing-sm;
    border-top: $hui-hairline;
  }

  &__part {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    gap: 2rpx;
  }

  &__part-value {
    font-size: $hui-font-size-md;
    color: $hui-text-color;
  }

  &__part-label {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__time {
    display: block;
    margin-top: $hui-spacing-sm;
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
