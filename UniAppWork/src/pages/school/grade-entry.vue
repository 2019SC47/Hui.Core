<template>
  <view class="entry">
    <view class="bar">
      <picker mode="selector" :range="classLabels" :value="classIndex" @change="onClassChange">
        <view class="bar__picker hui-row-line" hover-class="hui-press">
          <text class="bar__text hui-ellipsis">{{ currentClassLabel }}</text>
          <view class="hui-icon is-xs hui-icon--chevron-down" />
        </view>
      </picker>
      <text v-if="classes.length" class="bar__meta">{{ currentClass?.studentCount ?? 0 }} 名学生</text>
    </view>

    <state-block
      :state="pageState"
      empty-text="该教学班暂无学生名册"
      empty-hint="名册由教务选课生成"
      :error-text="pageErrorText"
      @retry="reload"
    >
      <view class="list">
        <view
          v-for="row in list.items.value"
          :key="row.studentId"
          class="card hui-row-line"
          hover-class="hui-press"
          @tap="openEditor(row)"
        >
          <view class="card__info">
            <text class="card__name hui-ellipsis">{{ row.studentName }}</text>
            <text class="card__no">{{ row.studentNo }}</text>
          </view>
          <view class="card__scores">
            <text class="card__total">{{ row.totalScore }}</text>
            <text class="card__parts">{{ row.usualScore }} / {{ row.midtermScore }} / {{ row.finalScore }}</text>
          </view>
          <text class="hui-chip" :class="gradeChip(row.status)">
            {{ SCHOOL_GRADE_STATUS_TEXT[row.status] || (row.id ? row.status : '未录入') }}
          </text>
        </view>

        <view v-if="list.loadingMore.value" class="list__more">加载中…</view>
      </view>
    </state-block>

    <view v-if="classes.length" class="actions">
      <button class="submit" hover-class="hui-press-dark" :disabled="submitting" @tap="submitGrades">
        {{ submitting ? '提交中' : '提交本班成绩' }}
      </button>
    </view>

    <view v-if="editing" class="sheet">
      <view class="sheet__mask" @tap="closeEditor" />
      <view class="sheet__panel">
        <text class="sheet__title">{{ editing.studentName }} · {{ editing.studentNo }}</text>
        <text class="sheet__hint">平时 / 期中 / 期末均为 0-100，绩点 0-10，三者按服务端权重合成总评。</text>
        <view class="grid">
          <view class="grid__field">
            <text class="grid__label">平时</text>
            <input v-model="editForm.usualScore" class="grid__input" type="digit" placeholder="0" />
          </view>
          <view class="grid__field">
            <text class="grid__label">期中</text>
            <input v-model="editForm.midtermScore" class="grid__input" type="digit" placeholder="0" />
          </view>
          <view class="grid__field">
            <text class="grid__label">期末</text>
            <input v-model="editForm.finalScore" class="grid__input" type="digit" placeholder="0" />
          </view>
          <view class="grid__field">
            <text class="grid__label">绩点</text>
            <input v-model="editForm.gradePoint" class="grid__input" type="digit" placeholder="可空" />
          </view>
        </view>
        <view class="sheet__actions">
          <text
            class="sheet__btn is-cancel"
            :class="{ 'is-disabled': saving }"
            hover-class="hui-press"
            @tap="closeEditor"
          >
            取消
          </text>
          <text
            class="sheet__btn is-save"
            :class="{ 'is-disabled': saving }"
            hover-class="hui-press-dark"
            @tap="saveEditor"
          >
            {{ saving ? '保存中' : '保存' }}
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
import { usePagedList, type ListState } from '@/composables/use-paged-list';
import { showConfirm, showToast, toastError } from '@/utils/ui';
import {
  listTeacherGrades,
  listTeacherTeachingClasses,
  saveTeacherGrade,
  submitTeacherGrades,
  SCHOOL_CLASS_STATUS,
  SCHOOL_GRADE_STATUS,
  SCHOOL_GRADE_STATUS_TEXT,
  type SchoolTeacherCourseGrade,
  type SchoolTeacherTeachingClass,
} from '@/api/school';

