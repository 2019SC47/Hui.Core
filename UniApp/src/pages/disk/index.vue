<template>
  <view class="disk">
    <view class="band">
      <view class="band__head">
        <view class="band__title">
          <text class="band__title-text">{{ usage ? formatBytes(usage.totalBytes) : '—' }}</text>
          <text class="band__title-sub">/ {{ usage ? formatBytes(usage.quotaBytes) : '—' }}</text>
        </view>
        <view class="band__ops">
          <view class="band__op" hover-class="hui-press" @tap="openRecycle">
            <view class="hui-icon is-sm band__op-icon hui-icon--trash" />
            <text class="band__op-text">回收站</text>
          </view>
          <view class="band__op" hover-class="hui-press" @tap="openShares">
            <view class="hui-glyph is-sm band__op-icon icon-fenxiang" />
            <text class="band__op-text">我的分享</text>
          </view>
        </view>
      </view>
      <view class="band__bar">
        <view class="band__bar-fill" :style="{ width: usedPercent }" />
      </view>
      <text class="band__hint">
        {{ usage ? `${usage.fileCount} 个文件 · 剩余 ${formatBytes(usage.remainingBytes)}` : usageFailed ? '容量信息暂不可用' : '容量信息加载中' }}
      </text>
    </view>

    <view v-if="parentId" class="up" hover-class="hui-press" @tap="goUp">
      <view class="hui-icon is-sm up__icon hui-icon--back" />
      <text class="up__text">返回上级目录</text>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="这个目录还是空的"
      empty-hint="点右下角 + 上传文件或新建目录"
      @retry="loadAll"
    >
      <view class="list">
        <view v-for="entry in entries" :key="entry.id" class="row" hover-class="hui-press" @tap="open(entry)">
          <view class="row__icon">
            <view class="hui-icon is-md" :class="iconClassOf(entry)" />
          </view>
          <view class="row__main">
            <text class="row__name hui-ellipsis">{{ entry.name }}</text>
            <view class="row__tags">
              <text class="hui-chip is-pill">{{ isFolder(entry) ? '目录' : formatBytes(entry.fileSize) }}</text>
              <text class="hui-chip is-pill row__tag">{{ timeAgo(entry.createdAt) }}</text>
            </view>
          </view>
          <view class="row__more" hover-class="hui-press" @tap.stop="actionEntry = entry">
            <view class="hui-glyph is-sm icon-gengduo" />
          </view>
        </view>
      </view>

      <view v-if="loadingMore" class="page-hint">加载中…</view>
      <view v-else-if="finished && entries.length" class="page-hint">没有更多了</view>
    </state-block>

    <view class="fab" hover-class="hui-press-dark" @tap="createOpen = true">
      <view class="hui-icon is-md is-inverse hui-icon--plus" />
    </view>

    <view v-if="createOpen || actionEntry || moveTarget" class="sheet">
      <view class="sheet__scrim" @tap="closeSheets" />
      <view class="sheet__panel">
        <template v-if="createOpen">
          <text class="sheet__title">{{ folderName || '网盘根目录' }}</text>
          <view class="sheet__item" hover-class="hui-press" @tap="pickAndUpload">
            <view class="hui-icon sheet__item-icon hui-icon--upload" />
            <text class="sheet__item-text">上传文件</text>
          </view>
          <view class="sheet__item" hover-class="hui-press" @tap="createNewFolder">
            <view class="hui-icon sheet__item-icon hui-icon--folder" />
            <text class="sheet__item-text">新建目录</text>
          </view>
        </template>

        <template v-else-if="actionEntry">
          <text class="sheet__title hui-ellipsis">{{ actionEntry.name }}</text>
          <view v-if="!isFolder(actionEntry)" class="sheet__item" hover-class="hui-press" @tap="download(actionEntry)">
            <view class="hui-icon sheet__item-icon hui-icon--download" />
            <text class="sheet__item-text">{{ downloadingId === actionEntry.id ? '下载中…' : '下载' }}</text>
          </view>
          <view class="sheet__item" hover-class="hui-press" @tap="rename(actionEntry)">
            <view class="hui-icon sheet__item-icon hui-icon--edit" />
            <text class="sheet__item-text">重命名</text>
          </view>
          <view class="sheet__item" hover-class="hui-press" @tap="startMove(actionEntry)">
            <view class="hui-glyph sheet__item-icon icon-jianqiewenjian" />
            <text class="sheet__item-text">移动到</text>
          </view>
          <view class="sheet__item" hover-class="hui-press" @tap="share(actionEntry)">
            <view class="hui-glyph sheet__item-icon icon-fenxiang" />
            <text class="sheet__item-text">生成提取码</text>
          </view>
          <view class="sheet__item is-danger" hover-class="hui-press" @tap="remove(actionEntry)">
            <view class="hui-glyph sheet__item-icon icon-shanchu" />
            <text class="sheet__item-text">删除</text>
          </view>
        </template>

        <template v-else-if="moveTarget">
          <text class="sheet__title">把「{{ moveTarget.name }}」移到：{{ moveFolderName }}</text>
          <view class="list is-inset">
            <view v-if="movePath.length" class="row" hover-class="hui-press" @tap="moveUpLevel">
              <view class="row__icon">
                <view class="hui-icon is-md hui-icon--back" />
              </view>
              <view class="row__main">
                <text class="row__name">返回上级</text>
              </view>
            </view>
            <view
              v-for="folder in moveFolders"
              :key="folder.id"
              class="row"
              hover-class="hui-press"
              @tap="enterMoveFolder(folder)"
            >
              <view class="row__icon">
                <view class="hui-icon is-md hui-icon--folder" />
              </view>
              <view class="row__main">
                <text class="row__name hui-ellipsis">{{ folder.name }}</text>
              </view>
              <view class="hui-icon is-sm row__chevron hui-icon--chevron-right" />
            </view>
            <view v-if="moveLoading" class="row">
              <view class="row__main">
                <text class="row__name">加载中…</text>
              </view>
            </view>
            <view v-else-if="moveHasMore" class="row" hover-class="hui-press" @tap="loadMoreMoveFolders">
              <view class="row__main">
                <text class="row__name">该目录还有内容，继续加载</text>
              </view>
            </view>
            <view v-else-if="!moveFolders.length" class="row">
              <view class="row__main">
                <text class="row__name">当前目录下没有可移入的子目录</text>
              </view>
            </view>
          </view>
          <view class="sheet__foot">
            <view class="sheet__ghost" hover-class="hui-press" @tap="closeSheets">取消</view>
            <view
              class="sheet__submit"
              :class="{ 'sheet__submit--busy': submitting }"
              hover-class="hui-press-dark"
              @tap="confirmMove"
            >
              {{ submitting ? '移动中…' : '移到此处' }}
            </view>
          </view>
        </template>

        <view v-if="!moveTarget" class="sheet__cancel" hover-class="hui-press" @tap="closeSheets">取消</view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onReachBottom, onShow } from '@dcloudio/uni-app';
