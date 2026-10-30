<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox, type UploadRequestOptions } from 'element-plus';
import { Document, Folder } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import Pagination from '@/components/Pagination.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import * as diskApi from '@/api/modules/disk';
import type { DiskEntryDto, DiskShareDto, DiskUsageDto } from '@/types/disk';
import { isShareExpired } from './shareState';

type ViewMode = 'files' | 'recycle' | 'shares';
interface FolderCrumb { id: string | null; name: string }

const router = useRouter();
const mode = ref<ViewMode>('files');
const entries = ref<DiskEntryDto[]>([]);
const shares = ref<DiskShareDto[]>([]);
const usage = ref<DiskUsageDto | null>(null);
const loading = ref(true);
const failed = ref(false);
const actionBusy = ref(false);
const creatingFolder = ref(false);
/** 行级在途标记：同一行同时只允许一个写操作，连点会重复提交 */
const acting = ref<{ id: string; kind: 'share' | 'remove' | 'restore' | 'destroy' | 'rename' | 'move' } | null>(null);
const clearingRecycle = ref(false);
/** 复制链接是异步剪贴板操作，同一时刻只处理一个复制请求 */
const copyingKey = ref<string | null>(null);
const crumbs = ref<FolderCrumb[]>([{ id: null, name: '我的网盘' }]);
const pageIndex = ref(1);
const total = ref(0);
const pageSize = 20;

const currentFolderId = computed(() => crumbs.value[crumbs.value.length - 1]?.id ?? null);