/** 成绩录入：先选教学班，再逐生录入平时/期中/期末；提交后本班成绩锁定，服务端拒绝再改草稿。 */

const schoolId = ref('');
const classes = ref<SchoolTeacherTeachingClass[]>([]);
const classIndex = ref(0);
const classError = ref(false);
const errorText = ref('加载失败');
const submitting = ref(false);
const saving = ref(false);
const editing = ref<SchoolTeacherCourseGrade | null>(null);
const editForm = ref({ usualScore: '', midtermScore: '', finalScore: '', gradePoint: '' });

const currentClass = computed(() => classes.value[classIndex.value] ?? null);
const classLabels = computed(() => classes.value.map((item) => `${item.code} ${item.name}`));
const currentClassLabel = computed(() => (currentClass.value ? `${currentClass.value.code} ${currentClass.value.name}` : '选择教学班'));

const list = usePagedList((pageIndex, pageSize) => {
  const teachingClassId = currentClass.value?.id;
  if (!teachingClassId) {
    return Promise.resolve({ items: [], totalCount: 0, pageIndex, pageSize });
  }
  return listTeacherGrades({
    schoolId: schoolId.value || undefined,
    teachingClassId,
    pageIndex,
    pageSize,
  });
});

const pageState = computed<ListState>(() => {
  if (classError.value) {
    return 'error';
  }
  return classes.value.length ? list.state.value : 'empty';
});

/** 教学班与名册是两次请求，错误态要展示真正失败那次的文案。 */
const pageErrorText = computed(() => (classError.value ? errorText.value : list.errorText.value));

function gradeChip(status: string): string {
  switch (status) {
    case SCHOOL_GRADE_STATUS.published:
      return 'is-on';
    case SCHOOL_GRADE_STATUS.submitted:
      return 'is-accent';
    case SCHOOL_GRADE_STATUS.draft:
      return 'is-outline';
    default:
      return 'is-warn';
  }
}

async function loadClasses(): Promise<void> {
  classError.value = false;
  try {
    const page = await listTeacherTeachingClasses({
      schoolId: schoolId.value || undefined,
      status: SCHOOL_CLASS_STATUS.active,
      pageIndex: 1,
      pageSize: 50,
    });
    classes.value = page.items ?? [];
    if (classIndex.value >= classes.value.length) {
      classIndex.value = 0;
    }
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载教学班失败';
    classError.value = true;
  }
}

function loadGrades(): Promise<void> {
  if (!currentClass.value) {
    return Promise.resolve();
  }
  return list.loadQuiet(true);
}

/** 教学班与名册都要重拉，教学班失败时重试不能只刷新空的名册。 */
async function reload(): Promise<void> {
  await loadClasses();
  await loadGrades();
}

function onClassChange(event: { detail: { value: number | string } }): void {
  const index = Number(event.detail.value);
  if (index === classIndex.value) {
    return;
  }
  classIndex.value = index;
  void loadGrades();
}

function openEditor(row: SchoolTeacherCourseGrade): void {
  if (row.status === SCHOOL_GRADE_STATUS.submitted || row.status === SCHOOL_GRADE_STATUS.published) {
    showToast('该成绩已提交，不能再修改');
    return;
  }
  editing.value = row;
  editForm.value = {
    usualScore: row.id ? String(row.usualScore) : '',
    midtermScore: row.id ? String(row.midtermScore) : '',
    finalScore: row.id ? String(row.finalScore) : '',
    gradePoint: row.gradePoint != null ? String(row.gradePoint) : '',
  };
}

function closeEditor(): void {
  // 保存中关闭面板会让用户在失败后丢失已填分数，只能等请求结束。
  if (saving.value) {
    return;
  }
  editing.value = null;
}

