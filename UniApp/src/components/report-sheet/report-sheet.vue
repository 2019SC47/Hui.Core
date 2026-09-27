<template>
  <view v-if="open" class="report">
    <view class="report__scrim" @tap="close" />
    <view class="report__panel">
      <text class="report__title">举报内容</text>
      <text v-if="title" class="report__sub hui-ellipsis">{{ title }}</text>

      <textarea
        v-model="reason"
        class="report__input"
        :maxlength="REPORT_REASON_MAX_LENGTH"
        placeholder="请说明举报原因，便于核实处理"
        placeholder-class="report__placeholder"
      />
      <view class="report__foot-line">
        <!-- 校验错误靠近字段显示，不只弹 toast -->
        <text class="report__error">{{ errorText }}</text>
        <text class="report__count">{{ reason.length }}/{{ REPORT_REASON_MAX_LENGTH }}</text>
      </view>

      <view class="report__actions">
        <view class="report__ghost" hover-class="hui-press" @tap="close">取消</view>
        <view
          class="report__submit"
          :class="{ 'report__submit--busy': submitting }"
          hover-class="hui-press-dark"
          @tap="submit"
        >
          {{ submitting ? '提交中…' : '提交举报' }}
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { submitReport, type ReportTargetType } from '@/api/report';
import { RECOMMEND_EVENT_TYPE } from '@/api/recommend';
import { trackRecommendEvent } from '@/composables/use-recommend-events';
import { REPORT_REASON_MAX_LENGTH, validateReportReason } from '@/utils/report';
import { showToast, toastError } from '@/utils/ui';

const props = defineProps<{
  open: boolean;
  targetType: ReportTargetType;
  targetId: string;
  /** 被举报内容的标题/摘要，仅用于让用户确认举报对象，可空。 */
  title?: string;
}>();

const emit = defineEmits<{ close: [] }>();

const reason = ref('');
const errorText = ref('');
const submitting = ref(false);

// 每次重新打开都是一次新的举报，不残留上一次的草稿。
watch(
  () => props.open,
  (opened) => {
    if (opened) {
      reason.value = '';
      errorText.value = '';
    }
  }
);

function close(): void {
  emit('close');
}

async function submit(): Promise<void> {
  if (submitting.value) {
    return;
  }

  const message = validateReportReason(reason.value);
  errorText.value = message;
  if (message) {
    return;
  }

  submitting.value = true;
  try {
    await submitReport(props.targetType, props.targetId, reason.value.trim());
    // targetType 与推荐 contentType 同词表（blog/forum/space/video），举报成功后记 report 事件。
    trackRecommendEvent({
      contentType: props.targetType,
      contentId: props.targetId,
      eventType: RECOMMEND_EVENT_TYPE.report,
    });
    showToast('举报已提交，我们会尽快核实', 'success');
    emit('close');
  } catch (error) {
    toastError(error, '举报失败，请稍后重试');
  } finally {
    submitting.value = false;
  }
}
</script>

<style lang="scss" scoped>
.report {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  z-index: 70;
  display: flex;
  align-items: flex-end;

  /* 与网盘操作浮层一致：令牌没有遮罩色，用正文深色 + 透明度压暗背景 */
  &__scrim {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    bottom: 0;
    background: $hui-text-color;
    opacity: 0.42;
  }

  &__panel {
    position: relative;
    width: 100%;
    padding: $hui-spacing-base $hui-gap-page-x;
    padding-bottom: calc(#{$hui-spacing-base} + env(safe-area-inset-bottom));
    background: $hui-bg-color;
    border-radius: $hui-radius-xl $hui-radius-xl 0 0;
    box-shadow: $hui-shadow-pop;
  }

  &__title {
    display: block;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__sub {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__input {
    width: 100%;
    height: 200rpx;
    margin-top: $hui-spacing-sm;
    padding: $hui-spacing-sm;
    font-size: $hui-font-size-base;
    line-height: $hui-line-height-base;
    color: $hui-text-color;
    background: $hui-bg-color-subtle;
    border-radius: $hui-radius-base;
    box-sizing: border-box;
  }

  &__placeholder {
    color: $hui-text-color-placeholder;
  }

  &__foot-line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: $hui-spacing-xs;
  }

  &__error {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-xs;
    color: $hui-color-danger;
  }

  &__count {
    flex-shrink: 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    margin-top: $hui-spacing-sm;
  }

  &__ghost {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    margin-right: $hui-spacing-sm;
    padding: 0 $hui-spacing-sm;
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;
    border-radius: $hui-radius-pill;
  }

  &__submit {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    min-width: 200rpx;
    padding: 0 $hui-spacing-lg;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;

    &--busy {
      background: $hui-color-primary-dark;
    }
  }
}
</style>