function formatSize(size?: number | null): string {
  if (!size) return '—';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`;
  return `${(size / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

/** 目录、模式切换得比上一次请求快时会留下迟到的响应，用票号丢弃旧结果 */
let loadTicket = 0;

async function refreshFiles(ticket: number) {
  const [list, usageDto] = await Promise.all([
    diskApi.getEntries(currentFolderId.value),
    diskApi.getUsage(),
  ]);
  if (ticket !== loadTicket) return;
  entries.value = list;
  usage.value = usageDto;
  failed.value = false;
}

async function load(index = 1, { silent = false }: { silent?: boolean } = {}) {
  const ticket = ++loadTicket;
  if (!silent) {
    loading.value = true;
    failed.value = false;
  }
  try {
    if (mode.value === 'files') {
      await refreshFiles(ticket);
    } else if (mode.value === 'recycle') {
      const page = await diskApi.getRecycleBinPage({ pageIndex: index, pageSize });
      if (ticket !== loadTicket) return;
      entries.value = page.items;
      total.value = page.totalCount;
      pageIndex.value = index;
      failed.value = false;
    } else if (mode.value === 'shares') {
      const page = await diskApi.getSharesPage({ pageIndex: index, pageSize });
      if (ticket !== loadTicket) return;
      shares.value = page.items;
      total.value = page.totalCount;
      pageIndex.value = index;
      failed.value = false;
    }
  } catch {
    if (ticket === loadTicket && !silent) failed.value = true;
  } finally {
    if (ticket === loadTicket) loading.value = false;
  }
}

/** 写操作后的静默刷新：不切 loading，失败也不能倒推成写操作失败 */
async function refreshAfterWrite() {
  try {
    await load(mode.value === 'files' ? 1 : pageIndex.value, { silent: true });
  } catch {
    // 失败原因由统一拦截器提示，已成功的写操作结果不回滚
  }
}

async function switchMode(value: ViewMode) {
  mode.value = value;
  pageIndex.value = 1;
  total.value = 0;
  await load(1);
}

async function openFolder(entry: DiskEntryDto) {
  if (entry.entryType !== 'folder') return;
  crumbs.value.push({ id: entry.id, name: entry.name });
  await load();
}

async function goCrumb(index: number) {
  crumbs.value = crumbs.value.slice(0, index + 1);
  await load();
}

async function addFolder() {
  if (creatingFolder.value) return;
  creatingFolder.value = true;
  try {
    let name: string;
    try {
      const { value } = await ElMessageBox.prompt('请输入目录名称', '新建目录', {
        inputPattern: /\S+/,
        inputErrorMessage: '目录名称不能为空',
        confirmButtonText: '创建',
        cancelButtonText: '取消',
      });
      name = value.trim();
    } catch {
      return;
    }

    try {
      await diskApi.createFolder(name, currentFolderId.value);
      ElMessage.success('创建成功');
      await refreshAfterWrite();
    } catch {
      // 创建失败由统一拦截器提示
    }
  } finally {
    creatingFolder.value = false;
  }
}

async function upload(options: UploadRequestOptions) {
  if (actionBusy.value) return;
  actionBusy.value = true;
  try {
    await diskApi.uploadFile(options.file, currentFolderId.value);
    options.onSuccess({});
    ElMessage.success('上传成功');
    await refreshAfterWrite();
  } catch (error) {
    options.onError(error as Parameters<typeof options.onError>[0]);
  } finally {
    actionBusy.value = false;
  }
}

async function download(entry: DiskEntryDto) {
  try {
    const blob = await diskApi.downloadFile(entry.id);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = entry.name;
    anchor.click();
    // 立即撤销会让部分浏览器中断尚未开始的下载
    setTimeout(() => URL.revokeObjectURL(url), 0);
  } catch {
    // 失败原因由统一拦截器提示
  }
}

async function remove(entry: DiskEntryDto) {
  if (acting.value) return;
  try {
    await ElMessageBox.confirm(`确定将“${entry.name}”移到回收站吗？`, '删除', { type: 'warning' });
  } catch {
    return;
  }

  acting.value = { id: entry.id, kind: 'remove' };
  try {
    await diskApi.deleteEntry(entry.id);
    ElMessage.success('已移到回收站');
    await refreshAfterWrite();
  } catch {
    // 失败原因由统一拦截器提示
  } finally {
    acting.value = null;
  }
}

async function rename(entry: DiskEntryDto) {
  if (acting.value) return;

  let name: string;
  try {
    const { value } = await ElMessageBox.prompt('请输入新名称', '重命名', {
      inputValue: entry.name,
      inputPattern: /\S+/,
      inputErrorMessage: '名称不能为空',
      confirmButtonText: '确定',
      cancelButtonText: '取消',
    });
    name = value.trim();
  } catch {
    return;
  }
  if (!name || name === entry.name) return;

  acting.value = { id: entry.id, kind: 'rename' };
  try {
    await diskApi.renameEntry(entry.id, name);
    ElMessage.success('已重命名');
    await refreshAfterWrite();
  } catch {
    // 失败原因由统一拦截器提示
  } finally {
    acting.value = null;
  }
}

const moveDialogVisible = ref(false);
const moveTargetEntry = ref<DiskEntryDto | null>(null);
const moveCrumbs = ref<FolderCrumb[]>([{ id: null, name: '我的网盘' }]);
const moveFolders = ref<DiskEntryDto[]>([]);
const moveLoading = ref(false);
const moveError = ref(false);
const moving = ref(false);
const moveSourceFolderId = ref<string | null>(null);
let moveTicket = 0;

const moveFolderId = computed(() => moveCrumbs.value[moveCrumbs.value.length - 1]?.id ?? null);
/** 目标就是文件当前所在目录，或落在待移动文件夹自身内部时，后端会拒绝 */
const moveTargetInvalid = computed(() => {
  const target = moveTargetEntry.value;
  if (!target) return false;
  if (moveFolderId.value === moveSourceFolderId.value) return true;
  return moveCrumbs.value.some((crumb) => crumb.id === target.id);
});

async function loadMoveFolders() {
  const ticket = ++moveTicket;
  moveLoading.value = true;
  moveError.value = false;
  try {
    const list = await diskApi.getEntries(moveFolderId.value);
    if (ticket !== moveTicket) return;
    moveFolders.value = list.filter((item) => item.entryType === 'folder');
  } catch {
    if (ticket === moveTicket) {
      moveError.value = true;
      moveFolders.value = [];
    }
  } finally {
    if (ticket === moveTicket) moveLoading.value = false;
  }
}

function openMove(entry: DiskEntryDto) {
  if (acting.value) return;
  moveTargetEntry.value = entry;
  moveSourceFolderId.value = currentFolderId.value;
  moveCrumbs.value = [{ id: null, name: '我的网盘' }];
  moveFolders.value = [];
  moveDialogVisible.value = true;
  loadMoveFolders();
}

async function enterMoveFolder(folder: DiskEntryDto) {
  moveCrumbs.value.push({ id: folder.id, name: folder.name });
  await loadMoveFolders();
}

async function goMoveCrumb(index: number) {
  moveCrumbs.value = moveCrumbs.value.slice(0, index + 1);
  await loadMoveFolders();
}

async function confirmMove() {
  const target = moveTargetEntry.value;
  if (!target || moving.value || moveTargetInvalid.value) return;
  moving.value = true;
  acting.value = { id: target.id, kind: 'move' };
  try {
    await diskApi.moveEntry(target.id, moveFolderId.value);
    ElMessage.success('已移动');
    moveDialogVisible.value = false;
    await refreshAfterWrite();
  } catch {
    // 失败原因由统一拦截器提示
  } finally {
    moving.value = false;
    acting.value = null;
  }
}

const shareResultDialog = ref(false);
const revokingId = ref<string | null>(null);
const renewingId = ref<string | null>(null);
const activeShareInfo = ref<{
  name: string;
  token: string;
  shareUrl: string;
  expiresAt?: string | null;
} | null>(null);

function toAbsoluteShareUrl(shareUrl: string): string {
  if (shareUrl.startsWith('http')) return shareUrl;
  return `${window.location.origin}${shareUrl.startsWith('/') ? '' : '/'}${shareUrl}`;
}

function showShareResult(name: string, result: DiskShareDto): string {
  const fullUrl = toAbsoluteShareUrl(result.shareUrl);
  activeShareInfo.value = {
    name,
    token: result.token,
    shareUrl: fullUrl,
    expiresAt: result.expiresAt,
  };
  shareResultDialog.value = true;
  return fullUrl;
}

async function writeClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 非安全上下文或用户拒绝剪贴板授权时退回到手动复制
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    textarea.remove();
    return copied;
  } catch {
    return false;
  }
}

async function copyText(text: string, tip: string) {
  if (await writeClipboard(text)) {
    ElMessage.success(tip);
  } else {
    ElMessage.warning('复制失败，请手动选中文本复制');
  }
}

async function copyTextWithLock(key: string, text: string, tip: string) {
  if (copyingKey.value) return;
  copyingKey.value = key;
  try {
    await copyText(text, tip);
  } finally {
    copyingKey.value = null;
  }
}

async function share(entry: DiskEntryDto) {
  if (acting.value) return;
  acting.value = { id: entry.id, kind: 'share' };
  try {
    const result = await diskApi.createShare(entry.id);
    const fullUrl = showShareResult(entry.name, result);
    await copyText(fullUrl, '已生成分享，链接已自动复制');
  } catch {
    // 请求失败由统一拦截器提示，剪贴板失败不再误报为“创建分享失败”
  } finally {
    acting.value = null;
  }
}

async function renewShare(item: DiskShareDto) {
  if (renewingId.value) return;
  renewingId.value = item.id;
  try {
    const result = await diskApi.createShare(item.entryId);
    const fullUrl = showShareResult(result.entryName || item.entryName, result);
    await copyText(fullUrl, '已重新生成分享，链接已复制');
    await refreshAfterWrite();
  } catch {
    // 请求失败由统一拦截器提示
  } finally {
    renewingId.value = null;
  }
}

function shareExpired(item: DiskShareDto): boolean {
  return isShareExpired(item.expiresAt);
}

function shareExpireText(item: DiskShareDto): string {
  return item.expiresAt ? new Date(item.expiresAt).toLocaleString() : '永久';
}

async function copyShareLink(item: DiskShareDto) {
  if (shareExpired(item)) {
    ElMessage.warning('分享已过期，链接已无法访问，请重新分享');
    return;
  }
  await copyTextWithLock(item.id, getFullShareUrl(item), '分享链接已复制');
}

function openSharePage(url: string) {
  window.open(url, '_blank');
}

function getFullShareUrl(item: DiskShareDto): string {
  return toAbsoluteShareUrl(item.shareUrl);
}

async function restore(entry: DiskEntryDto) {
  if (acting.value) return;
  acting.value = { id: entry.id, kind: 'restore' };
  try {
    await diskApi.restoreEntry(entry.id);
    ElMessage.success('已恢复');
    entries.value = entries.value.filter((item) => item.id !== entry.id);
    total.value = Math.max(0, total.value - 1);
    if (!entries.value.length && total.value > 0) {
      await load(Math.max(1, pageIndex.value - 1), { silent: true });
    }
  } catch {
    // 失败保留原记录，原因由统一拦截器提示
  } finally {
    acting.value = null;
  }
}

async function destroy(entry: DiskEntryDto) {
  if (acting.value) return;
  try {
    await ElMessageBox.confirm(`永久删除“${entry.name}”？此操作不可恢复。`, '永久删除', { type: 'warning' });
  } catch {
    return;
  }

  acting.value = { id: entry.id, kind: 'destroy' };
  try {
    await diskApi.permanentlyDelete(entry.id);
    ElMessage.success('已永久删除');
    entries.value = entries.value.filter((item) => item.id !== entry.id);
    total.value = Math.max(0, total.value - 1);
    if (!entries.value.length && total.value > 0) {
      await load(Math.max(1, pageIndex.value - 1), { silent: true });
    }
  } catch {
    // 失败保留原记录，原因由统一拦截器提示
  } finally {
    acting.value = null;
  }
}

async function clearRecycle() {
  if (clearingRecycle.value) return;
  try {
    await ElMessageBox.confirm('确定清空回收站？此操作不可恢复。', '清空回收站', { type: 'warning' });
  } catch {
    return;
  }

  clearingRecycle.value = true;
  try {
    await diskApi.emptyRecycleBin();
    ElMessage.success('回收站已清空');
    await load(1, { silent: true });
  } catch {
    // 失败原因由统一拦截器提示
  } finally {
    clearingRecycle.value = false;
  }
}

async function revoke(item: DiskShareDto) {
  if (revokingId.value) return;
  revokingId.value = item.id;
  try {
    await diskApi.revokeShare(item.id);
    ElMessage.success('分享已取消');
    shares.value = shares.value.filter((share) => share.id !== item.id);
    total.value = Math.max(0, total.value - 1);
    if (!shares.value.length && total.value > 0) {
      await load(Math.max(1, pageIndex.value - 1), { silent: true });
    }
  } catch {
    // 失败时保留原记录，原因由统一拦截器提示
  } finally {
    revokingId.value = null;
  }
}

onMounted(load);
</script>

<template>
  <PageContainer>
    <div class="disk-head">
      <div>
        <h1>网盘</h1>
        <p v-if="usage">{{ usage.fileCount }} 个文件 · {{ formatSize(usage.totalBytes) }}</p>
      </div>
      <div class="disk-modes">
        <el-button :type="mode === 'files' ? 'primary' : 'default'" plain @click="switchMode('files')">文件</el-button>
        <el-button :type="mode === 'recycle' ? 'primary' : 'default'" plain @click="switchMode('recycle')">回收站</el-button>
        <el-button :type="mode === 'shares' ? 'primary' : 'default'" plain @click="switchMode('shares')">我的分享</el-button>
        <el-button plain @click="router.push('/share')">提取分享</el-button>
      </div>
    </div>

    <div v-if="mode === 'files'" class="disk-toolbar">
      <div class="crumbs">
        <button v-for="(item, index) in crumbs" :key="item.id ?? 'root'" type="button" @click="goCrumb(index)">
          {{ item.name }}<span v-if="index < crumbs.length - 1"> / </span>
        </button>
      </div>
      <div class="toolbar-actions">
        <el-button :loading="creatingFolder" @click="addFolder">新建目录</el-button>
        <el-upload :show-file-list="false" :http-request="upload">
          <el-button type="primary" :loading="actionBusy">上传文件</el-button>
        </el-upload>
      </div>
    </div>

    <div v-if="mode === 'recycle'" class="disk-toolbar">
      <span>删除的文件和目录会保留在这里。</span>
      <el-button v-if="entries.length" type="danger" plain :loading="clearingRecycle" @click="clearRecycle">清空回收站</el-button>
    </div>

    <StateLoading v-if="loading" :rows="8" />
    <StateError v-else-if="failed" @retry="load" />

    <template v-else-if="mode !== 'shares'">
      <StateEmpty v-if="!entries.length" :description="mode === 'files' ? '当前目录为空' : '回收站为空'" />
      <div v-else class="disk-table">
        <div class="table-head"><span>名称</span><span>大小</span><span>时间</span><span>操作</span></div>
        <div v-for="entry in entries" :key="entry.id" class="table-row">
          <button type="button" class="entry-name" @click="mode === 'files' && openFolder(entry)">
            <el-icon class="entry-icon" :size="16" :color="entry.entryType === 'folder' ? '#faad14' : '#1890ff'">
              <Folder v-if="entry.entryType === 'folder'" />
              <Document v-else />
            </el-icon>
            {{ entry.name }}
          </button>
          <span>{{ entry.entryType === 'file' ? formatSize(entry.fileSize) : '—' }}</span>
          <span>{{ new Date(entry.deletedAt || entry.updatedAt || entry.createdAt).toLocaleString() }}</span>
          <span class="row-actions">
            <template v-if="mode === 'files'">
              <el-button v-if="entry.entryType === 'file'" link @click="download(entry)">下载</el-button>
              <el-button v-if="entry.entryType === 'file'" link @click="router.push({ path: '/download', query: { sourceId: entry.id } })">加入下载任务</el-button>
              <el-button link :loading="acting?.id === entry.id && acting.kind === 'share'" @click="share(entry)">分享</el-button>
              <el-button link :loading="acting?.id === entry.id && acting.kind === 'rename'" @click="rename(entry)">重命名</el-button>
              <el-button link @click="openMove(entry)">移动</el-button>
              <el-button link type="danger" :loading="acting?.id === entry.id && acting.kind === 'remove'" @click="remove(entry)">删除</el-button>
            </template>
            <template v-else>
              <el-button link :loading="acting?.id === entry.id && acting.kind === 'restore'" @click="restore(entry)">恢复</el-button>
              <el-button link type="danger" :loading="acting?.id === entry.id && acting.kind === 'destroy'" @click="destroy(entry)">永久删除</el-button>
            </template>
          </span>
        </div>
      </div>
      <Pagination v-if="mode === 'recycle' && total > pageSize" :total="total" :page-index="pageIndex" :page-size="pageSize" @change="load" />
    </template>

    <template v-else>
      <StateEmpty v-if="!shares.length" description="还没有分享记录" />
      <div v-else class="disk-table shares-table">
        <div class="table-head"><span>名称</span><span>类型</span><span>过期时间</span><span>操作</span></div>
        <div v-for="item in shares" :key="item.id" class="table-row">
          <span>{{ item.entryName }}</span>
          <span>{{ item.entryType === 'folder' ? '目录' : '文件' }}</span>
          <span class="expire-cell">
            <el-tag v-if="shareExpired(item)" size="small" type="info" effect="light">已过期</el-tag>
            <span>{{ shareExpireText(item) }}</span>
          </span>
          <span class="row-actions">
            <el-button
              link
              type="primary"
              :disabled="shareExpired(item)"
              :loading="copyingKey === item.id"
              @click="copyShareLink(item)"
            >
              复制链接
            </el-button>
            <el-button
              link
              :disabled="shareExpired(item)"
              @click="openSharePage(getFullShareUrl(item))"
            >
              打开
            </el-button>
            <el-button
              v-if="shareExpired(item)"
              link
              type="primary"
              :loading="renewingId === item.id"
              @click="renewShare(item)"
            >
              重新分享
            </el-button>
            <el-button link type="danger" :loading="revokingId === item.id" @click="revoke(item)">
              取消分享
            </el-button>
          </span>
        </div>
      </div>
      <Pagination v-if="total > pageSize" :total="total" :page-index="pageIndex" :page-size="pageSize" @change="load" />
    </template>

    <!-- 移动目标目录 -->
    <el-dialog v-model="moveDialogVisible" title="移动到" width="460px" append-to-body>
      <div class="move-body">
        <p class="move-hint">“{{ moveTargetEntry?.name }}” 移动到：{{ moveCrumbs[moveCrumbs.length - 1]?.name }}</p>
        <div class="crumbs move-crumbs">
          <button v-for="(item, index) in moveCrumbs" :key="item.id ?? 'root'" type="button" @click="goMoveCrumb(index)">
            {{ item.name }}<span v-if="index < moveCrumbs.length - 1"> / </span>
          </button>
        </div>
        <StateLoading v-if="moveLoading" :rows="3" />
        <StateError v-else-if="moveError" @retry="loadMoveFolders" />
        <div v-else class="move-list">
          <p v-if="!moveFolders.length" class="move-empty">该目录下没有子目录</p>
          <button
            v-for="folder in moveFolders"
            :key="folder.id"
            type="button"
            class="move-item"
            @click="enterMoveFolder(folder)"
          >
            <el-icon :size="15" color="#faad14"><Folder /></el-icon>
            <span>{{ folder.name }}</span>
          </button>
        </div>
        <p v-if="moveTargetInvalid" class="move-warn">目标与原位置相同，或位于被移动文件夹内部</p>
      </div>
      <template #footer>
        <el-button @click="moveDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="moving" :disabled="moveTargetInvalid" @click="confirmMove">
          移动到此处
        </el-button>
      </template>
    </el-dialog>

    <!-- 分享成功弹窗 -->
    <el-dialog
      v-model="shareResultDialog"
      title="分享成功"
      width="460px"
      append-to-body
      destroy-on-close
    >
      <div v-if="activeShareInfo" class="share-dialog-body">
        <div class="share-res-title">
          <span class="label">分享资源：</span>
          <span class="name">{{ activeShareInfo.name }}</span>
        </div>

        <div class="share-dialog-field">
          <label>分享链接</label>
          <div class="field-row">
            <el-input :model-value="activeShareInfo.shareUrl" readonly size="default" />
            <el-button
              type="primary"
              plain
              :loading="copyingKey === 'dialog-link'"
              @click="copyTextWithLock('dialog-link', activeShareInfo.shareUrl, '分享链接已复制')"
            >
              复制
            </el-button>
          </div>
        </div>

        <div class="share-dialog-field">
          <label>提取码 (Token)</label>
          <div class="field-row">
            <el-input :model-value="activeShareInfo.token" readonly size="default" />
            <el-button
              plain
              :loading="copyingKey === 'dialog-token'"
              @click="copyTextWithLock('dialog-token', activeShareInfo.token, '提取码已复制')"
            >
              复制
            </el-button>
          </div>
        </div>

        <p class="share-dialog-tip">
          {{ activeShareInfo.expiresAt ? `有效期至 ${new Date(activeShareInfo.expiresAt).toLocaleString()}` : '此链接长期有效' }}
        </p>

        <div class="share-dialog-footer">
          <el-button @click="shareResultDialog = false">关闭</el-button>
          <el-button type="primary" @click="openSharePage(activeShareInfo.shareUrl)">
            打开分享页面
          </el-button>
        </div>
      </div>
    </el-dialog>
  </PageContainer>
</template>

<style scoped>
.disk-head, .disk-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.disk-head { margin-bottom: 16px; }
.disk-head h1 { margin: 0; font-size: 22px; }
.disk-head p { margin: 5px 0 0; color: var(--text-secondary); font-size: 13px; }
.disk-modes, .toolbar-actions { display: flex; align-items: center; gap: 8px; }
.disk-toolbar { min-height: 48px; padding: 8px 12px; border: 1px solid var(--el-border-color-lighter); border-bottom: 0; background: var(--bg-card); }
.crumbs { min-width: 0; overflow: hidden; white-space: nowrap; }
.crumbs button { padding: 0; border: 0; background: transparent; color: var(--el-color-primary); cursor: pointer; }
.disk-table { border: 1px solid var(--el-border-color-lighter); background: var(--bg-card); }
.table-head, .table-row { display: grid; grid-template-columns: minmax(240px, 1fr) 110px 180px 250px; align-items: center; min-height: 46px; padding: 0 14px; column-gap: 12px; }
.shares-table .table-head, .shares-table .table-row { grid-template-columns: minmax(220px, 1fr) 90px 180px 270px; }
.expire-cell { display: flex; align-items: center; gap: 8px; }
.table-head { background: var(--el-fill-color-light); color: var(--text-secondary); font-size: 13px; }
.table-row { border-top: 1px solid var(--el-border-color-lighter); font-size: 14px; }
.entry-name { min-width: 0; overflow: hidden; padding: 0; border: 0; background: transparent; color: var(--text-primary); text-align: left; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
.entry-icon { margin-right: 8px; }
.row-actions { display: flex; align-items: center; gap: 2px; }

.move-body { display: flex; flex-direction: column; gap: 10px; }
.move-hint { margin: 0; font-size: 13px; color: var(--text-secondary); }
.move-crumbs { padding: 6px 10px; border: 1px solid var(--el-border-color-lighter); background: var(--el-fill-color-light); }
.move-list { min-height: 160px; max-height: 260px; overflow-y: auto; border: 1px solid var(--el-border-color-lighter); }
.move-empty { margin: 0; padding: 24px 12px; color: var(--text-secondary); font-size: 13px; text-align: center; }
.move-item { display: flex; align-items: center; gap: 8px; width: 100%; padding: 9px 12px; border: 0; border-bottom: 1px solid var(--el-border-color-lighter); background: transparent; color: var(--text-primary); font-size: 14px; text-align: left; cursor: pointer; }
.move-item:hover { background: var(--el-fill-color-light); }
.move-warn { margin: 0; font-size: 12px; color: var(--el-color-warning); }

.share-dialog-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.share-res-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
}
.share-res-title .label {
  color: var(--text-secondary);
}
.share-res-title .name {
  font-weight: 600;
  color: var(--text-primary);
}
.share-dialog-field label {
  display: block;
  font-size: 12px;
  color: var(--text-secondary);
  margin-bottom: 6px;
}
.field-row {
  display: flex;
  gap: 8px;
}
.share-dialog-tip {
  margin: 0;
  font-size: 12px;
  color: var(--text-secondary);
}
.share-dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 8px;
}

@media (max-width: 900px) {
  .disk-head { align-items: flex-start; flex-direction: column; }
  .table-head, .table-row { grid-template-columns: minmax(180px, 1fr) 90px 150px; }
  .table-head span:nth-child(3), .table-row > span:nth-child(3) { display: none; }
}
</style>