import {
  DISK_ENTRY_TYPE,
  DISK_NAME_MAX_LENGTH,
  createFolder,
  deleteEntry,
  downloadEntry,
  getUsage,
  moveEntry,
  pageEntries,
  renameEntry,
  uploadDiskFile,
  type DiskEntry,
  type DiskUsage,
} from '@/api/disk';
import { PAGE_SIZE } from '@/config';
import { chooseFiles, type PickedFile } from '@/platform';
import { usePagedList } from '@/composables/use-paged-list';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { formatBytes, timeAgo } from '@/utils/format';
import { navigateTo } from '@/utils/navigate';
import { hideLoading, promptText, showConfirm, showLoading, showToast, toastError } from '@/utils/ui';

const parentId = ref('');
const folderName = ref('');
const usage = ref<DiskUsage | null>(null);
const usageFailed = ref(false);

/**
 * 主列表走 entries/page 分页端点；子目录是新的页面实例，分页状态天然按目录隔离，
 * 返回上级由上一个实例保留自己已加载的页。
 */
const {
  items: entries,
  state,
  errorText,
  loadingMore,
  finished,
  pageIndex,
  totalCount,
  loadMore,
  replaceItems,
} = usePagedList((pageIndex, pageSize) =>
  pageEntries(pageIndex, pageSize, parentId.value ? { parentId: parentId.value } : undefined)
);

const createOpen = ref(false);
const actionEntry = ref<DiskEntry | null>(null);
const moveTarget = ref<DiskEntry | null>(null);
/** 行级在途标记：同一行同时只允许一个写操作，连点会重复提交。 */
const acting = ref<{ id: string; kind: 'remove' } | null>(null);
const downloadingId = ref('');
/** 移动面板当前所在路径，空数组即根目录。 */
const movePath = ref<Array<{ id: string; name: string }>>([]);
const moveFolders = ref<DiskEntry[]>([]);
const moveLoading = ref(false);
const moveNextIndex = ref(1);
const moveTotalCount = ref(0);
/** totalCount 含文件而展示只留目录，须另记原始已读条数才能判断还有没有下一页。 */
const moveLoadedRaw = ref(0);
const submitting = ref(false);

