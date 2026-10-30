<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { showConfirmDialog, showToast } from 'vant';

import * as diskApi from '@/api/modules/disk';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import type { DiskEntryDto, DiskShareDto } from '@/api/modules/disk';
import {
  deleteConfirmText,
  fileIconOf,
  formatBytes,
  shareLinkFor,
  usagePercent,
} from '@/utils/disk';
import { formatTime } from '@/utils/format';

const router = useRouter();
const goBack = useNavBack();

/** 目录栈用组件内状态维护：Core 没有祖先链端点，深链只认 parentId，跳层只能逐级进入 */
const stack = ref<{ id: string; name: string }[]>([]);
const currentFolderId = computed(() => stack.value[stack.value.length - 1]?.id);

const keyword = ref('');
const usage = ref<diskApi.DiskUsageDto | null>(null);

const { items, loading, refreshing, finished, error, loaded, load, reload, refresh, drop } =
  usePagedList<DiskEntryDto>((pageIndex, pageSize) =>
    diskApi.pageEntries(pageIndex, pageSize, {
      parentId: currentFolderId.value,
      keyword: keyword.value.trim() || undefined,
    }),
  );

async function loadUsage() {
  usage.value = await diskApi.getUsage().catch(() => null);
}

onMounted(() => {
  void loadUsage();
  void reload();
});

function enterFolder(entry: DiskEntryDto) {
  stack.value = [...stack.value, { id: entry.id, name: entry.name }];
  void reload();
}

function goToDepth(depth: number) {
  stack.value = stack.value.slice(0, depth);
  void reload();
}

function onEntryTap(entry: DiskEntryDto) {
  if (entry.entryType === 'folder') {
    enterFolder(entry);
    return;
  }
  openActions(entry);
}

/* ---------- 新建目录 / 重命名 ---------- */

const nameDialog = reactive({
  visible: false,
  mode: 'create' as 'create' | 'rename',
  value: '',
  targetId: '',
  saving: false,
});

function openCreateFolder() {
  nameDialog.mode = 'create';
  nameDialog.value = '';
  nameDialog.targetId = '';
  nameDialog.visible = true;
}

function openRename(entry: DiskEntryDto) {
  nameDialog.mode = 'rename';
  nameDialog.value = entry.name;
  nameDialog.targetId = entry.id;
  nameDialog.visible = true;
}

async function submitNameDialog() {
  if (nameDialog.saving) {
    return;
  }
  const name = nameDialog.value.trim();
  if (!name) {
    showToast('请输入名称');
    return;
  }
  nameDialog.saving = true;
  try {
    if (nameDialog.mode === 'create') {
      await diskApi.createFolder(name, currentFolderId.value);
      showToast('目录已创建');
    } else {
      await diskApi.renameEntry(nameDialog.targetId, name);
      showToast('已重命名');
    }
    nameDialog.visible = false;
    await reload();
  } catch {
    // 失败提示由 http 层统一 Toast，这里保留弹窗方便改完重试
  } finally {
    nameDialog.saving = false;
  }
}

/* ---------- 上传 ---------- */

const fileInput = ref<HTMLInputElement | null>(null);
const uploading = ref<{ done: number; total: number } | null>(null);

function pickFiles() {
  fileInput.value?.click();
}

async function onFilesChosen(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = [...(input.files ?? [])];
  input.value = '';
  if (!files.length) {
    return;
  }
  uploading.value = { done: 0, total: files.length };
  // Core 上传是单文件端点，逐个串行传并展示进度，不并发打满带宽
  let successCount = 0;
  for (const file of files) {
    try {
      await diskApi.uploadFile(file, currentFolderId.value);
      successCount += 1;
    } catch {
      showToast(`“${file.name}”上传失败`);
    }
    if (uploading.value) {
      uploading.value = { ...uploading.value, done: uploading.value.done + 1 };
    }
  }
  uploading.value = null;
  if (successCount === files.length) {
    showToast(`已上传 ${successCount} 个文件`);
  } else if (successCount) {
    showToast(`上传完成 ${successCount}/${files.length}，其余失败`);
  }
  await Promise.all([reload(), loadUsage()]);
}

/* ---------- 条目动作 ---------- */

const actionsEntry = ref<DiskEntryDto | null>(null);
const actionsVisible = ref(false);

const actionsList = computed<EntryAction[]>(() => {
  const entry = actionsEntry.value;
  if (!entry) {
    return [];
  }
  const list: EntryAction[] = [];
  if (entry.entryType === 'file') {
    list.push({ name: '下载', key: 'download' });
  }
  list.push(
    { name: '分享', key: 'share' },
    { name: '重命名', key: 'rename' },
    { name: '移动到…', key: 'move' },
    { name: '删除（移入回收站）', key: 'delete', color: '#ee0a24' },
  );
  return list;
});

