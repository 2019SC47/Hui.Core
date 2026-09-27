<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { ElMessage, ElMessageBox, type UploadRequestOptions } from 'element-plus';
import { Document, Folder } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import * as diskApi from '@/api/modules/disk';
import type { DiskEntryDto, DiskShareDto, DiskUsageDto } from '@/types/disk';

type ViewMode = 'files' | 'recycle' | 'shares';
interface FolderCrumb { id: string | null; name: string }

const mode = ref<ViewMode>('files');
const entries = ref<DiskEntryDto[]>([]);
const shares = ref<DiskShareDto[]>([]);
const usage = ref<DiskUsageDto | null>(null);
const loading = ref(true);
const failed = ref(false);
const actionBusy = ref(false);
const crumbs = ref<FolderCrumb[]>([{ id: null, name: '我的网盘' }]);

const currentFolderId = computed(() => crumbs.value[crumbs.value.length - 1]?.id ?? null);

function formatSize(size?: number | null): string {
  if (!size) return '—';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`;
  return `${(size / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

async function loadFiles() {
  entries.value = await diskApi.getEntries(currentFolderId.value);
  usage.value = await diskApi.getUsage();
}

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    if (mode.value === 'files') await loadFiles();
    if (mode.value === 'recycle') entries.value = await diskApi.getRecycleBin();
    if (mode.value === 'shares') shares.value = await diskApi.getShares();
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function switchMode(value: ViewMode) {
  mode.value = value;
  await load();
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
  try {
    const { value } = await ElMessageBox.prompt('请输入目录名称', '新建目录', {
      inputPattern: /\S+/,
      inputErrorMessage: '目录名称不能为空',
      confirmButtonText: '创建',
      cancelButtonText: '取消',
    });
    await diskApi.createFolder(value.trim(), currentFolderId.value);
    ElMessage.success('创建成功');
    await loadFiles();
  } catch {
    // 用户取消不提示。
  }
}

async function upload(options: UploadRequestOptions) {
  actionBusy.value = true;
  try {
    await diskApi.uploadFile(options.file, currentFolderId.value);
    options.onSuccess({});
    ElMessage.success('上传成功');
    await loadFiles();
  } catch (error) {
    options.onError(error as Parameters<typeof options.onError>[0]);
  } finally {
    actionBusy.value = false;
  }
}

async function download(entry: DiskEntryDto) {
  const blob = await diskApi.downloadFile(entry.id);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = entry.name;
  anchor.click();
  URL.revokeObjectURL(url);
}

async function remove(entry: DiskEntryDto) {
  try {
    await ElMessageBox.confirm(`确定将“${entry.name}”移到回收站吗？`, '删除', { type: 'warning' });
    await diskApi.deleteEntry(entry.id);
    ElMessage.success('已移到回收站');
    await loadFiles();
  } catch {
    // 用户取消不提示。
  }
}

async function share(entry: DiskEntryDto) {
  const result = await diskApi.createShare(entry.id);
  const url = `${window.location.origin}/share/${result.token}`;
  await navigator.clipboard.writeText(url);
  ElMessage.success('分享地址已复制');
}

async function restore(entry: DiskEntryDto) {
  await diskApi.restoreEntry(entry.id);
  ElMessage.success('已恢复');
  await load();
}

async function destroy(entry: DiskEntryDto) {
  try {
    await ElMessageBox.confirm(`永久删除“${entry.name}”？此操作不可恢复。`, '永久删除', { type: 'warning' });
    await diskApi.permanentlyDelete(entry.id);
    ElMessage.success('已永久删除');
    await load();
  } catch {
    // 用户取消不提示。
  }
}

async function clearRecycle() {
  try {
    await ElMessageBox.confirm('确定清空回收站？此操作不可恢复。', '清空回收站', { type: 'warning' });
    await diskApi.emptyRecycleBin();
    ElMessage.success('回收站已清空');
    await load();
  } catch {
    // 用户取消不提示。
  }
}

async function revoke(item: DiskShareDto) {
  await diskApi.revokeShare(item.id);
  ElMessage.success('分享已取消');
  await load();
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
      </div>
    </div>

    <div v-if="mode === 'files'" class="disk-toolbar">
      <div class="crumbs">
        <button v-for="(item, index) in crumbs" :key="item.id ?? 'root'" type="button" @click="goCrumb(index)">
          {{ item.name }}<span v-if="index < crumbs.length - 1"> / </span>
        </button>
      </div>
      <div class="toolbar-actions">
        <el-button @click="addFolder">新建目录</el-button>
        <el-upload :show-file-list="false" :http-request="upload">
          <el-button type="primary" :loading="actionBusy">上传文件</el-button>
        </el-upload>
      </div>
    </div>

    <div v-if="mode === 'recycle'" class="disk-toolbar">
      <span>删除的文件和目录会保留在这里。</span>
      <el-button v-if="entries.length" type="danger" plain @click="clearRecycle">清空回收站</el-button>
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
              <el-button link @click="share(entry)">分享</el-button>
              <el-button link type="danger" @click="remove(entry)">删除</el-button>
            </template>
            <template v-else>
              <el-button link @click="restore(entry)">恢复</el-button>
              <el-button link type="danger" @click="destroy(entry)">永久删除</el-button>
            </template>
          </span>
        </div>
      </div>
    </template>

    <template v-else>
      <StateEmpty v-if="!shares.length" description="还没有分享记录" />
      <div v-else class="disk-table shares-table">
        <div class="table-head"><span>名称</span><span>类型</span><span>过期时间</span><span>操作</span></div>
        <div v-for="item in shares" :key="item.id" class="table-row">
          <span>{{ item.entryName }}</span>
          <span>{{ item.entryType === 'folder' ? '目录' : '文件' }}</span>
          <span>{{ item.expiresAt ? new Date(item.expiresAt).toLocaleString() : '永久' }}</span>
          <span class="row-actions"><el-button link type="danger" @click="revoke(item)">取消分享</el-button></span>
        </div>
      </div>
    </template>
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
.table-head, .table-row { display: grid; grid-template-columns: minmax(260px, 1fr) 120px 190px 180px; align-items: center; min-height: 46px; padding: 0 14px; column-gap: 12px; }
.table-head { background: var(--el-fill-color-light); color: var(--text-secondary); font-size: 13px; }
.table-row { border-top: 1px solid var(--el-border-color-lighter); font-size: 14px; }
.entry-name { min-width: 0; overflow: hidden; padding: 0; border: 0; background: transparent; color: var(--text-primary); text-align: left; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
.entry-icon { margin-right: 8px; }
.row-actions { display: flex; align-items: center; gap: 2px; }
@media (max-width: 900px) {
  .disk-head { align-items: flex-start; flex-direction: column; }
  .table-head, .table-row { grid-template-columns: minmax(180px, 1fr) 90px 150px; }
  .table-head span:nth-child(3), .table-row > span:nth-child(3) { display: none; }
}
</style>
