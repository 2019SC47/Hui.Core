<template>
  <view class="form">
    <view class="panel">
      <view class="field">
        <text class="field__label">会议主题</text>
        <input
          v-model="title"
          class="field__input"
          placeholder="请填写会议主题"
          :maxlength="OA_MEETING_TITLE_MAX"
        />
        <text class="field__count">{{ title.length }}/{{ OA_MEETING_TITLE_MAX }}</text>
      </view>

      <view class="field">
        <text class="field__label">开始</text>
        <view class="pickers">
          <picker mode="date" :value="startDate" @change="onStartDate">
            <view class="field__picker" hover-class="hui-press">
              <text class="field__picker-value">{{ startDate || '选择日期' }}</text>
            </view>
          </picker>
          <picker mode="time" :value="startTime" @change="onStartTime">
            <view class="field__picker" hover-class="hui-press">
              <text class="field__picker-value">{{ startTime || '时间' }}</text>
            </view>
          </picker>
        </view>
      </view>

      <view class="field">
        <text class="field__label">结束</text>
        <view class="pickers">
          <picker mode="date" :value="endDate" @change="onEndDate">
            <view class="field__picker" hover-class="hui-press">
              <text class="field__picker-value">{{ endDate || '选择日期' }}</text>
            </view>
          </picker>
          <picker mode="time" :value="endTime" @change="onEndTime">
            <view class="field__picker" hover-class="hui-press">
              <text class="field__picker-value">{{ endTime || '时间' }}</text>
            </view>
          </picker>
        </view>
      </view>

      <view class="field">
        <text class="field__label">会议室（选填）</text>
        <picker mode="selector" :range="roomLabels" :value="roomIndex" @change="onRoom">
          <view class="field__picker" hover-class="hui-press">
            <text class="field__picker-value">{{ roomLabels[roomIndex] }}</text>
            <view class="hui-icon is-xs hui-icon--chevron-down" />
          </view>
        </picker>
        <text v-if="!rooms.length && rangeValid" class="field__hint">该时段没有空闲会议室，可不预订或调整时段</text>
      </view>

      <view class="field">
        <text class="field__label">参会人（{{ selected.length }}）</text>
        <input
          v-model="keyword"
          class="field__input"
          placeholder="输入姓名或账号搜索同事"
          @input="onKeywordInput"
        />

        <view v-if="keyword.trim()" class="results">
          <text v-if="searching" class="results__hint">搜索中…</text>
          <text v-else-if="!results.length" class="results__hint">没有匹配的同事</text>
          <view
            v-for="person in results"
            :key="person.userId"
            class="result"
            hover-class="hui-press"
            @tap="toggle(person)"
          >
            <text class="result__name hui-ellipsis">{{ displayName(person) }}</text>
            <text class="result__account hui-ellipsis">{{ person.account }}</text>
            <text class="result__action" :class="{ 'is-on': isSelected(person.userId) }">
              {{ isSelected(person.userId) ? '已选' : '选择' }}
            </text>
          </view>
        </view>

        <view v-if="selected.length" class="selected">
          <view
            v-for="person in selected"
            :key="person.userId"
            class="selected__chip"
            hover-class="hui-press"
            @tap="toggle(person)"
          >
            <text class="selected__name">{{ displayName(person) }}</text>
            <text class="selected__remove">×</text>
          </view>
        </view>
      </view>

      <view class="field">
        <text class="field__label">会议说明（选填）</text>
        <textarea
          v-model="description"
          class="field__textarea"
          placeholder="议程、准备材料等"
          :maxlength="OA_MEETING_DESCRIPTION_MAX"
        />
        <text class="field__count">{{ description.length }}/{{ OA_MEETING_DESCRIPTION_MAX }}</text>
      </view>
    </view>

    <button class="save" hover-class="hui-press-dark" :disabled="saving" @tap="save">
      {{ saving ? '提交中' : '发起会议' }}
    </button>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import {
  getAvailableMeetingRooms,
  saveOaMeeting,
  OA_MEETING_DESCRIPTION_MAX,
  OA_MEETING_TITLE_MAX,
  type OaMeetingRoom
} from '@/api/oa';
import { searchUsers, type SocialUser } from '@/api/user';
import { navigateBack } from '@/utils/navigate';
import { showToast, toastError } from '@/utils/ui';
import { useFormGuard, formIsDirty } from '@/composables/use-form-guard';

