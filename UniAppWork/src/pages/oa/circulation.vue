<template>
  <view class="circulation">
    <state-block :state="state" :error-text="errorText" empty-text="该传阅不存在或你不是接收人" @retry="loadDetail">
      <view v-if="item" class="body">
        <view class="head">
          <view class="head__row">
            <text class="hui-chip" :class="oaCirculationStatusChip(item.status)">
              {{ OA_CIRCULATION_STATUS_TEXT[item.status] || item.status }}
            </text>
            <text class="head__time">{{ formatTime(item.createdAt) }}</text>
          </view>
          <text class="head__title">{{ item.title }}</text>
          <text class="head__doc">
            {{ OA_DOCUMENT_DIRECTION_TEXT[item.direction] || item.direction }}
            <text v-if="item.documentNo"> · {{ item.documentNo }}</text>
            <text> · 第 {{ item.versionNo }} 版</text>
          </text>
        </view>

        <view class="section">
          <text class="section__label">签收期限</text>
          <text v-if="item.dueAt" class="section__value" :class="{ 'section__value--late': isOverdue }">
            {{ isOverdue ? '已逾期 · ' : '' }}{{ formatTime(item.dueAt) }}
          </text>
          <text v-else class="section__value">未设期限</text>
        </view>

        <view v-if="paragraphs.length" class="section">
          <text class="section__label">公文正文（冻结版次）</text>
          <text v-for="(paragraph, index) in paragraphs" :key="index" class="section__paragraph">
            {{ paragraph }}
          </text>
        </view>

        <view class="section">
          <text class="section__label">我的签收</text>
          <text class="section__hint">收到 {{ formatTime(item.receivedAt ?? undefined) || '—' }}</text>
          <template v-if="item.acknowledgedAt">
            <text class="section__hint">已签收 {{ formatTime(item.acknowledgedAt) }}</text>
            <text v-if="item.comment" class="section__comment">{{ item.comment }}</text>
          </template>

          <view v-if="!item.acknowledgedAt" class="field">
            <textarea
              v-model="comment"
              class="field__textarea"
              placeholder="签收意见（选填）"
              :maxlength="OA_CIRCULATION_COMMENT_MAX"
            />
            <text class="field__count">{{ comment.length }}/{{ OA_CIRCULATION_COMMENT_MAX }}</text>
          </view>
        </view>

        <button
          v-if="!item.acknowledgedAt"
          class="ack"
          hover-class="hui-press-dark"
          :disabled="acting"
          @tap="acknowledge"
        >
          {{ acting ? '提交中' : '确认签收' }}
        </button>
        <text v-else class="footnote">签收只生效一次，意见提交后不能再改。</text>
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
import {
  acknowledgeOaCirculation,
  getOaCirculation,
  oaCirculationStatusChip,
  OA_CIRCULATION_COMMENT_MAX,
  OA_CIRCULATION_STATUS_TEXT,
  OA_DOCUMENT_DIRECTION_TEXT,
  type OaCirculation
} from '@/api/oa';

const id = ref('');
const commandId = ref('');
const state = ref<'loading' | 'ready' | 'error'>('loading');
const errorText = ref('加载失败');
const item = ref<OaCirculation | null>(null);
const comment = ref('');
const acting = ref(false);

const paragraphs = computed(() =>
  (item.value?.content || '').split('\n').map((line) => line.trim()).filter(Boolean)
);

const isOverdue = computed(
  () => !!item.value?.dueAt && !item.value.acknowledgedAt && Date.parse(item.value.dueAt) < Date.now()
);

async function loadDetail(): Promise<void> {
  state.value = 'loading';
  try {
    item.value = await getOaCirculation(id.value);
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

async function acknowledge(): Promise<void> {
  if (!item.value || acting.value) {
    return;
  }
  if (!(await showConfirm('签收后不能撤回，也不能再改意见。确定签收吗？'))) {
    return;
  }

  acting.value = true;
  try {
    // 版次必须回传服务端下发的冻结版次，客户端不能取当前最新版本
    await acknowledgeOaCirculation(id.value, {
      revisionId: item.value.revisionId,
      commandId: commandId.value,
      comment: comment.value.trim() || undefined
    });
    showToast('已签收', 'success');
    await loadDetail();
  } catch (error) {
    toastError(error, '签收失败');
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
  // 幂等命令一次生成，失败重试沿用同一条
  commandId.value = newCommandId();
  void loadDetail();
});

function newCommandId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const rand = (Math.random() * 16) | 0;
    const value = ch === 'x' ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}
</script>

<style lang="scss" scoped>
.circulation {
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

  &__doc {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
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

    &--late {
      color: $hui-color-danger;
    }
  }

  &__hint {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__comment {
    display: block;
    padding: $hui-spacing-xs $hui-spacing-sm;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    line-height: 40rpx;
    color: $hui-text-color;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-sm;
  }

  &__paragraph {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    line-height: 44rpx;
    color: $hui-text-color;
  }
}

.field {
  margin-top: $hui-spacing-sm;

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
}

.ack {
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

.footnote {
  display: block;
  padding: $hui-spacing-base $hui-spacing-xs 0;
  font-size: $hui-font-size-xs;
  text-align: center;
  color: $hui-text-color-secondary;
}
</style>
