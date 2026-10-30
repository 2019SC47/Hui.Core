<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Delete, Document, Folder, FolderAdd, Headset, Picture, Search, Upload } from '@element-plus/icons-vue';
import type { DesktopDownloadInput, DesktopDownloadProgress, DesktopDownloadResult } from '@shared/bridge';

import * as diskApi from '@/api/modules/disk';
import { absoluteUrl } from '@/config/runtime';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import {
  cancelDownload,
  downloadFile,
  isDesktop,
  onFileDownloadFinished,
  onFileDownloadProgress,
} from '@/platform/desktop';
import { useAppStore } from '@/stores/app';
import { useAuthStore } from '@/stores/auth';
import { DISK_ENTRY_FOLDER, type DiskEntryDto, type DiskShareDto } from '@/types/disk';
import { formatBytes, formatDateTime } from '@/utils/format';

/** 网盘：目录浏览、上传下载、重命名 / 移动 / 分享 / 删除、回收站与用量，全部走 Core /v1/disk */

type TabKey = 'files' | 'recycle' | 'shares';
type TransferStatus = '进行中' | '已完成' | '已取消' | '失败';

interface TransferItem {
  id: string;
  name: string;
  direction: '上传' | '下载';
  status: TransferStatus;
  percent: number;
  error: string;
  receivedBytes: number;
  totalBytes: number;
}

const TABS: { key: TabKey; label: string }[] = [
  { key: 'files', label: '我的文件' },
  { key: 'recycle', label: '回收站' },
  { key: 'shares', label: '我的分享' },
];

const EXPIRE_OPTIONS = [
  { label: '1 小时', value: 1 },
  { label: '1 天', value: 24 },
  { label: '7 天', value: 168 },
  { label: '永久有效', value: null },
];

const app = useAppStore();
const auth = useAuthStore();

const tab = ref<TabKey>('files');
const loading = ref(false);
const error = ref('');
const entries = ref<DiskEntryDto[]>([]);
const recycle = ref<DiskEntryDto[]>([]);
const shares = ref<DiskShareDto[]>([]);
const usage = ref<{ fileCount: number; totalBytes: number; quotaBytes: number } | null>(null);

/** 目录栈：空数组表示根目录 */
const pathStack = ref<{ id: string; name: string }[]>([]);
const keywordInput = ref('');
const keyword = ref('');
const uploading = ref(false);

/** 传输队列：上传走 axios 进度/取消，下载走主进程下载管理器回推 */
const transfers = ref<TransferItem[]>([]);
const transferPanelOpen = ref(false);
const uploadAborts = new Map<string, AbortController>();
/** 下载请求按传输标识留存，失败或取消后用同一标识重新发起，主进程仍能对上进度回调 */
const downloadRequests = new Map<string, DesktopDownloadInput>();
const runningTransfers = computed(() => transfers.value.filter((item) => item.status === '进行中').length);

const fileInputRef = ref<HTMLInputElement | null>(null);

const moveTarget = ref<{ id: string; name: string } | null>(null);
const moveDialogVisible = ref(false);
const moveParentId = ref<string | null>(null);

const shareTarget = ref<DiskEntryDto | null>(null);
const shareDialogVisible = ref(false);
const shareExpireHours = ref<number | null>(24);

const currentParentId = computed(() =>
  pathStack.value.length ? pathStack.value[pathStack.value.length - 1].id : null,
);
const folderOptions = computed(() => entries.value.filter((item) => item.entryType === DISK_ENTRY_FOLDER));
const usagePercent = computed(() => {
  if (!usage.value || usage.value.quotaBytes <= 0) {
    return 0;
  }
  return Math.min(100, Math.round((usage.value.totalBytes / usage.value.quotaBytes) * 100));
});

function isFolder(entry: DiskEntryDto): boolean {
  return entry.entryType === DISK_ENTRY_FOLDER;
}