function openActions(entry: DiskEntryDto) {
  actionsEntry.value = entry;
  actionsVisible.value = true;
}

async function onActionSelect(action: EntryAction) {
  const entry = actionsEntry.value;
  actionsVisible.value = false;
  if (!entry) {
    return;
  }
  if (action.key === 'download') {
    await downloadEntry(entry);
  } else if (action.key === 'share') {
    openShareDialog(entry);
  } else if (action.key === 'rename') {
    openRename(entry);
  } else if (action.key === 'move') {
    openMovePicker(entry);
  } else if (action.key === 'delete') {
    await removeEntry(entry);
  }
}

const downloading = ref('');

async function downloadEntry(entry: DiskEntryDto) {
  if (downloading.value) {
    return;
  }
  downloading.value = entry.id;
  try {
    await diskApi.downloadFile(entry);
  } catch {
    // 失败原因（权限、断流）由拦截器提示，这里只负责解除在途状态
  } finally {
    downloading.value = '';
  }
}

const removingId = ref('');

async function removeEntry(entry: DiskEntryDto) {
  if (removingId.value) {
    return;
  }
  removingId.value = entry.id;
  try {
    await showConfirmDialog({
      title: deleteConfirmText(entry).title,
      message: deleteConfirmText(entry).message,
    });
  } catch {
    removingId.value = '';
    return;
  }
  try {
    await diskApi.deleteEntry(entry.id);
    showToast('已移入回收站');
    drop((item) => item.id === entry.id);
    await loadUsage();
  } catch {
    // 失败提示由 http 层统一 Toast，条目留在原列表
  } finally {
    removingId.value = '';
  }
}

/* ---------- 移动到 ---------- */

const movePicker = reactive({
  visible: false,
  entryId: '',
  entryName: '',
  /** 选择器内独立目录栈，与主页 stack 不同步，避免取消后主页路径错乱 */
  stack: [] as { id: string; name: string }[],
  folders: [] as DiskEntryDto[],
  loading: false,
  error: false,
  moving: false,
});

function openMovePicker(entry: DiskEntryDto) {
  movePicker.entryId = entry.id;
  movePicker.entryName = entry.name;
  movePicker.stack = [];
  movePicker.visible = true;
  void loadPickerFolders();
}

const pickerFolderId = computed(() => movePicker.stack[movePicker.stack.length - 1]?.id);

/** 选择器内钻取/回退同样只认最后一次请求，避免慢响应把旧目录的子项写到新面包屑下 */
let pickerTicket = 0;

async function loadPickerFolders() {
  const current = ++pickerTicket;
  movePicker.loading = true;
  movePicker.error = false;
  try {
    const rows = await diskApi.listEntries(pickerFolderId.value);
    if (current !== pickerTicket) {
      return;
    }
    movePicker.folders = rows.filter((row) => row.entryType === 'folder' && row.id !== movePicker.entryId);
  } catch {
    if (current === pickerTicket) {
      movePicker.error = true;
      movePicker.folders = [];
    }
  } finally {
    if (current === pickerTicket) {
      movePicker.loading = false;
    }
  }
}

function enterPickerFolder(folder: DiskEntryDto) {
  movePicker.stack = [...movePicker.stack, { id: folder.id, name: folder.name }];
  void loadPickerFolders();
}

async function confirmMove() {
  if (movePicker.moving) {
    return;
  }
  movePicker.moving = true;
  try {
    await diskApi.moveEntry(movePicker.entryId, pickerFolderId.value);
    movePicker.visible = false;
    showToast('已移动');
    await reload();
  } catch {
    // 失败提示由 http 层统一 Toast，弹窗保留当前目录供重新选择
  } finally {
    movePicker.moving = false;
  }
}

/* ---------- 分享 ---------- */

const shareDialog = reactive({
  visible: false,
  entryId: '',
  entryName: '',
  hours: 0,
  busy: false,
  result: null as DiskShareDto | null,
});

function openShareDialog(entry: DiskEntryDto) {
  shareDialog.entryId = entry.id;
  shareDialog.entryName = entry.name;
  shareDialog.hours = 0;
  shareDialog.result = null;
  shareDialog.visible = true;
}

async function createShare() {
  if (shareDialog.busy) {
    return;
  }
  shareDialog.busy = true;
  try {
    shareDialog.result = await diskApi.createShare(shareDialog.entryId, shareDialog.hours || undefined);
  } catch {
    // 失败提示由 http 层统一 Toast，保留有效期选择供重试
  } finally {
    shareDialog.busy = false;
  }
}

