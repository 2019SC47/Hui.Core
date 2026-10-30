<template>
  <view class="extract">
    <view class="entry">
      <view class="entry__box">
        <input
          v-model="pasted"
          class="entry__input"
          type="text"
          confirm-type="search"
          placeholder="粘贴分享链接或提取码"
          placeholder-class="entry__placeholder"
          @confirm="submit"
        />
        <view
          class="entry__button"
          :class="{ 'entry__button--off': !pasted.trim() }"
          hover-class="hui-press"
          @tap="submit"
        >
          提取
        </view>
      </view>
      <text class="entry__hint">提取分享不需要登录；链接失效或被撤销时，这里会直接给出服务端的失效提示。</text>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="还没有提取码"
      empty-hint="粘贴分享人给你的链接或提取码后点「提取」"
      @retry="load"
    >
      <view v-if="share" class="card">
        <view class="root">
          <view class="root__icon">
            <view class="hui-icon is-md" :class="rootIcon" />
          </view>
          <view class="root__main">
            <text class="root__name hui-ellipsis">{{ share.root.name }}</text>
            <view class="root__tags">
              <text class="hui-chip is-pill">{{ rootIsFolder ? '分享目录' : formatBytes(share.root.fileSize) }}</text>
              <text class="hui-chip is-pill root__tag">{{ expireText }}</text>
            </view>
          </view>
        </view>

        <scroll-view v-if="rootIsFolder && trail.length > 1" class="crumb" scroll-x>
          <view
            v-for="(node, index) in trail"
            :key="node.id"
            class="crumb__item"
            :class="{ 'is-on': index === trail.length - 1 }"
            hover-class="hui-press"
            @tap="goToDepth(index)"
          >
            <text class="crumb__text hui-ellipsis">{{ index === 0 ? '分享目录' : node.name }}</text>
          </view>
        </scroll-view>

        <view v-if="rootIsFolder" class="list">
          <view v-for="entry in rows" :key="entry.id" class="row" hover-class="hui-press" @tap="open(entry)">
            <view class="row__icon">
              <view class="hui-icon is-md" :class="iconClassOf(entry)" />
            </view>
            <view class="row__main">
              <text class="row__name hui-ellipsis">{{ entry.name }}</text>
              <view class="row__tags">
                <text class="hui-chip is-pill">{{ isFolder(entry) ? '目录' : formatBytes(entry.fileSize) }}</text>
                <text class="hui-chip is-pill row__tag">{{ formatTime(entry.updatedAt || entry.createdAt) }}</text>
              </view>
            </view>
            <text class="row__op">{{ isFolder(entry) ? '' : downloadingId === entry.id ? '下载中…' : '下载' }}</text>
          </view>
          <text v-if="!rows.length" class="list__empty">该目录下没有内容</text>
        </view>

        <view
          v-else
          class="save"
          :class="{ 'save--busy': Boolean(downloadingId) }"
          hover-class="hui-press-dark"
          @tap="download(share.root)"
        >
          {{ downloadingId ? '下载中…' : '下载文件' }}
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import {
  DISK_ENTRY_TYPE,
  downloadPublicEntry,
  getPublicShare,
  type DiskEntry,
  type PublicDiskShare,
} from '@/api/disk';
import { extractShareToken } from '@/utils/disk-share';
import { formatBytes, formatTime, timeUntil } from '@/utils/format';
import { showToast } from '@/utils/ui';

const pasted = ref('');
const token = ref('');
const share = ref<PublicDiskShare | null>(null);
const state = ref<'loading' | 'ready' | 'empty' | 'error'>('empty');
const errorText = ref('分享读取失败');
/** 目录下钻栈：第 0 项是分享根，用于面包屑与逐层返回。 */
const trail = ref<DiskEntry[]>([]);
const downloadingId = ref('');