function entryIcon(entry: DiskEntryDto) {
  if (isFolder(entry)) {
    return Folder;
  }
  const name = entry.name.toLowerCase();
  if (/\.(png|jpe?g|gif|webp|bmp|svg)$/.test(name)) return Picture;
  if (/\.(mp4|mkv|webm|mov|avi|flv)$/.test(name)) return Picture;
  if (/\.(mp3|wav|flac|ogg|m4a)$/.test(name)) return Headset;
  return Document;
}

function entrySize(entry: DiskEntryDto): string {
  if (isFolder(entry)) {
    return '-';
  }
  return entry.fileSize === null ? '-' : formatBytes(entry.fileSize);
}

async function loadFiles() {
  loading.value = true;
  error.value = '';
  try {
    if (keyword.value) {
      const page = await diskApi.searchEntries({
        pageIndex: 1,
        pageSize: 100,
        keyword: keyword.value,
      });
      entries.value = page.items;
    } else {
      entries.value = await diskApi.getEntries(currentParentId.value);
    }
  } catch {
    error.value = '网盘加载失败，请检查 Core 服务后重试';
  } finally {
    loading.value = false;
  }
}

async function loadRecycle() {
  loading.value = true;
  error.value = '';
  try {
    recycle.value = await diskApi.getRecycleBin();
  } catch {
    error.value = '回收站加载失败';
  } finally {
    loading.value = false;
  }
}

async function loadShares() {
  loading.value = true;
  error.value = '';
  try {
    shares.value = await diskApi.getShares();
  } catch {
    error.value = '分享列表加载失败';
  } finally {
    loading.value = false;
  }
}

async function loadUsage() {
  try {
    usage.value = await diskApi.getUsage();
  } catch {
    usage.value = null;
  }
}

async function switchTab(next: TabKey) {
  if (tab.value === next) return;
  tab.value = next;
  if (next === 'files') await loadFiles();
  if (next === 'recycle') await loadRecycle();
  if (next === 'shares') await loadShares();
}

function search() {
  keyword.value = keywordInput.value.trim();
  void loadFiles();
}

function enterFolder(entry: DiskEntryDto) {
  pathStack.value = [...pathStack.value, { id: entry.id, name: entry.name }];
  keyword.value = '';
  keywordInput.value = '';
  void loadFiles();
}

function gotoDepth(index: number) {
  pathStack.value = pathStack.value.slice(0, index);
  void loadFiles();
}

async function createFolder() {
  try {
    const { value } = await ElMessageBox.prompt('请输入文件夹名称', '新建文件夹', {
      inputPlaceholder: '例如：项目资料',
      inputValidator: (input: string) => (input.trim() ? true : '名称不能为空'),
    });
    await diskApi.createFolder({ parentId: currentParentId.value, name: value.trim() });
    ElMessage.success('文件夹已创建');
    await loadFiles();
    void loadUsage();
  } catch {
    // 取消或校验失败不提示
  }
}

function pickFiles() {
  fileInputRef.value?.click();
}