function toScore(value: string, max: number, label: string): number | null {
  if (value.trim() === '') {
    return 0;
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > max) {
    showToast(`${label}需在 0-${max} 之间`);
    return null;
  }
  return parsed;
}

async function saveEditor(): Promise<void> {
  const row = editing.value;
  const teachingClassId = currentClass.value?.id;
  if (!row || !teachingClassId || saving.value) {
    return;
  }
  const usual = toScore(editForm.value.usualScore, 100, '平时分');
  const midterm = toScore(editForm.value.midtermScore, 100, '期中分');
  const final = toScore(editForm.value.finalScore, 100, '期末分');
  if (usual === null || midterm === null || final === null) {
    return;
  }
  let gradePoint: number | undefined;
  if (editForm.value.gradePoint.trim() !== '') {
    const parsed = Number(editForm.value.gradePoint);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 10) {
      showToast('绩点需在 0-10 之间');
      return;
    }
    gradePoint = parsed;
  }

  saving.value = true;
  let saved = false;
  try {
    await saveTeacherGrade({
      schoolId: schoolId.value || undefined,
      teachingClassId,
      studentId: row.studentId,
      usualScore: usual,
      midtermScore: midterm,
      finalScore: final,
      gradePoint,
    });
    saved = true;
  } catch (error) {
    toastError(error, '保存失败');
  } finally {
    saving.value = false;
  }
  if (!saved) {
    return;
  }

  showToast('已保存', 'success');
  closeEditor();
  // 保存已成功，刷新失败只落到列表错误态，不能再报「保存失败」误导用户重填。
  await loadGrades().catch(() => {});
}

async function submitGrades(): Promise<void> {
  const teachingClassId = currentClass.value?.id;
  if (!teachingClassId || submitting.value) {
    return;
  }
  // 确认框期间也占锁，否则连点会弹两次确认，各提交一次。
  submitting.value = true;
  if (!(await showConfirm('提交后本班成绩将进入已提交状态，不能再逐生修改，确定提交？'))) {
    submitting.value = false;
    return;
  }

  let submitted = false;
  try {
    await submitTeacherGrades(teachingClassId, schoolId.value || undefined);
    submitted = true;
  } catch (error) {
    toastError(error, '提交失败');
  } finally {
    submitting.value = false;
  }
  if (!submitted) {
    return;
  }

  showToast('成绩已提交', 'success');
  // 提交已成功，刷新失败只落到列表错误态，不能再报「提交失败」。
  await loadGrades().catch(() => {});
}

onLoad(async (options) => {
  schoolId.value = String(options?.schoolId ?? '');
  await reload();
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
.entry {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + 120rpx + env(safe-area-inset-bottom));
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

  &__picker {
    display: flex;
    align-items: center;
    gap: $hui-spacing-xs;
  }

  &__text {
    max-width: 420rpx;
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }

  &__meta {
    flex-shrink: 0;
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
  justify-content: space-between;
  gap: $hui-spacing-sm;
  padding: $hui-spacing-sm 0;

  &__info {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }

  &__name {
    font-size: $hui-font-size-md;
    color: $hui-text-color;
  }

  &__no {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__scores {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    flex-shrink: 0;
  }

  &__total {
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    color: $hui-color-primary-text;
  }

  &__parts {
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

.actions {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: $hui-spacing-sm $hui-gap-page-x calc($hui-spacing-sm + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  border-top: $hui-hairline;
}

.submit {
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

    &.is-disabled {
      opacity: 0.6;
    }
  }
}

.grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: $hui-spacing-sm;
  margin-top: $hui-spacing-base;

  &__field {
    display: flex;
    flex-direction: column;
    gap: $hui-spacing-xs;
  }

  &__label {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__input {
    height: $hui-tap-height;
    padding: 0 $hui-spacing-sm;
    font-size: $hui-font-size-md;
    background: $hui-fill;
    border-radius: $hui-radius-btn;
    color: $hui-text-color;
  }
}
</style>