async function copyShareLink() {
  const href = shareResultHref.value;
  if (!href) {
    shareDialog.visible = false;
    return;
  }
  await copyText(href, '链接已复制');
  shareDialog.visible = false;
}

const shareResultHref = computed(() =>
  shareDialog.result ? shareLinkFor(shareDialog.result, window.location.origin) : '',
);

async function copyText(text: string, okTip: string) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(okTip);
  } catch {
    showToast(text);
  }
}

/* ---------- 入口跳转 ---------- */

function goRecycle() {
  void router.push({ name: 'disk-recycle' });
}

function goShares() {
  void router.push({ name: 'disk-shares' });
}

const usageText = computed(() => {
  if (!usage.value) {
    return '';
  }
  return `${formatBytes(usage.value.totalBytes)} / ${formatBytes(usage.value.quotaBytes)} · ${usage.value.fileCount} 个文件`;
});

/** van-action-sheet 的 actions 项，只用到本页需要的字段 */
interface EntryAction {
  name: string;
  key: string;
  color?: string;
}
</script>

<template>
  <div class="disk-page">
    <van-nav-bar title="我的网盘" left-arrow fixed placeholder @click-left="goBack">
      <template #right>
        <span class="nav-actions">
          <span class="nav-action" @click="goShares">分享</span>
          <span class="nav-action" @click="goRecycle">回收站</span>
        </span>
      </template>
    </van-nav-bar>

    <section v-if="usage" class="sheet disk-usage">
      <div class="disk-usage-head">
        <b>存储空间</b>
        <span class="num disk-usage-text">{{ usageText }}</span>
      </div>
      <div class="disk-bar">
        <i :style="{ width: `${usagePercent(usage.totalBytes, usage.quotaBytes)}%` }" />
      </div>
    </section>

    <section class="sheet disk-tools">
      <div class="disk-actions">
        <van-button size="small" type="primary" plain icon="plus" @click="openCreateFolder">新建目录</van-button>
        <van-button size="small" type="primary" icon="upgrade" @click="pickFiles">上传文件</van-button>
      </div>
      <van-search v-model="keyword" placeholder="搜索当前目录文件名" @search="reload()" @clear="reload()" />
      <nav class="disk-crumb" aria-label="目录路径">
        <button type="button" :class="{ 'disk-crumb--on': !stack.length }" @click="goToDepth(0)">网盘根目录</button>
        <template v-for="(node, index) in stack" :key="node.id">
          <span class="disk-crumb-sep">/</span>
          <button
            type="button"
            :class="{ 'disk-crumb--on': index === stack.length - 1 }"
            @click="goToDepth(index + 1)"
          >
            {{ node.name }}
          </button>
        </template>
      </nav>
    </section>

    <p v-if="uploading" class="disk-uploading">
      上传中 {{ uploading.done }}/{{ uploading.total }}，请勿退出页面…
    </p>

    <main class="disk-body">
      <van-pull-refresh v-model="refreshing" @refresh="refresh">
        <StateBlock
          :loading="!loaded && !error"
          :error="error && !items.length"
          :empty="loaded && !error && items.length === 0"
          :empty-text="keyword ? '没有匹配的文件或目录' : '这里还是空的，先建个目录或上传文件'"
          @retry="reload()"
        >
          <van-list
            v-model:loading="loading"
            v-model:error="error"
            class="disk-list"
            :immediate-check="false"
            :finished="finished"
            error-text="加载失败，点击重试"
            finished-text="没有更多了"
            @load="load"
          >
            <div v-for="entry in items" :key="entry.id" class="disk-row" @click="onEntryTap(entry)">
              <van-icon :name="fileIconOf(entry)" size="22" class="disk-row-icon" />
              <div class="disk-row-main">
                <p class="disk-row-name">{{ entry.name }}</p>
                <p class="disk-row-meta">
                  <span v-if="entry.entryType === 'file'" class="num">{{ formatBytes(entry.fileSize ?? 0) }}</span>
                  <span v-else>目录</span>
                  <span class="disk-row-dot">·</span>
                  <span>{{ formatTime(entry.updatedAt || entry.createdAt) }}</span>
                </p>
              </div>
              <button
                type="button"
                class="disk-row-more"
                aria-label="更多操作"
                @click.stop="openActions(entry)"
              >
                <van-icon name="ellipsis" size="20" />
              </button>
              <van-icon v-if="entry.entryType === 'folder'" name="arrow" class="disk-row-arrow" />
            </div>
          </van-list>
        </StateBlock>
      </van-pull-refresh>
    </main>

    <input
      ref="fileInput"
      type="file"
      multiple
      class="disk-file-input"
      aria-hidden="true"
      @change="onFilesChosen"
    />

    <van-action-sheet
      v-model:show="actionsVisible"
      :actions="actionsList"
      cancel-text="取消"
      close-on-click-action
      @select="onActionSelect"
    />

    <van-popup v-model:show="nameDialog.visible" position="bottom" round safe-area-inset-bottom>
      <div class="disk-editor">
        <h2>{{ nameDialog.mode === 'create' ? '新建目录' : `重命名“${nameDialog.value}”` }}</h2>
        <van-field
          v-model="nameDialog.value"
          label="名称"
          maxlength="60"
          placeholder="不要包含 / 等非法字符"
        />
        <div class="disk-editor-actions">
          <van-button block :disabled="nameDialog.saving" @click="nameDialog.visible = false">取消</van-button>
          <van-button block type="primary" :loading="nameDialog.saving" @click="submitNameDialog">保存</van-button>
        </div>
      </div>
    </van-popup>

    <van-popup v-model:show="movePicker.visible" position="bottom" round safe-area-inset-bottom>
      <div class="disk-editor disk-picker">
        <h2>把“{{ movePicker.entryName }}”移动到</h2>
        <div class="disk-crumb disk-crumb--picker">
          <button
            type="button"
            :class="{ 'disk-crumb--on': !movePicker.stack.length }"
            @click="movePicker.stack = []; loadPickerFolders()"
          >
            网盘根目录
          </button>
          <template v-for="(node, index) in movePicker.stack" :key="node.id">
            <span class="disk-crumb-sep">/</span>
            <button
              type="button"
              :class="{ 'disk-crumb--on': index === movePicker.stack.length - 1 }"
              @click="movePicker.stack = movePicker.stack.slice(0, index + 1); loadPickerFolders()"
            >
              {{ node.name }}
            </button>
          </template>
        </div>
        <div class="disk-picker-body">
          <van-loading v-if="movePicker.loading" size="20" class="disk-picker-loading" text="加载中" />
          <p v-else-if="movePicker.error" class="disk-picker-empty">
            子目录加载失败，
            <button type="button" class="disk-picker-retry" @click="loadPickerFolders">重试</button>
          </p>
          <p v-else-if="!movePicker.folders.length" class="disk-picker-empty">该目录下没有子目录，可直接移动到此处</p>
          <button
            v-for="folder in movePicker.folders"
            :key="folder.id"
            type="button"
            class="disk-picker-row"
            @click="enterPickerFolder(folder)"
          >
            <van-icon name="manager-o" size="20" />
            <span>{{ folder.name }}</span>
            <van-icon name="arrow" class="disk-picker-arrow" />
          </button>
        </div>
        <div class="disk-editor-actions">
          <van-button block :disabled="movePicker.moving" @click="movePicker.visible = false">取消</van-button>
          <van-button block type="primary" :loading="movePicker.moving" @click="confirmMove">移动到此处</van-button>
        </div>
      </div>
    </van-popup>

    <van-popup v-model:show="shareDialog.visible" position="bottom" round safe-area-inset-bottom>
      <div class="disk-editor">
        <h2>分享“{{ shareDialog.entryName }}”</h2>
        <template v-if="!shareDialog.result">
          <van-radio-group v-model="shareDialog.hours">
            <van-cell
              v-for="option in diskApi.DISK_SHARE_EXPIRE_OPTIONS"
              :key="option.hours"
              :title="option.label"
              clickable
              @click="shareDialog.hours = option.hours"
            >
              <template #right-icon>
                <van-radio :name="option.hours" />
              </template>
            </van-cell>
          </van-radio-group>
          <div class="disk-editor-actions">
            <van-button block :disabled="shareDialog.busy" @click="shareDialog.visible = false">取消</van-button>
            <van-button block type="primary" :loading="shareDialog.busy" @click="createShare">创建链接</van-button>
          </div>
        </template>
        <template v-else>
          <p class="disk-share-link">{{ shareResultHref }}</p>
          <p class="disk-share-tip">拿到链接的人无需登录即可查看，过期后链接自动失效。</p>
          <div class="disk-editor-actions">
            <van-button block @click="shareDialog.visible = false">关闭</van-button>
            <van-button block type="primary" @click="copyShareLink">复制链接</van-button>
          </div>
        </template>
      </div>
    </van-popup>
  </div>
