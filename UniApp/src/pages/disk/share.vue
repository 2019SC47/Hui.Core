<template>
  <view class="share">
    <view class="target">
      <view class="target__icon">
        <view class="hui-icon is-md" :class="targetIcon" />
      </view>
      <view class="target__main">
        <text class="target__name hui-ellipsis">{{ entryName || '所选条目' }}</text>
        <text class="target__hint">对方拿到提取码后在「分享提取」里粘贴即可，不需要登录；过期或取消后立即失效。</text>
      </view>
    </view>

    <view class="block">
      <text class="block__title">有效期</text>
      <view class="chips">
        <view
          v-for="option in DISK_SHARE_EXPIRE_OPTIONS"
          :key="option.hours"
          class="chips__item"
          :class="{ 'is-on': option.hours === expireHours }"
          hover-class="hui-press"
          @tap="expireHours = option.hours"
        >
          {{ option.label }}
        </view>
      </view>
    </view>

    <view v-if="created" class="result">
      <text class="result__title">提取码已生成</text>
      <text class="result__code" @tap="copy">{{ created.token }}</text>
      <view class="result__foot">
        <text class="result__hint">{{ expireHint }}</text>
      </view>
    </view>

    <view class="foot">
      <view
        class="foot__submit"
        :class="{ 'foot__submit--busy': submitting }"
        hover-class="hui-press-dark"
        @tap="submit"
      >
        {{ submitting ? '生成中…' : created ? '重新生成' : '生成提取码' }}
      </view>
      <view v-if="created" class="foot__ghost" hover-class="hui-press" @tap="copy">复制提取码</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onShareAppMessage } from '@dcloudio/uni-app';
import { DISK_ENTRY_TYPE, DISK_SHARE_EXPIRE_OPTIONS, createShare, type DiskEntryType, type DiskShare } from '@/api/disk';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { formatTime } from '@/utils/format';
import { showToast, toastError } from '@/utils/ui';

const entryId = ref('');
const entryName = ref('');
const entryType = ref<DiskEntryType>(DISK_ENTRY_TYPE.file);
const expireHours = ref<number>(DISK_SHARE_EXPIRE_OPTIONS[1].hours);
const created = ref<DiskShare | null>(null);
const submitting = ref(false);

const targetIcon = computed(() => (entryType.value === DISK_ENTRY_TYPE.folder ? 'hui-icon--folder' : 'hui-icon--doc'));

function isExpired(): boolean {
  const expiresAt = created.value?.expiresAt;
  if (!expiresAt) {
    return false;
  }

  const expiresTime = Date.parse(expiresAt);

  return Number.isFinite(expiresTime) && expiresTime <= Date.now();
}

const expireHint = computed(() => {
  if (!created.value) {
    return '';
  }

  if (isExpired()) {
    return '该提取码已过期，请重新生成';
  }

  return created.value.expiresAt
    ? `${formatTime(created.value.expiresAt)} 之后失效`
    : '该链接长期有效，可随时在「我的分享」里取消';
});

async function submit(): Promise<void> {
  if (submitting.value) {
    return;
  }

  submitting.value = true;
  try {
    created.value = await createShare(entryId.value, expireHours.value);
    showToast('已生成', 'success');
  } catch (error) {
    toastError(error, '生成失败');
  } finally {
    submitting.value = false;
  }
}

function copy(): void {
  if (!created.value) {
    return;
  }

  if (isExpired()) {
    showToast('提取码已过期，请重新生成');
    return;
  }

  uni.setClipboardData({
    data: created.value.token,
    success: () => showToast('提取码已复制', 'success'),
    fail: () => showToast('复制失败，请长按提取码手动复制'),
  });
}

/** 小程序内直接把提取页作为分享卡片发出去，好友点开即带 token 进入提取页。 */
onShareAppMessage(() => {
  const token = created.value && !isExpired() ? created.value.token : undefined;

  return {
    title: entryName.value ? `分享给你：${entryName.value}` : '网盘文件分享',
    path: token ? `/pages/disk/share-extract?token=${token}` : '/pages/disk/share-extract',
  };
});

onLoad((query) => {
  entryId.value = String(query?.entryId ?? '');
  entryName.value = query?.name ? decodeURIComponent(String(query.name)) : '';
  entryType.value = query?.entryType === DISK_ENTRY_TYPE.folder ? DISK_ENTRY_TYPE.folder : DISK_ENTRY_TYPE.file;

  if (!requireLogin() || !currentUserId()) {
    return;
  }

  if (!entryId.value) {
    showToast('缺少要分享的条目');
  }
});
</script>

<style lang="scss" scoped>
.share {
  min-height: 100vh;
  padding: $hui-spacing-sm $hui-gap-page-x 240rpx;
  background: $hui-bg-color-page;
}

.target {
  display: flex;
  align-items: center;
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;

  &__icon {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 80rpx;
    height: 80rpx;
    background: $hui-bg-color-subtle;
    border-radius: $hui-radius-base;
  }

  &__main {
    flex: 1;
    min-width: 0;
    margin-left: $hui-spacing-sm;
  }

  &__name {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__hint {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }
}

.block {
  margin-top: $hui-spacing-sm;
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;

  &__title {
    display: block;
    margin-bottom: $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }
}

.chips {
  display: flex;
  flex-wrap: wrap;

  &__item {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    margin: 0 $hui-spacing-sm $hui-spacing-xs 0;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;
    background: $hui-bg-color-subtle;
    border-radius: $hui-radius-pill;

    &.is-on {
      color: $hui-text-color-inverse;
      background: $hui-color-primary;
    }
  }
}

.result {
  margin-top: $hui-spacing-sm;
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;

  &__title {
    display: block;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__code {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    line-height: $hui-line-height-loose;
    color: $hui-color-primary-text;
    word-break: break-all;
    user-select: text;
  }

  &__foot {
    margin-top: $hui-spacing-sm;
  }

  &__hint {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.foot {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  padding: $hui-spacing-sm $hui-gap-page-x;
  padding-bottom: calc(#{$hui-spacing-sm} + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  box-shadow: $hui-shadow-bar;

  &__submit {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;

    &--busy {
      background: $hui-color-primary-dark;
    }
  }

  &__ghost {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    margin-left: $hui-spacing-sm;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-base;
    color: $hui-color-primary-text;
    border: $hui-hairline;
    border-radius: $hui-radius-pill;
  }
}
</style>
