<template>
  <view class="exams">
    <view class="bar">
      <text class="bar__title">考试评分</text>
      <text v-if="list.state.value !== 'loading'" class="bar__meta">{{ list.totalCount.value }} 场</text>
    </view>

    <state-block
      :state="list.state.value"
      empty-text="暂无考试"
      empty-hint="考试由教务安排后在此录入分数"
      :error-text="list.errorText.value"
      @retry="reload"
    >
      <view class="list">
        <view
          v-for="exam in list.items.value"
          :key="exam.id"
          class="card hui-row-line"
          hover-class="hui-press"
          @tap="openExam(exam)"
        >
          <view class="card__main">
            <text class="card__name hui-ellipsis">{{ exam.name }}</text>
            <text class="card__sub hui-ellipsis">{{ classNameOf(exam) }}</text>
            <text class="card__sub">{{ exam.examType }} · 满分 {{ exam.maxScore }} · {{ shortTime(exam.startTime) }}</text>
          </view>
          <text class="card__action">录分</text>
        </view>

        <view v-if="list.loadingMore.value" class="list__more">加载中…</view>
      </view>
    </state-block>

    <view v-if="activeExam" class="sheet">
      <view class="sheet__mask" @tap="closeExam" />
      <view class="sheet__panel">
        <view class="sheet__head">
          <view class="sheet__head-main">
            <text class="sheet__title hui-ellipsis">{{ activeExam.name }}</text>
            <text class="sheet__hint">{{ classNameOf(activeExam) }} · 分数区间 0-{{ activeExam.maxScore }}</text>
          </view>
          <text class="sheet__close" hover-class="hui-press" @tap="closeExam">关闭</text>
        </view>

        <view v-if="scoresLoading" class="sheet__hint">名单加载中…</view>
        <scroll-view v-else class="sheet__list" scroll-y>
          <view v-for="row in scoreRows" :key="row.studentId" class="score hui-row-line">
            <view class="score__main">
              <text class="score__name hui-ellipsis">{{ row.studentName }}</text>
              <text class="score__no">{{ row.studentNo }}</text>
            </view>
            <input
              v-model="row.value"
              class="score__input"
              type="digit"
              :placeholder="`0-${activeExam.maxScore}`"
              @input="onScoreInput(row)"
            />
          </view>
          <text v-if="!scoreRows.length" class="sheet__hint">该考试暂无学生名单</text>
        </scroll-view>

        <view class="sheet__actions">
          <text class="sheet__btn is-cancel" hover-class="hui-press" @tap="closeExam">取消</text>
          <text class="sheet__btn is-save" hover-class="hui-press-dark" @tap="saveScores">
            {{ saving ? '保存中' : `保存 ${dirtyCount} 条` }}
          </text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import { usePagedList } from '@/composables/use-paged-list';
import { showToast, toastError } from '@/utils/ui';
import {
  listTeacherExamScores,
  listTeacherExams,
  listTeacherTeachingClasses,
  saveTeacherExamScores,
  type SchoolTeacherExam,
  type SchoolTeacherTeachingClass,
} from '@/api/school';

/** 考试评分：服务端按任教关系返回全部考试，教学班名称由客户端用教学班列表补齐。 */

interface ScoreRow {
  studentId: string;
  studentNo: string;
  studentName: string;
  value: string;
  original: string;
}

const schoolId = ref('');
const classes = ref<SchoolTeacherTeachingClass[]>([]);
const activeExam = ref<SchoolTeacherExam | null>(null);
const scoreRows = ref<ScoreRow[]>([]);
const scoresLoading = ref(false);
const saving = ref(false);

const list = usePagedList<SchoolTeacherExam>((pageIndex, pageSize) =>
  listTeacherExams({ schoolId: schoolId.value || undefined, pageIndex, pageSize })
);

const dirtyCount = computed(() => scoreRows.value.filter((row) => row.value !== row.original).length);

function classNameOf(exam: SchoolTeacherExam): string {
  const matched = classes.value.find((item) => item.id === exam.teachingClassId);
  return matched ? `${matched.code} ${matched.name}` : '未知教学班';
}

function shortTime(value: string): string {
  return value ? value.replace('T', ' ').slice(0, 16) : '未排时间';
}

function reload(): Promise<void> {
  return list.loadQuiet(true);
}

/** 教学班名只用于展示，拉失败时退化为「未知教学班」而不是整页报错。 */
async function loadClassNames(): Promise<void> {
  try {
    const page = await listTeacherTeachingClasses({ schoolId: schoolId.value || undefined, pageIndex: 1, pageSize: 100 });
    classes.value = page.items;
  } catch {
    classes.value = [];
  }
}

/** 输入框只拦明显越界，保存时再校验一次，避免把超出满分的分数写进考试。 */
function onScoreInput(row: ScoreRow): void {
  const max = activeExam.value?.maxScore ?? 100;
  const numeric = Number(row.value);
  if (row.value !== '' && Number.isFinite(numeric) && numeric > max) {
    row.value = String(max);
  }
}