</template>

<style scoped>
.disk-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

.nav-actions {
  display: inline-flex;
  gap: var(--h5-gap-md);
}

.disk-usage {
  padding-bottom: var(--h5-gap-md);
}

.disk-usage-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  font-size: 14px;
}

.disk-usage-text {
  color: var(--h5-text-secondary);
  font-size: 12px;
}

.disk-bar {
  overflow: hidden;
  height: 6px;
  margin-top: var(--h5-gap-sm);
  border-radius: var(--h5-radius-pill);
  background: var(--h5-fill);
}

.disk-bar i {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--h5-primary);
}

.disk-tools {
  margin-top: var(--h5-gap-md);
  padding-top: var(--h5-gap-md);
  padding-bottom: var(--h5-gap-sm);
}

.disk-actions {
  display: flex;
  gap: var(--h5-gap-md);
}

.disk-actions .van-button {
  flex: 1;
  height: 36px;
}

.disk-tools :deep(.van-search) {
  margin: 0 calc(var(--h5-gap-md) * -1);
  padding: var(--h5-gap-sm) 0 0;
}

.disk-crumb {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--h5-gap-xs);
  padding-top: var(--h5-gap-sm);
  border-top: 1px solid var(--h5-hairline);
  font-size: 12px;
}

.disk-crumb button {
  padding: 2px 6px;
  border: 0;
  border-radius: var(--h5-radius-chip);
  background: transparent;
  color: var(--h5-text-secondary);
  font: inherit;
}

