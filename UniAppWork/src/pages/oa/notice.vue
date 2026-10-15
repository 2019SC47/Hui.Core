<template>
  <view class="notice">
    <state-block :state="state" :error-text="errorText" @retry="loadDetail" empty-text="该公告已下线或不存在">
      <view class="body" v-if="item">
        <view class="head">
          <view class="head__row">
            <text class="hui-chip" :class="{ 'is-accent': item.isTop }">
              {{ NOTICE_TYPE_TEXT[item.noticeType] || item.noticeType }}
            </text>
            <text class="head__time">{{ formatTime(item.publishAt || item.createdAt) }}</text>
          </view>
          <text class="head__title">{{ item.title }}</text>
        </view>

        <view class="content">
          <text v-for="(paragraph, index) in paragraphs" :key="index" class="content__paragraph">
            {{ paragraph }}
          </text>
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import { formatTime } from '@/utils/format';
import { ApiError } from '@/api/types';
import { getOaNotice, markOaNoticeRead, type OaNoticeDetail } from '@/api/oa';

const id = ref('');
const state = ref<'loading' | 'ready' | 'error'>('loading');
const errorText = ref('加载失败');
const item = ref<OaNoticeDetail | null>(null);

const NOTICE_TYPE_TEXT: Record<string, string> = {
  announcement: '公告',
  notice: '通知',
};

const paragraphs = computed(() =>
  (item.value?.content || '').split('\n').map((line) => line.trim()).filter(Boolean)
);

async function loadDetail(): Promise<void> {
  state.value = 'loading';
  try {
    item.value = await getOaNotice(id.value);
    state.value = 'ready';
    // 打开详情即标已读；失败不影响展示
    void markOaNoticeRead(id.value).catch(() => undefined);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      uni.redirectTo({ url: '/pages/error/404' });
      return;
    }
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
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
.notice {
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
    font-size: 36rpx;
    font-weight: $hui-font-weight-semibold;
    line-height: 52rpx;
    color: $hui-text-color;
  }
}

.content {
  padding: $hui-spacing-base;
  margin-top: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__paragraph {
    display: block;
    margin-bottom: $hui-spacing-sm;
    font-size: $hui-font-size-md;
    line-height: 48rpx;
    color: $hui-text-color;
    word-break: break-all;

    &:last-child {
      margin-bottom: 0;
    }
  }
}
</style>