const PAGE_SIZE = 20;

const title = ref('');
const startDate = ref('');
const startTime = ref('09:00');
const endDate = ref('');
const endTime = ref('10:00');
const description = ref('');
const saving = ref(false);

const rooms = ref<OaMeetingRoom[]>([]);
const roomIndex = ref(0);

const keyword = ref('');
const results = ref<SocialUser[]>([]);
const searching = ref(false);
const selected = ref<SocialUser[]>([]);

let searchTimer: ReturnType<typeof setTimeout> | null = null;
let roomRequestId = 0;

const rangeValid = computed(() => !!timeRange());

const roomLabels = computed(() => [
  '不预订会议室',
  ...rooms.value.map((room) => `${room.name}（${room.capacity} 人）`),
]);

const formSnapshot = () =>
  JSON.stringify([title.value, startDate.value, startTime.value, endDate.value, endTime.value, roomIndex.value, description.value, selected.value.map((person) => person.userId)]);
let formInitial = '[]';
/** 默认值就位后调用，之后用户改动才算脏。 */
function markFormPristine(): void {
  formInitial = formSnapshot();
}
useFormGuard(() => formInitial !== '[]' && formIsDirty(formSnapshot(), [formInitial]));

function pad(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

function localToday(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function composeDateTime(date: string, time: string): string {
  return `${date}T${time}:00`;
}

function timeRange(): { start: string; end: string } | null {
  if (!startDate.value || !endDate.value) {
    return null;
  }
  const start = composeDateTime(startDate.value, startTime.value);
  const end = composeDateTime(endDate.value, endTime.value);
  return end <= start ? null : { start, end };
}

function displayName(person: SocialUser): string {
  return person.nickname || person.name || person.account;
}

function isSelected(userId: string): boolean {
  return selected.value.some((person) => person.userId === userId);
}

/** 只列该时段空闲且容得下「参会人 + 发起人」的会议室；请求按序丢弃过期响应。 */
async function loadRooms(): Promise<void> {
  const range = timeRange();
  if (!range) {
    rooms.value = [];
    roomIndex.value = 0;
    return;
  }

  const requestId = ++roomRequestId;
  try {
    const list = await getAvailableMeetingRooms({
      startAt: range.start,
      endAt: range.end,
      minCapacity: selected.value.length + 1,
    });
    if (requestId !== roomRequestId) {
      return;
    }
    rooms.value = list;
    if (roomIndex.value > rooms.value.length) {
      roomIndex.value = 0;
    }
  } catch (error) {
    if (requestId !== roomRequestId) {
      return;
    }
    rooms.value = [];
    roomIndex.value = 0;
    toastError(error, '可用会议室加载失败');
  }
}

function onStartDate(event: { detail: { value: string } }): void {
  startDate.value = event.detail.value;
  void loadRooms();
}

function onStartTime(event: { detail: { value: string } }): void {
  startTime.value = event.detail.value;
  void loadRooms();
}

function onEndDate(event: { detail: { value: string } }): void {
  endDate.value = event.detail.value;
  void loadRooms();
}

function onEndTime(event: { detail: { value: string } }): void {
  endTime.value = event.detail.value;
  void loadRooms();
}

function onRoom(event: { detail: { value: number | string } }): void {
  roomIndex.value = Number(event.detail.value);
}

function onKeywordInput(): void {
  if (searchTimer) {
    clearTimeout(searchTimer);
  }

  const text = keyword.value.trim();
  if (!text) {
    results.value = [];
    searching.value = false;
    return;
  }

  searching.value = true;
  searchTimer = setTimeout(() => {
    void runSearch(text);
  }, 300);
}

async function runSearch(text: string): Promise<void> {
  try {
    const page = await searchUsers(text, 1, PAGE_SIZE);
    if (keyword.value.trim() !== text) {
      return;
    }
    results.value = page.items;
  } catch (error) {
    if (keyword.value.trim() !== text) {
      return;
    }
    results.value = [];
    toastError(error, '搜索同事失败');
  } finally {
    if (keyword.value.trim() === text) {
      searching.value = false;
    }
  }
}

function toggle(person: SocialUser): void {
  const index = selected.value.findIndex((item) => item.userId === person.userId);
  if (index >= 0) {
    selected.value.splice(index, 1);
  } else {
    selected.value.push(person);
  }
  void loadRooms();
}

async function save(): Promise<void> {
  if (saving.value) {
    return;
  }
  if (!title.value.trim()) {
    showToast('请填写会议主题');
    return;
  }
  if (!startDate.value || !endDate.value) {
    showToast('请选择会议时段');
    return;
  }
  const range = timeRange();
  if (!range) {
    showToast('结束时间必须晚于开始时间');
    return;
  }

  const room = roomIndex.value > 0 ? rooms.value[roomIndex.value - 1] : undefined;
  if (room && room.capacity < selected.value.length + 1) {
    showToast('会议室容量不足，请更换或减少参会人');
    return;
  }

  saving.value = true;
  try {
    await saveOaMeeting({
      title: title.value.trim(),
      roomId: room?.id,
      startAt: range.start,
      endAt: range.end,
      description: description.value.trim() || undefined,
      memberIds: selected.value.map((person) => person.userId),
    });
    showToast('会议已发起', 'success');
    navigateBack();
  } catch (error) {
    toastError(error, '会议发起失败，请稍后重试');
  } finally {
    saving.value = false;
  }
}

onLoad(() => {
  startDate.value = localToday();
  endDate.value = localToday();
  markFormPristine();
  void loadRooms();
});
</script>

<style lang="scss" scoped>
.form {
  min-height: 100vh;
  padding: $hui-spacing-sm $hui-gap-page-x calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.panel {
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;
}

.field {
  margin-bottom: $hui-spacing-base;

  &__label {
    display: block;
    margin-bottom: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    line-height: 40rpx;
    color: $hui-text-color-secondary;
  }

  &__picker {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: $hui-tap-height;
    padding: 0 $hui-spacing-base;
    background: $hui-fill;
    border-radius: $hui-radius-btn;
  }

  &__picker-value {
    overflow: hidden;
    font-size: $hui-font-size-md;
    color: $hui-text-color;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__input {
    height: $hui-tap-height;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-md;
    background: $hui-fill;
    border-radius: $hui-radius-btn;
    color: $hui-text-color;
  }

  &__textarea {
    width: 100%;
    height: 180rpx;
    padding: $hui-spacing-sm $hui-spacing-base;
    box-sizing: border-box;
    font-size: $hui-font-size-md;
    line-height: 44rpx;
    background: $hui-fill;
    border-radius: $hui-radius-btn;
    color: $hui-text-color;
  }

  &__count {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    text-align: right;
    color: $hui-text-color-secondary;
  }

  &__hint {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.pickers {
  display: flex;
  gap: $hui-spacing-sm;

  picker {
    flex: 1;
  }
}

.results {
  margin-top: $hui-spacing-xs;
  border-radius: $hui-radius-btn;
  overflow: hidden;

  &__hint {
    display: block;
    padding: $hui-spacing-sm $hui-spacing-base;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.result {
  display: flex;
  align-items: center;
  gap: $hui-spacing-sm;
  padding: $hui-spacing-sm $hui-spacing-base;
  background: $hui-fill;

  &__name {
    min-width: 0;
    font-size: $hui-font-size-md;
    color: $hui-text-color;
  }

  &__account {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__action {
    flex-shrink: 0;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary-text;

    &.is-on {
      color: $hui-text-color-secondary;
    }
  }
}

.selected {
  display: flex;
  flex-wrap: wrap;
  gap: $hui-spacing-xs;
  margin-top: $hui-spacing-sm;

  &__chip {
    display: flex;
    align-items: center;
    gap: $hui-spacing-xs;
    padding: 6rpx $hui-spacing-sm;
    background: $hui-fill;
    border-radius: $hui-radius-pill;
  }

  &__name {
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }

  &__remove {
    font-size: $hui-font-size-md;
    line-height: 1;
    color: $hui-text-color-secondary;
  }
}

.save {
  margin-top: $hui-spacing-lg;
  height: 96rpx;
  line-height: 96rpx;
  font-size: $hui-font-size-md;
  font-weight: $hui-font-weight-semibold;
  letter-spacing: 4rpx;
  color: $hui-text-color-inverse;
  background-color: $hui-color-primary;
  border-radius: $hui-radius-btn;

  &::after {
    border: none;
  }

  &[disabled] {
    color: $hui-text-color-inverse;
    background-color: $hui-color-primary-dark;
  }
}
</style>