.disk-crumb button:active {
  background: var(--h5-fill);
}

.disk-crumb--on {
  color: var(--h5-primary);
  font-weight: 600;
}

.disk-crumb-sep {
  color: var(--h5-text-tertiary);
}

.disk-uploading {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  padding: 8px 12px;
  border-radius: var(--h5-radius-card);
  background: var(--h5-warning-soft);
  color: var(--h5-text);
  font-size: 13px;
}

.disk-body {
  margin-top: var(--h5-gap-md);
  padding: 0 var(--h5-gap-lg);
}

.disk-list {
  overflow: hidden;
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-card);
  background: var(--h5-card);
}

.disk-list :deep(.van-list__loading),
.disk-list :deep(.van-list__finished-text),
.disk-list :deep(.van-list__error-text) {
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 40px;
}

.disk-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  min-height: 56px;
  padding: 8px var(--h5-gap-md);
  border-bottom: 1px solid var(--h5-hairline);
}

.disk-row:last-child {
  border-bottom: 0;
}

.disk-row:active {
  background: var(--h5-fill);
}

.disk-row-icon {
  flex: none;
  color: var(--h5-text-secondary);
}

.disk-row-main {
  flex: 1;
  min-width: 0;
}

.disk-row-name {
  overflow: hidden;
  margin: 0;
  color: var(--h5-text);
  font-size: 15px;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.disk-row-meta {
  display: flex;
  gap: var(--h5-gap-xs);
  margin: 2px 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.disk-row-dot {
  color: var(--h5-text-tertiary);
}

.disk-row-more {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--h5-text-tertiary);
}

.disk-row-more:active {
  color: var(--h5-text);
}

.disk-row-arrow {
  flex: none;
  color: var(--h5-text-tertiary);
  font-size: 13px;
}

.disk-file-input {
  display: none;
}

.disk-editor {
  padding: 20px 16px;
}

.disk-editor h2 {
  margin: 0 0 12px;
  font-size: 18px;
}

.disk-editor-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-top: 16px;
}

.disk-picker {
  min-height: 320px;
}

.disk-crumb--picker {
  padding-top: 0;
  border-top: 0;
}

.disk-picker-body {
  max-height: 40vh;
  margin-top: var(--h5-gap-sm);
  overflow-y: auto;
}

.disk-picker-loading {
  padding: var(--h5-gap-xl) 0;
  text-align: center;
}

.disk-picker-empty {
  padding: var(--h5-gap-lg) 0;
  color: var(--h5-text-tertiary);
  font-size: 13px;
  text-align: center;
}

.disk-picker-retry {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--h5-primary);
  font: inherit;
}

.disk-picker-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  width: 100%;
  min-height: 44px;
  padding: 0 4px;
  border: 0;
  border-bottom: 1px solid var(--h5-hairline);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
}

.disk-picker-row:active {
  background: var(--h5-fill);
}

.disk-picker-row span {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.disk-picker-arrow {
  color: var(--h5-text-tertiary);
  font-size: 13px;
}

.disk-share-link {
  overflow-wrap: break-word;
  padding: var(--h5-gap-md);
  border-radius: var(--h5-radius-card);
  background: var(--h5-fill);
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
}

.disk-share-tip {
  margin-top: var(--h5-gap-sm);
  color: var(--h5-text-tertiary);
  font-size: 12px;
}
</style>