async function openExam(exam: SchoolTeacherExam): Promise<void> {
  activeExam.value = exam;
  scoreRows.value = [];
  scoresLoading.value = true;
  try {
    const scores = await listTeacherExamScores(exam.id, schoolId.value || undefined);
    scoreRows.value = scores.map((item) => {
      const value = item.score === null || item.score === undefined ? '' : String(item.score);
      return {
        studentId: item.studentId,
        studentNo: item.studentNo,
        studentName: item.studentName,
        value,
        original: value,
      };
    });
  } catch (error) {
    scoresLoading.value = false;
    activeExam.value = null;
    toastError(error, '考试名单加载失败');
    return;
  }
  scoresLoading.value = false;
}

function closeExam(): void {
  activeExam.value = null;
  scoreRows.value = [];
}

async function saveScores(): Promise<void> {
  const exam = activeExam.value;
  if (!exam || saving.value) {
    return;
  }
  const changed = scoreRows.value.filter((row) => row.value !== row.original);
  if (!changed.length) {
    showToast('没有需要保存的改动');
    return;
  }
  const items: { studentId: string; score: number }[] = [];
  for (const row of changed) {
    if (row.value === '') {
      continue;
    }
    const numeric = Number(row.value);
    if (!Number.isFinite(numeric) || numeric < 0 || numeric > exam.maxScore) {
      showToast(`${row.studentName} 的分数需在 0-${exam.maxScore} 之间`);
      return;
    }
    items.push({ studentId: row.studentId, score: numeric });
  }
  if (!items.length) {
    showToast('留空的分数不会提交');
    return;
  }

  saving.value = true;
  let failure: unknown = null;
  try {
    await saveTeacherExamScores({ schoolId: schoolId.value || undefined, examId: exam.id, items });
  } catch (error) {
    failure = error;
  } finally {
    saving.value = false;
  }

  if (failure) {
    toastError(failure, '考试分数保存失败，请稍后重试');
    return;
  }

  showToast('已保存');
  closeExam();
}

onLoad((options) => {
  schoolId.value = String(options?.schoolId ?? '');
  void loadClassNames();
  void reload();
});

onPullDownRefresh(async () => {
  try {
    await loadClassNames();
    await reload();
  } finally {
    uni.stopPullDownRefresh();
  }
});

onReachBottom(() => {
  list.beginLoad(false);
});
</script>

<style lang="scss" scoped>
.exams {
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
  gap: $hui-spacing-sm;
  padding: $hui-spacing-sm $hui-gap-page-x;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;

  &__title {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__meta {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.list {
  margin: $hui-spacing-sm $hui-gap-page-x 0;
  padding: 0 $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;
}

.card {
  display: flex;
  align-items: center;
  gap: $hui-spacing-sm;
  padding: $hui-spacing-sm 0;

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__name {
    font-size: $hui-font-size-md;
    color: $hui-text-color;
  }

  &__sub {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__action {
    flex-shrink: 0;
    padding: 0 $hui-spacing-base;
    height: 56rpx;
    line-height: 56rpx;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;
  }
}

.list__more {
  padding: $hui-spacing-base 0;
  font-size: $hui-font-size-xs;
  text-align: center;
  color: $hui-text-color-secondary;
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
    display: flex;
    flex-direction: column;
    max-height: 82vh;
    padding: $hui-spacing-base $hui-gap-page-x calc($hui-spacing-base + env(safe-area-inset-bottom));
    background: $hui-bg-color;
    border-radius: $hui-radius-lg $hui-radius-lg 0 0;
  }

  &__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: $hui-spacing-sm;
  }

  &__head-main {
    flex: 1;
    min-width: 0;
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

  &__close {
    flex-shrink: 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__list {
    flex: 1;
    min-height: 240rpx;
    margin-top: $hui-spacing-sm;
  }

  &__actions {
    display: flex;
    gap: $hui-spacing-sm;
    margin-top: $hui-spacing-base;
  }

  &__btn {
    flex: 1;
    height: 88rpx;
    line-height: 88rpx;
    font-size: $hui-font-size-md;
    text-align: center;
    border-radius: $hui-radius-btn;

    &.is-cancel {
      color: $hui-text-color-secondary;
      border: $hui-hairline;
    }

    &.is-save {
      color: $hui-text-color-inverse;
      background: $hui-color-primary;
    }
  }
}

.score {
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

  &__name {
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }

  &__no {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__input {
    width: 180rpx;
    flex-shrink: 0;
    height: $hui-tap-height;
    padding: 0 $hui-spacing-sm;
    font-size: $hui-font-size-md;
    text-align: right;
    background: $hui-fill;
    border-radius: $hui-radius-btn;
    color: $hui-text-color;
  }
}
</style>
