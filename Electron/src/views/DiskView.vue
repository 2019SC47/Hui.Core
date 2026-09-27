<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Delete, Document, Folder, FolderAdd, Headset, Picture, Search, Upload } from '@element-plus/icons-vue';

import * as diskApi from '@/api/modules/disk';
import { absoluteUrl } from '@/config/runtime';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { downloadFile, onFileDownloaded } from '@/platform/desktop';
import { useAppStore } from '@/stores/app';
import { useAuthStore } from '@/stores/auth';
import { DISK_ENTRY_FOLDER, type DiskEntryDto, type DiskShareDto } from '@/types/disk';
import { formatBytes, formatDateTime } from '@/utils/format';

/** 网盘：目录浏览、上传下载、重命名 / 移动 / 分享 / 删除、回收站与用量，全部走 Core /v1/disk */

type TabKey = 'files' | 'recycle' | 'shares';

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
    try {
      await diskApi.uploadFile(file, currentParentId.value);
    } catch {
      failed += 1;
    }
  }
  uploading.value = false;
  ElMessage[failed ? 'warning' : 'success'](
    failed ? `${failed} 个文件上传失败` : `已上传 ${files.length} 个文件`,
  );
  await loadFiles();
  void loadUsage();
}

/** 网盘下载需要鉴权，交给主进程下载管理器带 Bearer 头拉取 */
function downloadEntry(entry: DiskEntryDto) {
  if (!entry.contentUrl) {
    return;
  }
  void downloadFile({
    url: absoluteUrl(entry.contentUrl),
    headers: auth.token ? { Authorization: `Bearer ${auth.token}` } : {},
  });
  ElMessage.info('已开始下载');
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

let disposeDownloaded: () => void = () => {};

onMounted(async () => {
  await loadFiles();
  void loadUsage();
  disposeDownloaded = onFileDownloaded((path) => {
    ElMessage.success(`已下载到 ${path}`);
  });
});

onBeforeUnmount(() => disposeDownloaded());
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