const rootIsFolder = computed(() => share.value?.root.entryType === DISK_ENTRY_TYPE.folder);
const rows = computed(() => (rootIsFolder.value ? (share.value?.entries ?? []) : []));
const rootIcon = computed(() => (rootIsFolder.value ? 'hui-icon--folder' : iconClassOf(share.value!.root)));
const expired = computed(() => {
  const expiresAt = share.value?.expiresAt;
  if (!expiresAt) {
    return false;
  }

  const expiresTime = Date.parse(expiresAt);

  return Number.isFinite(expiresTime) && expiresTime <= Date.now();
});
const expireText = computed(() => {
  const expiresAt = share.value?.expiresAt;
  if (!expiresAt) {
    return '长期有效';
  }

  return expired.value ? '已过期' : `${timeUntil(expiresAt)}失效`;
});

function isFolder(entry: DiskEntry): boolean {
  return entry.entryType === DISK_ENTRY_TYPE.folder;
}

function iconClassOf(entry: DiskEntry): string {
  if (isFolder(entry)) {
    return 'hui-icon--folder';
  }

  const kind = (entry.contentType ?? entry.name).toLowerCase();

  if (kind.includes('image') || /\.(png|jpe?g|gif|webp|bmp)$/.test(kind)) {
    return 'hui-icon--image';
  }

  if (kind.includes('video') || /\.(mp4|mov|mkv|avi|webm)$/.test(kind)) {
    return 'hui-icon--video';
  }

  if (kind.includes('audio') || /\.(mp3|m4a|wav|flac|aac)$/.test(kind)) {
    return 'hui-icon--audio';
  }

  return 'hui-icon--doc';
}

/** 提取码切换、重复提取或钻取返回时，只有最后一次请求能写界面。 */
let loadTicket = 0;

async function requestShare(
  parentId: string | undefined,
  apply: (result: PublicDiskShare) => void,
  onFailure: () => void
): Promise<void> {
  const ticket = ++loadTicket;
  state.value = 'loading';
  try {
    const result = await getPublicShare(token.value, parentId);
    if (ticket !== loadTicket) {
      return;
    }

    apply(result);
    state.value = 'ready';
  } catch (error) {
    if (ticket !== loadTicket) {
      return;
    }

    // 失效、被撤销、目录越界的文案由 Core 给出，直接落到错误态而不是换成笼统提示。
    errorText.value = error instanceof Error && error.message ? error.message : '分享读取失败';
    share.value = null;
    onFailure();
    state.value = 'error';
  }
}

async function load(): Promise<void> {
  if (!token.value) {
    share.value = null;
    trail.value = [];
    state.value = 'empty';

    return;
  }

  await requestShare(
    undefined,
    (result) => {
      share.value = result;
      trail.value = result.root.entryType === DISK_ENTRY_TYPE.folder ? [result.root] : [];
    },
    () => {
      trail.value = [];
    }
  );
}

/** 过期后不再发浏览/下载请求，避免把服务端 403 当成普通网络失败。 */
function blockIfExpired(): boolean {
  if (!expired.value) {
    return false;
  }

  showToast('分享已过期，文件不再允许下载');

  return true;
}

function submit(): void {
  const parsed = extractShareToken(pasted.value);

  if (!parsed) {
    showToast('请输入分享链接或提取码');

    return;
  }

  pasted.value = '';

  if (parsed === token.value) {
    void load();

    return;
  }

  token.value = parsed;
  void load();
}

async function openFolder(entry: DiskEntry): Promise<void> {
  if (state.value === 'loading' || blockIfExpired()) {
    return;
  }

  await requestShare(
    entry.id,
    (result) => {
      share.value = result;
      trail.value = [...trail.value, entry];
    },
    () => undefined
  );
}

