<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';

import PageContainer from '@/components/PageContainer.vue';
import Pagination from '@/components/Pagination.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import {
  cancelDownloadTask,
  createDownloadTask,
  downloadTaskContent,
  getDownloadTask,
  issueDownloadTicket,
  listDownloadTasks,
  readDownloadErrorCode,
  retryDownloadTask,
} from '@/api/modules/download';
import { useAuthStore } from '@/stores/auth';
import type { DownloadTask, DownloadTaskDetail } from '@/types/download';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const filters = [
  { value: '', label: '全部' },
  { value: 'ready', label: '可下载' },
  { value: 'failed', label: '失败' },
  { value: 'cancelled', label: '已取消' },
];

const list = ref<DownloadTask[]>([]);
const totalCount = ref(0);
const pageIndex = ref(1);
const pageSize = ref(20);
const status = ref('');
const loading = ref(false);
const error = ref(false);
const actingId = ref<string | null>(null);
const selectedId = ref<string | null>(null);
const detail = ref<DownloadTaskDetail | null>(null);
const detailError = ref(false);
let loadSeq = 0;

function statusLabel(value: string) {
  if (value === 'ready') return '可下载';
  if (value === 'failed') return '失败';
  if (value === 'cancelled') return '已取消';
  return '处理中';
}

function eventLabel(value: string) {
  if (value === 'created') return '已创建';
  if (value === 'ready') return '已可下载';
  if (value === 'download_started') return '已开始下载';
  if (value === 'failed') return '失败';
  if (value === 'cancelled') return '已取消';
  return '状态已更新';
}

