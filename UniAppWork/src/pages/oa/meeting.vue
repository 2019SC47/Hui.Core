<template>
  <view class="meeting">
    <state-block :state="state" :error-text="errorText" empty-text="该会议不存在或你不在参会名单里" @retry="loadDetail">
      <view v-if="item" class="body">
        <view class="head">
          <view class="head__row">
            <text class="hui-chip" :class="oaMeetingStatusChip(item.status)">
              {{ OA_MEETING_STATUS_TEXT[item.status] || item.status }}
            </text>
            <text class="head__time">{{ formatTime(item.createdAt) }}</text>
          </view>
          <text class="head__title">{{ item.title }}</text>
          <view class="head__time-row">
            <text class="head__span">开始 {{ formatTime(item.startAt) }}</text>
            <text class="head__span">结束 {{ formatTime(item.endAt) }}</text>
          </view>
        </view>

        <view class="section">
          <text class="section__label">会议室</text>
          <template v-if="item.roomName">
            <text class="section__value">{{ item.roomName }}</text>
            <text v-if="item.roomLocation" class="section__hint">{{ item.roomLocation }}</text>
          </template>
          <text v-else class="section__value">未订会议室</text>
        </view>

        <view v-if="paragraphs.length" class="section">
          <text class="section__label">会议说明</text>
          <text v-for="(paragraph, index) in paragraphs" :key="index" class="section__paragraph">
            {{ paragraph }}
          </text>
        </view>

        <view v-if="item.minutes" class="section">
          <text class="section__label">会议纪要</text>
          <text class="section__paragraph">{{ item.minutes }}</text>
        </view>

        <view class="section">
          <text class="section__label">参会人（{{ item.members.length }}）</text>
          <view v-for="member in item.members" :key="member.userId" class="member">
            <text class="member__name hui-ellipsis">{{ member.userName || '未知用户' }}</text>
            <text v-if="member.memberType === MEETING_MEMBER_TYPE_ORGANIZER" class="member__tag">发起人</text>
          </view>
        </view>

        <view v-if="canOrganize && item.status === OA_MEETING_STATUS.scheduled" class="actions">
          <button class="actions__btn actions__btn--ghost" :disabled="acting" @tap="cancel">取消会议</button>
          <button class="actions__btn" :disabled="acting" @tap="complete">标记完成</button>
        </view>
        <text v-else-if="item.status === OA_MEETING_STATUS.scheduled && !canOrganize" class="footnote">
          只有发起人可以取消或完成这场会议。
        </text>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import { formatTime } from '@/utils/format';
import { showToast, toastError, showConfirm } from '@/utils/ui';
import { ApiError } from '@/api/types';
import { useAuthStore } from '@/stores/auth';
import {
  getOaMeeting,
  cancelOaMeeting,
  completeOaMeeting,
  oaMeetingStatusChip,
  OA_MEETING_STATUS,
  OA_MEETING_STATUS_TEXT,
  type OaMeetingDetail
} from '@/api/oa';

/** 对齐 Core OaMeetingMemberTypes，成员类型只有这两值。 */
const MEETING_MEMBER_TYPE_ORGANIZER = 'ORGANIZER';

const auth = useAuthStore();

const id = ref('');
const state = ref<'loading' | 'ready' | 'error'>('loading');
const errorText = ref('加载失败');
const item = ref<OaMeetingDetail | null>(null);
const acting = ref(false);

const canOrganize = computed(() => !!item.value && item.value.organizerUserId === auth.userId);

const paragraphs = computed(() =>
  (item.value?.description || '').split('\n').map((line) => line.trim()).filter(Boolean)
);

async function loadDetail(): Promise<void> {
  state.value = 'loading';
  try {
    const detail = await getOaMeeting(id.value);
    item.value = detail;
    state.value = 'ready';
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      uni.redirectTo({ url: '/pages/error/404' });
      return;
    }
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

async function cancel(): Promise<void> {
  if (!item.value || acting.value) {
    return;
  }
  if (!(await showConfirm('取消后参会人会收到通知，这场会议不能恢复。确定取消吗？'))) {
    return;
  }

  acting.value = true;
  try {
    await cancelOaMeeting(id.value);
    showToast('会议已取消', 'success');
    await loadDetail();
  } catch (error) {
    toastError(error, '取消失败');
  } finally {
    acting.value = false;
  }
}

async function complete(): Promise<void> {
  if (!item.value || acting.value) {
    return;
  }
  if (!(await showConfirm('标记完成后不能再次取消或完成。确定标记完成吗？'))) {
    return;
  }

  acting.value = true;
  try {
    await completeOaMeeting(id.value);
    showToast('已标记完成', 'success');
    await loadDetail();
  } catch (error) {
    toastError(error, '操作失败');
  } finally {
    acting.value = false;
  }
}

onLoad((options) => {
  id.value = String(options?.id ?? '');
  if (!id.value) {
    uni.redirectTo({ url: '/pages/error/404' });
    return;
  }
  void loadDetail();
});
</script>

<style lang="scss" scoped>
.meeting {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.body {
  padding: $hui-spacing-sm $hui-gap-page-x 0;
}

.head {
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $hui-spacing-sm;
  }

  &__time {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__title {
    display: block;
    margin-top: $hui-spacing-sm;
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-medium;
    line-height: 48rpx;
    color: $hui-text-color;
  }

  &__time-row {
    display: flex;
    flex-direction: column;
    gap: $hui-spacing-xs;
    margin-top: $hui-spacing-sm;
  }

  &__span {
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }
}

.section {
  padding: $hui-spacing-base;
  margin-top: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__label {
    display: block;
    margin-bottom: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__value {
    display: block;
    font-size: $hui-font-size-md;
    color: $hui-text-color;
  }

  &__hint {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__paragraph {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    line-height: 44rpx;
    color: $hui-text-color;
  }
}

.member {
  display: flex;
  align-items: center;
  gap: $hui-spacing-xs;
  padding: $hui-spacing-xs 0;

  &__name {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }

  &__tag {
    flex-shrink: 0;
    padding: 0 $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-color-primary;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-sm;
  }
}

.actions {
  display: flex;
  gap: $hui-spacing-sm;
  margin-top: $hui-spacing-lg;

  &__btn {
    flex: 1;
    height: 88rpx;
    font-size: $hui-font-size-md;
    line-height: 88rpx;
    color: $hui-bg-color;
    background: $hui-color-primary;
    border-radius: $hui-radius-lg;

    &--ghost {
      color: $hui-color-primary;
      background: $hui-bg-color;
      border: 1rpx solid $hui-color-primary;
    }
  }
}

.footnote {
  display: block;
  padding: $hui-spacing-base $hui-spacing-xs 0;
  font-size: $hui-font-size-xs;
  text-align: center;
  color: $hui-text-color-secondary;
}
</style>