/** 面包屑回退：depth 0 是分享根（不带 parentId），其后是各级目录本身。 */
async function goToDepth(depth: number): Promise<void> {
  if (state.value === 'loading' || depth < 0 || depth >= trail.value.length || blockIfExpired()) {
    return;
  }

  const node = trail.value[depth];

  await requestShare(
    depth === 0 ? undefined : node.id,
    (result) => {
      share.value = result;
      trail.value = trail.value.slice(0, depth + 1);
    },
    () => undefined
  );
}

function open(entry: DiskEntry): void {
  if (blockIfExpired()) {
    return;
  }

  if (isFolder(entry)) {
    void openFolder(entry);

    return;
  }

  void download(entry);
}

/** H5 拿到的是 blob 地址交给浏览器下载；小程序用系统文档预览。 */
function openDownloaded(entry: DiskEntry, filePath: string): void {
  // #ifdef H5
  const link = document.createElement('a');
  link.href = filePath;
  link.download = entry.name;
  link.click();
  // #endif

  // #ifndef H5
  uni.openDocument({
    filePath,
    showMenu: true,
    fail: () => {
      // 临时文件不会持久化，不能提示已保存，否则用户会误以为文件已落到本地
      showToast('当前离线文件仅临时缓存，且该平台不支持预览此类型');
    },
  });
  // #endif
}

async function download(entry: DiskEntry): Promise<void> {
  if (downloadingId.value || blockIfExpired()) {
    return;
  }

  downloadingId.value = entry.id;
  try {
    openDownloaded(entry, await downloadPublicEntry(entry));
  } catch (error) {
    showToast(error instanceof Error && error.message ? error.message : '下载失败');
  } finally {
    downloadingId.value = '';
  }
}

onLoad((query) => {
  token.value = String(query?.token ?? '').toLowerCase();
  void load();
});
</script>

<style lang="scss" scoped>
.extract {
  min-height: 100vh;
  padding-bottom: $hui-spacing-xxl;
  background: $hui-bg-color-page;
}

.entry {
  padding: $hui-spacing-sm $hui-gap-page-x 0;

  &__box {
    display: flex;
    align-items: center;
    padding: 0 $hui-spacing-base;
    background: $hui-bg-color;
    border: $hui-hairline;
    border-radius: $hui-radius-lg;
  }

  &__input {
    flex: 1;
    min-width: 0;
    height: $hui-tap-height;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__placeholder {
    font-size: $hui-font-size-base;
    color: $hui-text-color-placeholder;
  }

  &__button {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    min-width: 128rpx;
    height: 60rpx;
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: #ffffff;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;

    &--off {
      opacity: 0.5;
    }
  }

  &__hint {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }
}

.card {
  margin: $hui-spacing-sm $hui-gap-page-x 0;
  overflow: hidden;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;
}

.root {
  display: flex;
  align-items: center;
  padding: $hui-spacing-base;
  border-bottom: $hui-hairline;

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

  &__tags {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-xs;
  }

  &__tag {
    margin-left: $hui-spacing-xs;
  }
}

.crumb {
  display: flex;
  white-space: nowrap;
  padding: $hui-spacing-xs $hui-spacing-sm;
  background: $hui-bg-color-subtle;
  border-bottom: $hui-hairline;

  &__item {
    display: flex;
    align-items: center;
    max-width: 320rpx;
    height: 52rpx;
    padding: 0 $hui-spacing-xs;

    &.is-on .crumb__text {
      font-weight: $hui-font-weight-medium;
      color: $hui-text-color;
    }
  }

  &__text {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.list {
  &__empty {
    display: block;
    padding: 80rpx $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
    text-align: center;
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
    justify-content: flex-end;
    flex-shrink: 0;
    height: $hui-tap-height;
    padding-left: $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary;
  }
}

.save {
  display: flex;
  align-items: center;
  justify-content: center;
  height: calc(#{$hui-tap-height} + #{$hui-spacing-xs});
  font-size: $hui-font-size-base;
  color: #ffffff;
  background: $hui-color-primary;

  &--busy {
    opacity: 0.6;
  }
}
</style>