const MOVE_PAGE_SIZE = 50;
const moveHasMore = computed(() => moveLoadedRaw.value < moveTotalCount.value);
const moveParentId = computed(() => movePath.value[movePath.value.length - 1]?.id ?? '');
const moveFolderName = computed(() => movePath.value[movePath.value.length - 1]?.name ?? '根目录');

const usedPercent = computed(() => {
  const quota = usage.value?.quotaBytes ?? 0;
  if (!quota) {
    return '0%';
  }

  return `${Math.min(100, Math.round(((usage.value?.totalBytes ?? 0) / quota) * 100))}%`;
});

function isFolder(entry: DiskEntry): boolean {
  return entry.entryType === DISK_ENTRY_TYPE.folder;
}

/** 私有文件的地址需要带 Token 的请求，image 组件直接显示不了，所以列表只用类型图标。 */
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

/** 目录、容量与写后刷新共用票号：迟到的请求不能再覆盖后一次加载的结果。 */
let loadTicket = 0;

async function loadEntries(ticket: number, index: number): Promise<void> {
  state.value = 'loading';
  try {
    const page = await pageEntries(index, PAGE_SIZE, parentId.value ? { parentId: parentId.value } : undefined);
    if (ticket !== loadTicket) {
      return;
    }

    replaceItems(page.items);
    totalCount.value = page.totalCount;
    finished.value = page.items.length === 0 || page.items.length >= page.totalCount;
    pageIndex.value = index + 1;
  } catch (error) {
    if (ticket !== loadTicket) {
      return;
    }

    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

async function loadUsage(ticket: number): Promise<void> {
  try {
    const usageDto = await getUsage();
    if (ticket !== loadTicket) {
      return;
    }
    usage.value = usageDto;
  } catch {
    // 容量信息拉不到不影响文件浏览，顶栏降级为不可用而不是让整页报错。
    if (ticket !== loadTicket) {
      return;
    }
    usage.value = null;
    usageFailed.value = true;
  }
}

/** 重载当前目录：分页回到第一页；重命名 / 移动 / 删除后只刷这一页，不整页乱跳。 */
async function loadAll(): Promise<void> {
  const ticket = ++loadTicket;
  usageFailed.value = false;
  await loadEntries(ticket, 1);
  if (ticket !== loadTicket) {
    return;
  }
  await loadUsage(ticket);
}

function closeSheets(): void {
  createOpen.value = false;
  actionEntry.value = null;
  moveTarget.value = null;
}

function open(entry: DiskEntry): void {
  if (!isFolder(entry)) {
    void download(entry);
    return;
  }

  navigateTo(`/pages/disk/index?parentId=${entry.id}&name=${encodeURIComponent(entry.name)}`);
}

function goUp(): void {
  navigateBackSafely();
}

function openRecycle(): void {
  navigateTo('/pages/disk/recycle');
}

function openShares(): void {
  navigateTo('/pages/disk/shares');
}

function share(entry: DiskEntry): void {
  closeSheets();
  navigateTo(`/pages/disk/share?entryId=${entry.id}&entryType=${entry.entryType}&name=${encodeURIComponent(entry.name)}`);
}

async function pickAndUpload(): Promise<void> {
  let files: PickedFile[];
  try {
    files = await chooseFiles(9);
  } catch (error) {
    toastError(error, '选择文件失败');
    return;
  }

  createOpen.value = false;
  for (let index = 0; index < files.length; index += 1) {
    showLoading(`上传中 ${index + 1}/${files.length}`);
    try {
      await uploadDiskFile(files[index].path, parentId.value || undefined);
    } catch (error) {
      hideLoading();
      toastError(error, '上传失败');
      await loadAll();
      return;
    }
  }

  hideLoading();
  showToast(`已上传 ${files.length} 个文件`, 'success');
  await loadAll();
}

async function createNewFolder(): Promise<void> {
  const name = (await promptText('新建目录', `目录名称，最多 ${DISK_NAME_MAX_LENGTH} 字`))?.trim();
  if (!name) {
    return;
  }

  createOpen.value = false;
  try {
    await createFolder(name, parentId.value || undefined);
    showToast('已创建', 'success');
    await loadAll();
  } catch (error) {
    toastError(error, '创建失败');
  }
}

async function download(entry: DiskEntry): Promise<void> {
  if (downloadingId.value) {
    return;
  }

  downloadingId.value = entry.id;
  showLoading('下载中');
  try {
    const filePath = await downloadEntry(entry);
    hideLoading();
    openDownloaded(entry, filePath);
  } catch (error) {
    hideLoading();
    toastError(error, '下载失败');
  } finally {
    downloadingId.value = '';
  }
}

/** H5 拿到的是 blob 地址，交给浏览器下载；小程序用系统文档预览。 */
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

async function rename(entry: DiskEntry): Promise<void> {
  const name = (await promptText('重命名', `新名称，最多 ${DISK_NAME_MAX_LENGTH} 字`, entry.name))?.trim();
  if (!name) {
    return;
  }

  actionEntry.value = null;
  try {
    await renameEntry(entry.id, name);
    showToast('已重命名', 'success');
    await loadAll();
  } catch (error) {
    toastError(error, '重命名失败');
  }
}

async function startMove(entry: DiskEntry): Promise<void> {
  // 操作面板和移动面板共用一个浮层，不清掉 actionEntry 会一直停在操作列表。
  actionEntry.value = null;
  moveTarget.value = entry;
  movePath.value = [];
  await loadMoveFolders(true);
}

/** 移动选择器的目录、面包屑切换同样只认最后一次请求。 */
let moveTicket = 0;

/** 移动目标选择器同样走分页端点；服务端目录优先返回，逐页过滤掉文件即可。 */
async function loadMoveFolders(reset: boolean): Promise<void> {
  if (!reset && (moveLoading.value || moveLoadedRaw.value >= moveTotalCount.value)) {
    return;
  }

  const ticket = ++moveTicket;
  moveLoading.value = true;
  const pageToLoad = reset ? 1 : moveNextIndex.value;
  try {
    const page = await pageEntries(
      pageToLoad,
      MOVE_PAGE_SIZE,
      moveParentId.value ? { parentId: moveParentId.value } : undefined
    );
    if (ticket !== moveTicket) {
      return;
    }

    // 不能把条目移进自己，服务端同样会拒绝这种请求。
    const folders = page.items.filter(
      (entry) => entry.entryType === DISK_ENTRY_TYPE.folder && entry.id !== moveTarget.value?.id
    );

    moveFolders.value = reset ? folders : [...moveFolders.value, ...folders];
    moveLoadedRaw.value = reset ? page.items.length : moveLoadedRaw.value + page.items.length;
    moveTotalCount.value = page.totalCount;
    moveNextIndex.value = pageToLoad + 1;
  } catch (error) {
    if (ticket !== moveTicket) {
      return;
    }
    toastError(error, '读取目录失败');
  } finally {
    if (ticket === moveTicket) {
      moveLoading.value = false;
    }
  }
}

function loadMoreMoveFolders(): void {
  void loadMoveFolders(false);
}

function enterMoveFolder(folder: DiskEntry): void {
  movePath.value = [...movePath.value, { id: folder.id, name: folder.name }];
  void loadMoveFolders(true);
}

function moveUpLevel(): void {
  movePath.value = movePath.value.slice(0, -1);
  void loadMoveFolders(true);
}

async function confirmMove(): Promise<void> {
  const entry = moveTarget.value;
  if (!entry || submitting.value) {
    return;
  }

  submitting.value = true;
  try {
    await moveEntry(entry.id, moveParentId.value || undefined);
    showToast('已移动', 'success');
    moveTarget.value = null;
    await loadAll();
  } catch (error) {
    toastError(error, '移动失败');
  } finally {
    submitting.value = false;
  }
}

/** 删除成功后先本地摘掉条目；只删空当前页时才回退一页，避免整页跳回第一页。 */
function dropEntry(id: string): boolean {
  entries.value = entries.value.filter((item) => item.id !== id);
  totalCount.value = Math.max(0, totalCount.value - 1);

  if (entries.value.length) {
    state.value = 'ready';
    finished.value = entries.value.length >= totalCount.value;
    return false;
  }

  finished.value = true;
  return true;
}

async function remove(entry: DiskEntry): Promise<void> {
  if (acting.value) {
    return;
  }

  actionEntry.value = null;
  const accepted = await showConfirm(
    isFolder(entry)
      ? `删除「${entry.name}」会把目录内所有条目一起放进回收站，可在回收站整体还原。`
      : `「${entry.name}」会进入回收站，随时可以还原。`,
    '删除'
  );
  if (!accepted) {
    return;
  }

  acting.value = { id: entry.id, kind: 'remove' };
  try {
    await deleteEntry(entry.id);
    showToast('已移入回收站', 'success');

    const ticket = ++loadTicket;
    const pageEmptied = dropEntry(entry.id);
    if (pageEmptied && totalCount.value > 0) {
      const currentPage = Math.max(1, pageIndex.value - 1);
      await loadEntries(ticket, Math.max(1, currentPage - 1));
    } else if (!entries.value.length) {
      state.value = 'empty';
    }

    usageFailed.value = false;
    await loadUsage(ticket);
  } catch (error) {
    toastError(error, '删除失败');
  } finally {
    acting.value = null;
  }
}

function navigateBackSafely(): void {
  const pages = getCurrentPages();
  if (pages.length > 1) {
    uni.navigateBack();
    return;
  }

  uni.reLaunch({ url: '/pages/disk/index' });
}

onLoad((query) => {
  parentId.value = String(query?.parentId ?? '');
  folderName.value = query?.name ? decodeURIComponent(String(query.name)) : '';
  uni.setNavigationBarTitle({ title: folderName.value || '我的网盘' });
});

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

onReachBottom(() => {
  if (currentUserId()) {
    void loadMore();
  }
});
</script>

<style lang="scss" scoped>
.disk {
  min-height: 100vh;
  padding-bottom: 200rpx;
  background: $hui-bg-color-page;
}

.band {
  padding: $hui-spacing-base $hui-gap-page-x $hui-spacing-sm;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__title {
    display: flex;
    align-items: baseline;
    min-width: 0;
  }

  &__title-text {
    font-size: $hui-font-size-xl;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__title-sub {
    margin-left: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__ops {
    display: flex;
    align-items: center;
    flex-shrink: 0;
  }

  &__op {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    padding: 0 $hui-spacing-xs;
  }

  &__op-icon {
    margin-right: 6rpx;
  }

  &__op-text {
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__bar {
    height: 12rpx;
    margin-top: $hui-spacing-sm;
    background: $hui-bg-color-subtle;
    border-radius: $hui-radius-pill;
    overflow: hidden;
  }

  &__bar-fill {
    height: 100%;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;
  }

  &__hint {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.up {
  display: flex;
  align-items: center;
  height: $hui-tap-height;
  padding: 0 $hui-gap-page-x;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;

  &__icon {
    margin-right: $hui-spacing-xs;
  }

  &__text {
    font-size: $hui-font-size-base;
    color: $hui-color-primary-text;
  }
}

.list {
  margin: $hui-spacing-sm $hui-gap-page-x 0;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;
  overflow: hidden;

  &.is-inset {
    max-height: 520rpx;
    margin: 0;
    overflow-y: auto;
  }
}

.page-hint {
  padding: $hui-spacing-sm 0 $hui-spacing-lg;
  font-size: $hui-font-size-xs;
  text-align: center;
  color: $hui-text-color-secondary;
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

  &__more {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: $hui-tap-height;
    height: $hui-tap-height;
    color: $hui-text-color-secondary;
  }

  &__chevron {
    flex-shrink: 0;
    color: $hui-text-color-placeholder;
  }
}

.fab {
  position: fixed;
  right: $hui-gap-page-x;
  bottom: calc(80rpx + env(safe-area-inset-bottom));
  display: flex;
  align-items: center;
  justify-content: center;
  width: 104rpx;
  height: 104rpx;
  color: $hui-text-color-inverse;
  background: $hui-color-primary;
  border-radius: 50%;
  box-shadow: $hui-shadow-fab;
}

.sheet {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  z-index: 60;
  display: flex;
  align-items: flex-end;

  /* 令牌里没有遮罩色，用正文深色 + 透明度压暗背景，不新写字面色值 */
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
    margin-bottom: $hui-spacing-sm;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__item {
    display: flex;
    align-items: center;
    height: $hui-tap-height;
    border-bottom: $hui-hairline;

    &.is-danger {
      color: $hui-color-danger;

      .sheet__item-text {
        color: $hui-color-danger;
      }
    }
  }

  &__item-icon {
    flex-shrink: 0;
    width: 48rpx;
    margin-right: $hui-spacing-sm;
  }

  &__item-text {
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__foot {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    margin-top: $hui-spacing-base;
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

  &__cancel {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;
  }
}
</style>
