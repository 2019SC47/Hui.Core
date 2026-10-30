<template>
  <view class="recycle">
    <view class="recycle__note">
      <view class="hui-icon is-xs recycle__note-icon hui-icon--trash" />
      <text class="recycle__note-text">
        删除的条目先进回收站，还原会回到原来所在的目录；删除目录会连同目录内条目一起还原。
      </text>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="回收站是空的"
      empty-hint="在网盘列表里删除条目后，会出现在这里"
      @retry="loadAll"
    >
      <view class="recycle__head">
        <text class="recycle__count">{{ list.length }} 个条目</text>
        <view class="recycle__clear" hover-class="hui-press" @tap="empty">
          <view class="hui-glyph is-xs recycle__clear-icon icon-shanchu" />
          <text class="recycle__clear-text">{{ clearingRecycle ? '清空中…' : '清空回收站' }}</text>
        </view>
      </view>

      <view class="recycle__list">
        <view v-for="entry in list" :key="entry.id" class="row">
          <view class="row__icon">
            <view class="hui-icon is-md" :class="entry.entryType === DISK_ENTRY_TYPE.folder ? 'hui-icon--folder' : 'hui-icon--doc'" />
          </view>
          <view class="row__main">
            <text class="row__name hui-ellipsis">{{ entry.name }}</text>
            <view class="row__tags">
              <text class="hui-chip is-pill">{{ entry.entryType === DISK_ENTRY_TYPE.folder ? '目录' : formatBytes(entry.fileSize) }}</text>
              <text class="hui-chip is-pill row__tag">删除于 {{ timeAgo(entry.deletedAt) }}</text>
            </view>
          </view>
          <view class="row__op" hover-class="hui-press" @tap="restore(entry)">
            {{ acting?.id === entry.id && acting.kind === 'restore' ? '还原中…' : '还原' }}
          </view>
          <view class="row__op row__op--danger" hover-class="hui-press" @tap="destroy(entry)">
            {{ acting?.id === entry.id && acting.kind === 'destroy' ? '删除中…' : '彻底删除' }}
          </view>
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import {
  DISK_ENTRY_TYPE,
  emptyRecycleBin,
  listRecycleBin,
  permanentlyDeleteEntry,
  restoreEntry,
  type DiskEntry,
} from '@/api/disk';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { formatBytes, timeAgo } from '@/utils/format';
import { showConfirm, showToast, toastError } from '@/utils/ui';

const list = ref<DiskEntry[]>([]);
const state = ref<'loading' | 'ready' | 'empty' | 'error'>('loading');
const errorText = ref('加载失败');
/** 行级在途标记：同一行同时只允许一个写操作，还原与彻底删除互不占用对方的按钮。 */
const acting = ref<{ id: string; kind: 'restore' | 'destroy' } | null>(null);
const clearingRecycle = ref(false);

let loadTicket = 0;

async function loadAll(): Promise<void> {
  const ticket = ++loadTicket;
  state.value = 'loading';
  try {
    const rows = await listRecycleBin();
    if (ticket !== loadTicket) {
      return;
    }

    list.value = rows;
    state.value = rows.length ? 'ready' : 'empty';
  } catch (error) {
    if (ticket !== loadTicket) {
      return;
    }

    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

function dropEntry(id: string): void {
  list.value = list.value.filter((item) => item.id !== id);
  if (!list.value.length) {
    state.value = 'empty';
  }
}

async function restore(entry: DiskEntry): Promise<void> {
  if (acting.value || clearingRecycle.value) {
    return;
  }

  acting.value = { id: entry.id, kind: 'restore' };
  try {
    await restoreEntry(entry.id);
    showToast('已还原', 'success');
    dropEntry(entry.id);
  } catch (error) {
    toastError(error, '还原失败');
  } finally {
    acting.value = null;
  }
}

async function destroy(entry: DiskEntry): Promise<void> {
  if (acting.value || clearingRecycle.value) {
    return;
  }

  // 锁先占住确认框：连点不能在多个确认框里各提交一次。
  acting.value = { id: entry.id, kind: 'destroy' };
  const accepted = await showConfirm(`「${entry.name}」将从网盘彻底删除，无法恢复。`, '彻底删除');
  if (!accepted) {
    acting.value = null;
    return;
  }

  try {
    await permanentlyDeleteEntry(entry.id);
    showToast('已删除', 'success');
    dropEntry(entry.id);
  } catch (error) {
    toastError(error, '删除失败');
  } finally {
    acting.value = null;
  }
}

async function empty(): Promise<void> {
  if (clearingRecycle.value || acting.value || !list.value.length) {
    return;
  }

  clearingRecycle.value = true;
  const accepted = await showConfirm(`回收站里的 ${list.value.length} 个条目会全部彻底删除，无法恢复。`, '清空回收站');
  if (!accepted) {
    clearingRecycle.value = false;
    return;
  }

  try {
    await emptyRecycleBin();
    showToast('已清空', 'success');
    list.value = [];
    state.value = 'empty';
  } catch (error) {
    toastError(error, '清空失败');
  } finally {
    clearingRecycle.value = false;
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
.recycle {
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
    margin-top: 4rpx;
    margin-right: $hui-spacing-xs;
  }

  &__note-text {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-color-primary-text;
  }

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: $hui-spacing-base $hui-gap-page-x 0;
  }

  &__count {
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__clear {
    display: flex;
    align-items: center;
    height: $hui-tap-height;
    padding: 0 $hui-spacing-xs;
  }

  &__clear-icon {
    margin-right: 6rpx;
    color: $hui-color-danger;
  }

  &__clear-text {
    font-size: $hui-font-size-sm;
    color: $hui-color-danger;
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

  &__icon {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 72rpx;
    height: 72rpx;
    background: $hui-bg-color-subtle;
    border-radius: $hui-radius-base;
  }

  &__main {
    flex: 1;
    min-width: 0;
    margin-left: $hui-spacing-sm;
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

  &__tag {
    margin-left: $hui-spacing-xs;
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