function formatBytes(size: number) {
  if (!Number.isFinite(size) || size < 0) return '';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

async function loadData() {
  const seq = ++loadSeq;
  if (!auth.isLogin) {
    list.value = [];
    totalCount.value = 0;
    loading.value = false;
    return;
  }
  loading.value = true;
  error.value = false;
  try {
    const res = await listDownloadTasks({
      status: status.value || undefined,
      pageIndex: pageIndex.value,
      pageSize: pageSize.value,
    });
    if (seq !== loadSeq) return;
    list.value = res.items || [];
    totalCount.value = res.totalCount || 0;
  } catch {
    if (seq !== loadSeq) return;
    list.value = [];
    totalCount.value = 0;
    error.value = true;
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}

async function refreshAfterWrite() {
  const seq = ++loadSeq;
  try {
    const res = await listDownloadTasks({
      status: status.value || undefined,
      pageIndex: pageIndex.value,
      pageSize: pageSize.value,
    });
    if (seq !== loadSeq) return;
    list.value = res.items || [];
    totalCount.value = res.totalCount || 0;
    error.value = false;
  } catch {
    if (seq !== loadSeq) return;
  }
}

function selectStatus(value: string) {
  if (actingId.value) return;
  status.value = value;
  pageIndex.value = 1;
  selectedId.value = null;
  detail.value = null;
  void loadData();
}

function handlePageChange(page: number) {
  pageIndex.value = page;
  void loadData();
}

async function openDetail(task: DownloadTask) {
  selectedId.value = task.id;
  detail.value = null;
  detailError.value = false;
  try {
    detail.value = await getDownloadTask(task.id);
  } catch {
    detailError.value = true;
  }
}

async function saveBlob(task: DownloadTask, ticket: string) {
  const blob = await downloadTaskContent(task.id, ticket);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = task.name || '下载文件';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

async function downloadReady(task: DownloadTask) {
  if (actingId.value || task.status !== 'ready') return;
  actingId.value = task.id;
  try {
    const issued = await issueDownloadTicket(task.id);
    try {
      await saveBlob(task, issued.ticket);
    } catch (error) {
      if ((await readDownloadErrorCode(error)) !== 'ticket_expired') throw error;
      const renewed = await issueDownloadTicket(task.id);
      await saveBlob(task, renewed.ticket);
    }
    ElMessage.success('已开始下载');
  } catch {
    // 失败原因由统一拦截器提示
  } finally {
    actingId.value = null;
    await refreshAfterWrite();
    if (selectedId.value === task.id) await openDetail(task);
  }
}

async function cancelTask(task: DownloadTask) {
  if (actingId.value) return;
  try {
    await ElMessageBox.confirm(`确定取消「${task.name}」吗？`, '取消下载任务', { type: 'warning' });
  } catch {
    return;
  }
  actingId.value = task.id;
  try {
    await cancelDownloadTask(task.id);
    ElMessage.success('已取消');
  } catch {
    // 失败原因由统一拦截器提示
  } finally {
    actingId.value = null;
    await refreshAfterWrite();
    if (selectedId.value === task.id) await openDetail(task);
  }
}

async function retryTask(task: DownloadTask) {
  if (actingId.value || !task.retryable) return;
  actingId.value = task.id;
  try {
    const result = await retryDownloadTask(task.id);
    if (result.task.status === 'ready') ElMessage.success('已可以重新下载');
    else ElMessage.warning(result.task.errorMessage || '这个任务仍然不能下载');
  } catch {
    // 失败原因由统一拦截器提示
  } finally {
    actingId.value = null;
    await refreshAfterWrite();
    if (selectedId.value === task.id) await openDetail(task);
  }
}

onMounted(async () => {
  const sourceId = typeof route.query.sourceId === 'string' ? route.query.sourceId : '';
  if (auth.isLogin && sourceId) {
    try {
      const result = await createDownloadTask({ sourceType: 'cloud-disk', sourceId });
      ElMessage.success(result.replayed ? '这个文件已在下载任务中' : '已加入下载任务');
    } catch {
      // 失败原因由统一拦截器提示
    }
    await router.replace({ path: '/download' });
  }
  await loadData();
});
</script>

<template>
  <PageContainer>
    <div class="head-row">
      <h1 class="page-title">下载中心</h1>
    </div>
    <div v-if="auth.isLogin" class="filters">
      <button
        v-for="item in filters"
        :key="item.label"
        type="button"
        class="filter-btn"
        :class="{ active: status === item.value }"
        @click="selectStatus(item.value)"
      >
        {{ item.label }}
      </button>
    </div>

    <StateEmpty v-if="!auth.isLogin" description="请登录后查看下载任务" />
    <StateLoading v-else-if="loading" :rows="3" />
    <StateError v-else-if="error" description="下载任务加载失败" @retry="loadData" />
    <StateEmpty v-else-if="!list.length" description="你还没有下载任务" />

    <template v-else>
      <div class="task-list">
        <div v-for="task in list" :key="task.id" class="task-row">
          <button type="button" class="task-main" @click="openDetail(task)">
            <div class="task-name">{{ task.name }}</div>
            <div class="task-meta">
              <span class="task-status" :data-status="task.status">{{ statusLabel(task.status) }}</span>
              <span v-if="task.totalSize">{{ formatBytes(task.preparedSize) }} / {{ formatBytes(task.totalSize) }}</span>
              <span v-if="task.status === 'ready'">已可下载</span>
            </div>
            <p v-if="task.status !== 'ready' && task.errorMessage" class="task-reason">{{ task.errorMessage }}</p>
          </button>
          <div class="task-actions">
            <button
              v-if="task.status === 'ready'"
              type="button"
              class="action-btn"
              :disabled="actingId !== null"
              @click="downloadReady(task)"
            >
              下载
            </button>
            <button
              v-if="task.retryable"
              type="button"
              class="action-btn"
              :disabled="actingId !== null"
              @click="retryTask(task)"
            >
              重试
            </button>
            <button
              v-if="task.status === 'ready' || task.status === 'failed'"
              type="button"
              class="action-btn ghost"
              :disabled="actingId !== null"
              @click="cancelTask(task)"
            >
              取消
            </button>
          </div>
        </div>
      </div>
      <Pagination
        :total="totalCount"
        :page-index="pageIndex"
        :page-size="pageSize"
        @change="handlePageChange"
      />

      <section v-if="selectedId" class="detail">
        <StateError v-if="detailError" description="任务详情加载失败" @retry="openDetail(list.find((item) => item.id === selectedId)!)" />
        <template v-else-if="detail">
          <h2>{{ detail.name }}</h2>
          <p class="task-meta">
            <span>{{ statusLabel(detail.status) }}</span>
            <span v-if="detail.totalSize">{{ formatBytes(detail.preparedSize) }} / {{ formatBytes(detail.totalSize) }}</span>
          </p>
          <p v-if="detail.errorMessage" class="task-reason">{{ detail.errorMessage }}</p>
          <ul class="detail-list">
            <li v-for="item in detail.items" :key="item.displayName">
              <span>{{ item.displayName }}</span>
              <span>{{ statusLabel(item.status) }}</span>
              <span v-if="item.errorMessage">{{ item.errorMessage }}</span>
            </li>
          </ul>
          <ul class="detail-list">
            <li v-for="event in detail.events" :key="`${event.eventType}-${event.createdAt}`">
              <span>{{ eventLabel(event.eventType) }}</span>
              <span v-if="event.message">{{ event.message }}</span>
            </li>
          </ul>
        </template>
      </section>
    </template>
  </PageContainer>
</template>

<style scoped>
.head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.page-title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
}

.filters {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}

.filter-btn,
.action-btn {
  min-height: 36px;
  padding: 0 14px;
  border: 1px solid var(--el-border-color);
  border-radius: 8px;
  background: transparent;
  cursor: pointer;
}

.filter-btn.active {
  color: var(--el-color-primary);
  border-color: var(--el-color-primary);
}

.task-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.task-row {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 14px 16px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
}

.task-main {
  flex: 1;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.task-name {
  font-weight: 650;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-meta {
  display: flex;
  gap: 10px;
  margin-top: 6px;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}

.task-reason {
  margin: 6px 0 0;
  color: var(--el-color-danger);
  font-size: 13px;
}

.task-actions {
  display: flex;
  gap: 8px;
}

.action-btn.ghost {
  color: var(--el-text-color-secondary);
}

.action-btn:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.detail {
  margin-top: 18px;
  padding: 16px;
  border-radius: 12px;
  background: var(--el-fill-color-light);
}

.detail h2 {
  margin: 0 0 8px;
  font-size: 16px;
}

.detail-list {
  margin: 10px 0 0;
  padding-left: 18px;
}

.detail-list li {
  display: flex;
  gap: 12px;
  margin: 6px 0;
}
</style>
