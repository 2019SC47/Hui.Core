<template>
  <view class="shares">
    <view class="shares__note">
      <view class="hui-glyph is-xs shares__note-icon icon-fenxiang" />
      <text class="shares__note-text">
        分享链接不需要登录即可打开，只能看到被分享的这个条目；到期或取消后立即失效。
      </text>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="还没有分享"
      empty-hint="在网盘列表里点条目的「更多」，选「生成分享链接」"
      @retry="loadAll"
    >
      <view class="shares__list">
        <view v-for="share in list" :key="share.id" class="row">
          <view class="row__main">
            <text class="row__name hui-ellipsis">{{ share.entryName }}</text>
            <view class="row__tags">
              <text class="hui-chip is-pill">{{ share.entryType === DISK_ENTRY_TYPE.folder ? '目录' : '文件' }}</text>
              <text class="hui-chip is-pill" :class="{ 'row__tag--expired': isExpired(share) }">
                {{ expireText(share) }}
              </text>
            </view>
          </view>
          <view class="row__op" hover-class="hui-press" @tap="copy(share)">复制链接</view>
          <view class="row__op row__op--danger" hover-class="hui-press" @tap="revoke(share)">取消</view>
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { DISK_ENTRY_TYPE, listShares, revokeShare, type DiskShare } from '@/api/disk';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { formatTime, timeUntil, toFileUrl } from '@/utils/format';
import { showConfirm, showToast, toastError } from '@/utils/ui';

const list = ref<DiskShare[]>([]);
const state = ref<'loading' | 'ready' | 'empty' | 'error'>('loading');
const errorText = ref('加载失败');
const busy = ref(false);

function isExpired(share: DiskShare): boolean {
  return Boolean(share.expiresAt && Date.parse(share.expiresAt) < Date.now());
}

function expireText(share: DiskShare): string {
  if (!share.expiresAt) {
    return '长期有效';
  }

  return isExpired(share) ? `已于 ${formatTime(share.expiresAt)} 过期` : `${timeUntil(share.expiresAt)}到期`;
}

async function loadAll(): Promise<void> {
  state.value = 'loading';
  try {
    const rows = await listShares();
    list.value = rows;
    state.value = rows.length ? 'ready' : 'empty';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

function copy(share: DiskShare): void {
  uni.setClipboardData({
    data: toFileUrl(share.shareUrl),
    success: () => showToast('链接已复制', 'success'),
    fail: () => showToast('复制失败，请长按链接手动复制'),
  });
}

async function revoke(share: DiskShare): Promise<void> {
  const accepted = await showConfirm(`取消后「${share.entryName}」的链接立即失效，条目本身不受影响。`, '取消分享');
  if (!accepted || busy.value) {
    return;
  }

  busy.value = true;
  try {
    await revokeShare(share.id);
    showToast('已取消', 'success');
    await loadAll();
  } catch (error) {
    toastError(error, '取消失败');
  } finally {
    busy.value = false;
  }
}

let loaded = false;

onShow(() => {
  if (!loaded) {
    loaded = true;
    if (!requireLogin()) {
      return;
    }
  }

  if (currentUserId()) {
    void loadAll();
  }
});
</script>

<style lang="scss" scoped>
.shares {
  min-height: 100vh;
  padding-bottom: $hui-spacing-xxl;
  background: $hui-bg-color-page;

  &__note {
    display: flex;
    align-items: flex-start;
    padding: $hui-spacing-sm $hui-gap-page-x;
    background: $hui-color-primary-light;
  }

  &__note-icon {
    flex-shrink: 0;
    margin-top: 6rpx;
    margin-right: $hui-spacing-xs;
    color: $hui-color-primary-text;
  }

  &__note-text {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-color-primary-text;
  }

  &__list {
    margin: $hui-spacing-sm $hui-gap-page-x 0;
    background: $hui-bg-color;
    border: $hui-hairline;
    border-radius: $hui-radius-lg;
    overflow: hidden;
  }
}

.row {
  display: flex;
  align-items: center;
  min-height: calc(#{$hui-tap-height} + #{$hui-spacing-sm});
  padding: $hui-spacing-sm $hui-spacing-base;
  border-bottom: $hui-hairline;

  &:last-child {
    border-bottom: none;
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__name {
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__tags {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-xs;
  }

  &__tag--expired {
    color: $hui-color-danger;
    background: $hui-color-danger-light;
  }

  &__op {
    display: flex;
    align-items: center;
    height: $hui-tap-height;
    flex-shrink: 0;
    padding: 0 $hui-spacing-xs 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;

    &--danger {
      color: $hui-color-danger;
    }
  }
}
</style>