function newTransferId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(16).slice(2, 10)}`;
}

/** 同向同名且仍在传输中的视为重复，防重提交 */
function activeTransfer(direction: TransferItem['direction'], name: string): TransferItem | undefined {
  return transfers.value.find(
    (item) => item.direction === direction && item.name === name && item.status === '进行中',
  );
}

function enqueueTransfer(direction: TransferItem['direction'], name: string): TransferItem | null {
  if (activeTransfer(direction, name)) {
    ElMessage.info(`「${name}」正在${direction}中`);
    return null;
  }
  const item = reactive<TransferItem>({
    id: newTransferId(),
    name,
    direction,
    status: '进行中',
    percent: 0,
    error: '',
    receivedBytes: 0,
    totalBytes: 0,
  });
  transfers.value.unshift(item);
  transferPanelOpen.value = true;
  return item;
}

/** 失败原因优先取服务端文案，其次退回状态码描述 */
function failureReason(error: unknown, fallback: string): string {
  const response = (error as { response?: { status?: number; data?: { msg?: string } } }).response;
  if (response?.data?.msg) {
    return response.data.msg;
  }
  return response?.status ? `${fallback}（HTTP ${response.status}）` : fallback;
}

function progressStatus(item: TransferItem): 'success' | 'exception' | undefined {
  if (item.status === '失败') return 'exception';
  if (item.status === '已完成') return 'success';
  return undefined;
}

function cancelTransfer(item: TransferItem) {
  if (item.direction === '上传') {
    uploadAborts.get(item.id)?.abort();
    return;
  }
  void cancelDownload(item.id);
}

/** 留存过请求的下载才能重发，上传的 File 对象不进队列 */
function retryableTransfer(item: TransferItem): boolean {
  return (
    item.direction === '下载' &&
    (item.status === '失败' || item.status === '已取消') &&
    downloadRequests.has(item.id)
  );
}

/** 沿用同一传输标识重发，主进程按标识回推，进度条与结果仍对得上这一行 */
function retryTransfer(item: TransferItem) {
  const request = downloadRequests.get(item.id);
  if (!request) {
    return;
  }
  item.status = '进行中';
  item.percent = 0;
  item.error = '';
  void downloadFile(request);
}

function clearFinishedTransfers() {
  transfers.value
    .filter((item) => item.status !== '进行中')
    .forEach((item) => downloadRequests.delete(item.id));
  transfers.value = transfers.value.filter((item) => item.status === '进行中');
}

function handleDownloadProgress(progress: DesktopDownloadProgress) {
  const item = transfers.value.find((entry) => entry.id === progress.id);
  if (!item) {
    return;
  }
  item.receivedBytes = progress.receivedBytes;
  item.totalBytes = progress.totalBytes;
  if (progress.totalBytes > 0) {
    item.percent = Math.min(100, Math.round((progress.receivedBytes / progress.totalBytes) * 100));
  }
}

function handleDownloadFinished(result: DesktopDownloadResult) {
  if (!result.id) {
    // 非传输队列发起的下载（页面直链等）只保留完成提示
    if (result.status === 'completed') {
      ElMessage.success(`已下载到 ${result.path}`);
    }
    return;
  }
  const item = transfers.value.find((entry) => entry.id === result.id);
  if (!item) {
    return;
  }
  if (result.status === 'completed') {
    item.percent = 100;
    item.status = '已完成';
    ElMessage.success(`已下载到 ${result.path}`);
    return;
  }
  if (result.status === 'cancelled') {
    item.status = '已取消';
    return;
  }
  item.status = '失败';
  item.error = result.reason || '下载中断';
}

async function onFilesPicked(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = '';
  if (!files.length) {
    return;
  }
  uploading.value = true;
  let failed = 0;
  for (const file of files) {
    const item = enqueueTransfer('上传', file.name);
    if (!item) {
      continue;
    }
    const controller = new AbortController();
    uploadAborts.set(item.id, controller);
    try {
      await diskApi.uploadFile(file, currentParentId.value, {
        signal: controller.signal,
        onProgress: (percent) => {
          item.percent = percent;
        },
      });
      item.percent = 100;
      item.status = '已完成';
    } catch (error) {
      if (controller.signal.aborted) {
        item.status = '已取消';
      } else {
        item.status = '失败';
        item.error = failureReason(error, '上传失败');
        failed += 1;
      }
    } finally {
      uploadAborts.delete(item.id);
    }
  }
  uploading.value = false;
  if (failed) {
    ElMessage.warning(`${failed} 个文件上传失败`);
  }
  await loadFiles();
  void loadUsage();
}

/** 网盘下载需要鉴权，交给主进程下载管理器带 Bearer 头拉取并回推进度 */
function downloadEntry(entry: DiskEntryDto) {
  if (!entry.contentUrl) {
    return;
  }
  const url = absoluteUrl(entry.contentUrl);
  const headers: Record<string, string> = auth.token ? { Authorization: `Bearer ${auth.token}` } : {};
  if (!isDesktop) {
    // 浏览器调试态没有下载管理器，退化为直接打开链接
    void downloadFile({ id: '', url, headers, fileName: entry.name });
    ElMessage.info('已开始下载');
    return;
  }
  const item = enqueueTransfer('下载', entry.name);
  if (!item) {
    return;
  }
  if (entry.fileSize !== null) {
    item.totalBytes = entry.fileSize;
  }
  const request: DesktopDownloadInput = {
    id: item.id,
    url,
    headers,
    fileName: entry.name,
    // 服务端为上传文件计算过 SHA-256（fileHash），交给主进程在完成时校验内容
    expectedSha256: entry.fileHash ?? undefined,
  };
  downloadRequests.set(item.id, request);
  void downloadFile(request);
}

async function renameEntry(entry: DiskEntryDto) {
  try {
    const { value } = await ElMessageBox.prompt('请输入新名称', '重命名', {
      inputValue: entry.name,
      inputValidator: (input: string) => (input.trim() ? true : '名称不能为空'),
    });
    await diskApi.renameEntry(entry.id, { name: value.trim() });
    await loadFiles();
  } catch {
    // 取消不提示
  }
}

function openMoveDialog(entry: DiskEntryDto) {
  moveTarget.value = { id: entry.id, name: entry.name };
  moveParentId.value = currentParentId.value;
  moveDialogVisible.value = true;
}

async function confirmMove() {
  if (!moveTarget.value) return;
  await diskApi.moveEntry(moveTarget.value.id, { parentId: moveParentId.value });
  moveDialogVisible.value = false;
  moveTarget.value = null;
  ElMessage.success('已移动');
  await loadFiles();
}

function openShareDialog(entry: DiskEntryDto) {
  shareTarget.value = entry;
  shareExpireHours.value = 24;
  shareDialogVisible.value = true;
}

async function confirmShare() {
  if (!shareTarget.value) return;
  const share = await diskApi.createShare({
    entryId: shareTarget.value.id,
    expireHours: shareExpireHours.value,
  });
  shareDialogVisible.value = false;
  shareTarget.value = null;
  try {
    await navigator.clipboard.writeText(absoluteUrl(share.shareUrl));
    ElMessage.success('分享链接已复制');
  } catch {
    ElMessage.success(`分享链接：${absoluteUrl(share.shareUrl)}`);
  }
  await loadShares();
}

async function copyShare(share: DiskShareDto) {
  try {
    await navigator.clipboard.writeText(absoluteUrl(share.shareUrl));
    ElMessage.success('分享链接已复制');
  } catch {
    ElMessage.warning('复制失败，请手动复制');
  }
}

async function revokeShare(share: DiskShareDto) {
  try {
    await ElMessageBox.confirm(`撤销后「${share.shareUrl}」将失效，确认撤销？`, '撤销分享', {
      type: 'warning',
      confirmButtonText: '撤销',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  await diskApi.revokeShare(share.id);
  ElMessage.success('已撤销');
  await loadShares();
}

async function removeEntry(entry: DiskEntryDto) {
  try {
    await ElMessageBox.confirm(
      isFolder(entry) ? '文件夹及其内容会一并移入回收站，确认删除？' : `「${entry.name}」将移入回收站，确认删除？`,
      '删除',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' },
    );
  } catch {
    return;
  }
  await diskApi.deleteEntry(entry.id);
  ElMessage.success('已移入回收站');
  await loadFiles();
  void loadUsage();
}

async function restoreEntry(entry: DiskEntryDto) {
  await diskApi.restoreEntry(entry.id);
  ElMessage.success('已恢复');
  await loadRecycle();
}

async function purgeEntry(entry: DiskEntryDto) {
  try {
    await ElMessageBox.confirm('彻底删除后无法恢复，确认删除？', '彻底删除', {
      type: 'warning',
      confirmButtonText: '彻底删除',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  await diskApi.permanentlyDeleteEntry(entry.id);
  ElMessage.success('已彻底删除');
  await loadRecycle();
}

async function purgeAll() {
  try {
    await ElMessageBox.confirm('回收站将清空，确认执行？', '清空回收站', {
      type: 'warning',
      confirmButtonText: '清空',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  await diskApi.emptyRecycleBin();
  ElMessage.success('回收站已清空');
  await loadRecycle();
}

let disposeProgress: () => void = () => {};
let disposeFinished: () => void = () => {};

onMounted(async () => {
  await loadFiles();
  void loadUsage();
  disposeProgress = onFileDownloadProgress(handleDownloadProgress);
  disposeFinished = onFileDownloadFinished(handleDownloadFinished);
});

onBeforeUnmount(() => {
  disposeProgress();
  disposeFinished();
});
</script>

<template>
  <div class="disk-page">
    <div class="inner">
      <header class="head">
        <div>
          <h2 class="page-title">网盘</h2>
          <p class="page-subtitle">云端文件与分享，下载走系统下载管理器</p>
        </div>
        <div class="head-actions">
          <el-button v-if="transfers.length" size="small" @click="transferPanelOpen = !transferPanelOpen">
            传输列表{{ runningTransfers ? `（${runningTransfers}）` : '' }}
          </el-button>
          <el-button
            v-if="tab === 'files'"
            type="primary"
            size="small"
            :icon="FolderAdd"
            @click="createFolder"
          >
            新建文件夹
          </el-button>
          <el-button
            v-if="tab === 'files'"
            size="small"
            :icon="Upload"
            :loading="uploading"
            @click="pickFiles"
          >
            上传文件
          </el-button>
          <el-button v-if="tab === 'recycle'" size="small" :icon="Delete" @click="purgeAll">
            清空回收站
          </el-button>
        </div>
      </header>

      <section v-if="usage" class="usage-card">
        <div class="usage-text">
          <span class="num">{{ formatBytes(usage.totalBytes) }}</span>
          <span class="sep">/</span>
          <span>{{ formatBytes(usage.quotaBytes) }}</span>
          <span class="count">{{ usage.fileCount }} 个文件</span>
        </div>
        <el-progress :percentage="usagePercent" :stroke-width="6" :show-text="false" />
      </section>

      <section v-if="transferPanelOpen && transfers.length" class="queue-card">
        <header class="queue-head">
          <span class="queue-title">传输列表（{{ transfers.length }}）</span>
          <button type="button" class="op" @click="clearFinishedTransfers">清除已结束</button>
        </header>
        <div v-for="item in transfers" :key="item.id" class="queue-row">
          <div class="queue-info">
            <span class="queue-name ellipsis-1">{{ item.direction }} · {{ item.name }}</span>
            <span class="queue-state" :class="{ danger: item.status === '失败' }">
              {{ item.status }}
              <template v-if="item.status === '进行中'"> {{ item.percent }}%</template>
              <template v-if="item.error">：{{ item.error }}</template>
            </span>
          </div>
          <el-progress
            class="queue-bar"
            :percentage="item.percent"
            :stroke-width="4"
            :show-text="false"
            :status="progressStatus(item)"
          />
          <button v-if="item.status === '进行中'" type="button" class="op" @click="cancelTransfer(item)">
            取消
          </button>
          <button v-else-if="retryableTransfer(item)" type="button" class="op" @click="retryTransfer(item)">
            重试下载
          </button>
        </div>
      </section>

      <div class="tab-bar">
        <button
          v-for="item in TABS"
          :key="item.key"
          type="button"
          class="tab-btn"
          :class="{ active: tab === item.key }"
          @click="switchTab(item.key)"
        >
          {{ item.label }}
        </button>
        <span class="spacer" />
        <el-input
          v-if="tab === 'files'"
          v-model="keywordInput"
          class="search"
          size="small"
          placeholder="搜索文件..."
          :prefix-icon="Search"
          clearable
          @keyup.enter="search"
          @clear="search"
        />
      </div>

      <nav v-if="tab === 'files' && !keyword" class="breadcrumb">
        <a @click="gotoDepth(0)">全部文件</a>
        <template v-for="(node, index) in pathStack" :key="node.id">
          <span class="sep">/</span>
          <a v-if="index < pathStack.length - 1" @click="gotoDepth(index + 1)">{{ node.name }}</a>
          <span v-else class="current">{{ node.name }}</span>
        </template>
      </nav>
      <p v-else-if="tab === 'files'" class="search-hint">
        搜索「{{ keyword }}」的结果（{{ entries.length }} 项）
      </p>

      <StateLoading v-if="loading" :rows="6" />
      <StateError v-else-if="error" :description="error" @retry="switchTab(tab)" />

      <template v-else-if="tab === 'files'">
        <StateEmpty v-if="!entries.length" :description="keyword ? '没有匹配的文件' : '这个文件夹还是空的'" />
        <div v-else class="entry-list">
          <div v-for="entry in entries" :key="entry.id" class="entry-row">
            <button
              type="button"
              class="entry-main"
              @click="isFolder(entry) ? enterFolder(entry) : downloadEntry(entry)"
            >
              <el-icon class="entry-icon"><component :is="entryIcon(entry)" /></el-icon>
              <span class="entry-name ellipsis-1">{{ entry.name }}</span>
            </button>
            <span class="entry-size num">{{ entrySize(entry) }}</span>
            <span class="entry-time">{{ formatDateTime(entry.createdAt) }}</span>
            <div class="entry-ops">
              <template v-if="!isFolder(entry)">
                <button type="button" class="op" @click="downloadEntry(entry)">下载</button>
                <button type="button" class="op" @click="openShareDialog(entry)">分享</button>
              </template>
              <button type="button" class="op" @click="renameEntry(entry)">重命名</button>
              <button type="button" class="op" @click="openMoveDialog(entry)">移动</button>
              <button type="button" class="op danger" @click="removeEntry(entry)">删除</button>
            </div>
          </div>
        </div>
      </template>

      <template v-else-if="tab === 'recycle'">
        <StateEmpty v-if="!recycle.length" description="回收站是空的" />
        <div v-else class="entry-list">
          <div v-for="entry in recycle" :key="entry.id" class="entry-row">
            <div class="entry-main static">
              <el-icon class="entry-icon"><component :is="entryIcon(entry)" /></el-icon>
              <span class="entry-name ellipsis-1">{{ entry.name }}</span>
            </div>
            <span class="entry-size num">{{ entrySize(entry) }}</span>
            <span class="entry-time">{{ formatDateTime(entry.deletedAt ?? entry.createdAt) }}</span>
            <div class="entry-ops">
              <button type="button" class="op" @click="restoreEntry(entry)">恢复</button>
              <button type="button" class="op danger" @click="purgeEntry(entry)">彻底删除</button>
            </div>
          </div>
        </div>
      </template>

      <template v-else>
        <StateEmpty v-if="!shares.length" description="还没有创建分享链接" />
        <div v-else class="entry-list">
          <div v-for="share in shares" :key="share.id" class="entry-row">
            <div class="entry-main static">
              <el-icon class="entry-icon"><Document /></el-icon>
              <span class="entry-name ellipsis-1">{{ share.entryName }}</span>
            </div>
            <span class="entry-share ellipsis-1">{{ share.shareUrl }}</span>
            <span class="entry-time">
              {{ share.expiresAt ? `过期 ${formatDateTime(share.expiresAt)}` : '永久有效' }}
            </span>
            <div class="entry-ops">
              <button type="button" class="op" @click="copyShare(share)">复制链接</button>
              <button type="button" class="op danger" @click="revokeShare(share)">撤销</button>
            </div>
          </div>
        </div>
      </template>

      <p class="download-hint">
        下载目录：{{ app.downloadDir || '未设置（每次下载会弹出保存对话框，可在设置页指定）' }}
      </p>
    </div>

    <input ref="fileInputRef" type="file" multiple hidden @change="onFilesPicked" />

    <el-dialog v-model="moveDialogVisible" title="移动到" width="420px">
      <p class="dialog-hint">将「{{ moveTarget?.name }}」移动到：</p>
      <el-select v-model="moveParentId" class="dialog-select" placeholder="选择目标文件夹">
        <el-option label="全部文件（根目录）" :value="null" />
        <el-option
          v-for="folder in folderOptions"
          :key="folder.id"
          :label="folder.name"
          :value="folder.id"
          :disabled="folder.id === moveTarget?.id"
        />
      </el-select>
      <template #footer>
        <el-button @click="moveDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="confirmMove">移动</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="shareDialogVisible" title="创建分享" width="420px">
      <p class="dialog-hint">为「{{ shareTarget?.name }}」创建分享链接</p>
      <el-select v-model="shareExpireHours" class="dialog-select" placeholder="有效期">
        <el-option
          v-for="option in EXPIRE_OPTIONS"
          :key="option.label"
          :label="option.label"
          :value="option.value"
        />
      </el-select>
      <template #footer>
        <el-button @click="shareDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="confirmShare">创建并复制链接</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.disk-page {
  height: 100%;
  overflow: auto;
  background: var(--bg-app);
}

.inner {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 1080px;
  margin: 0 auto;
  padding: 20px 24px 32px;
}

.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.head-actions {
  display: flex;
  gap: 8px;
}

.usage-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px;
  border: 1px solid var(--border-line);
  border-radius: 12px;
  background: var(--bg-panel);
}

.usage-text {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 12px;
  color: var(--text-secondary);
}

.usage-text .count {
  margin-left: auto;
}

.queue-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 16px;
  border: 1px solid var(--border-line);
  border-radius: 12px;
  background: var(--bg-panel);
}

.queue-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.queue-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
}

.queue-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 160px auto;
  align-items: center;
  gap: 12px;
}

.queue-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.queue-name {
  font-size: 13px;
  color: var(--text-primary);
}

.queue-state {
  font-size: 11px;
  color: var(--text-secondary);
}

.queue-state.danger {
  color: var(--el-color-danger);
}

.queue-bar {
  flex: none;
}

.tab-bar {
  display: flex;
  align-items: center;
  gap: 8px;
}
.tab-btn {
  padding: 5px 14px;
  border-radius: 16px;
  border: 1px solid var(--border-line);
  background: var(--bg-panel);
  color: var(--text-secondary);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.tab-btn.active {
  background: var(--el-color-primary);
  border-color: var(--el-color-primary);
  color: #fff;
}

.spacer {
  flex: 1;
}

.search {
  width: 220px;
  flex: none;
}

.breadcrumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 13px;
  color: var(--text-secondary);
}

.breadcrumb a {
  cursor: pointer;
  color: var(--text-secondary);
  transition: color 0.15s ease;
}

.breadcrumb a:hover {
  color: var(--el-color-primary);
}

.breadcrumb .sep {
  opacity: 0.5;
}

.breadcrumb .current {
  color: var(--text-primary);
  font-weight: 500;
}

.search-hint {
  margin: 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.entry-list {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border-line);
  border-radius: 12px;
  background: var(--bg-panel);
  overflow: hidden;
}

.entry-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--border-subtle);
  transition: background 0.15s ease;
}

.entry-row:last-child {
  border-bottom: none;
}

.entry-row:hover {
  background: var(--bg-hover);
}

.entry-main {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--text-primary);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.entry-main.static {
  cursor: default;
}

.entry-icon {
  flex: none;
  font-size: 17px;
  color: var(--el-color-primary);
}

.entry-name {
  min-width: 0;
}

.entry-size,
.entry-time {
  flex: none;
  width: 92px;
  font-size: 12px;
  color: var(--text-secondary);
}

.entry-time {
  width: 128px;
}

.entry-share {
  flex: none;
  width: 200px;
  font-size: 11px;
  color: var(--text-secondary);
}

.entry-ops {
  display: flex;
  gap: 8px;
  flex: none;
}

.op {
  padding: 0;
  border: none;
  background: transparent;
  font-size: 12px;
  color: var(--text-secondary);
  cursor: pointer;
  transition: color 0.15s ease;
}

.op:hover {
  color: var(--el-color-primary);
}

.op.danger:hover {
  color: var(--el-color-danger);
}

.num {
  font-variant-numeric: tabular-nums;
}

.download-hint {
  margin: 0;
  font-size: 11px;
  color: var(--text-placeholder);
}

.dialog-hint {
  margin: 0 0 10px;
  font-size: 13px;
  color: var(--text-regular);
}

.dialog-select {
  width: 100%;
}
</style>
