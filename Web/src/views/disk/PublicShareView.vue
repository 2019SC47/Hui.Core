<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, Document, Download, Folder, Key, Search } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateLoading from '@/components/StateLoading.vue';
import * as diskApi from '@/api/modules/disk';
import type { DiskEntryDto, PublicDiskShareDto } from '@/types/disk';
import { describeShareError, isShareExpired, isShareTokenLike, type ShareErrorState } from './shareState';

interface FolderCrumb { id: string | null; name: string }

const route = useRoute();
const router = useRouter();

const token = computed(() => (route.params.token as string | undefined)?.trim() || '');
const inputToken = ref('');

const share = ref<PublicDiskShareDto | null>(null);
const loading = ref(false);
const shareError = ref<ShareErrorState | null>(null);
const crumbs = ref<FolderCrumb[]>([]);
const downloadingId = ref<string | null>(null);
/** 提取码切换、目录钻取与面包屑回退共用票号，迟到响应不能覆盖当前层级 */
let loadTicket = 0;

const currentParentId = computed(() => crumbs.value[crumbs.value.length - 1]?.id ?? null);
const expired = computed(() => (share.value ? isShareExpired(share.value.expiresAt) : false));
const errorIcon = computed<'error' | 'warning'>(() =>
  shareError.value?.kind === 'invalid' || shareError.value?.kind === 'contentGone' ? 'error' : 'warning',
);
const canRetry = computed(
  () => shareError.value?.kind === 'network' || shareError.value?.kind === 'service' || shareError.value?.kind === 'unknown',
);

function formatSize(size?: number | null): string {
  if (!size) return '—';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`;
  return `${(size / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

function parseShareToken(input: string): string {
  const trimmed = input.trim();
  // 匹配形如 /share/{token} 或 /disk/share/{token} 或 /api/v1/disk/public/{token}
  const match = trimmed.match(/(?:share\/|public\/)([a-zA-Z0-9_-]+)/);
  if (match && match[1]) {
    return match[1];
  }
  return trimmed.split('?')[0].split('#')[0];
}

function handleExtract() {
  const clean = parseShareToken(inputToken.value);
  if (!clean) {
    ElMessage.warning('请输入有效的提取码或分享链接');
    return;
  }
  if (!isShareTokenLike(clean)) {
    ElMessage.warning('提取码格式不正确，请粘贴完整的分享链接或 Token');
    return;
  }
  router.push(`/share/${clean}`);
}

async function load(parentId?: string | null) {
  if (!token.value) {
    loadTicket += 1;
    share.value = null;
    shareError.value = null;
    loading.value = false;
    return;
  }

  const ticket = ++loadTicket;
  loading.value = true;
  shareError.value = null;
  try {
    const result = await diskApi.getPublicShare(token.value, parentId);
    if (ticket !== loadTicket) return;
    share.value = result;
    if (!crumbs.value.length && result.root.entryType === 'folder') {
      crumbs.value = [{ id: result.root.id, name: result.root.name }];
    }
  } catch (error) {
    if (ticket !== loadTicket) return;
    shareError.value = describeShareError(error);
  } finally {
    if (ticket === loadTicket) loading.value = false;
  }
}

async function openFolder(entry: DiskEntryDto) {
  if (entry.entryType !== 'folder') return;
  const ticket = ++loadTicket;
  const nextCrumbs = [...crumbs.value, { id: entry.id, name: entry.name }];
  loading.value = true;
  try {
    const result = await diskApi.getPublicShare(token.value, entry.id);
    if (ticket !== loadTicket) return;
    share.value = result;
    crumbs.value = nextCrumbs;
    shareError.value = null;
  } catch {
    // 保持当前层级，失败原因由统一拦截器提示，避免一次钻取失败丢掉整个分享上下文
  } finally {
    if (ticket === loadTicket) loading.value = false;
  }
}

async function goCrumb(index: number) {
  const ticket = ++loadTicket;
  const nextCrumbs = crumbs.value.slice(0, index + 1);
  const parentId = nextCrumbs[nextCrumbs.length - 1]?.id ?? null;
  loading.value = true;
  try {
    const result = await diskApi.getPublicShare(token.value, parentId);
    if (ticket !== loadTicket) return;
    share.value = result;
    crumbs.value = nextCrumbs;
    shareError.value = null;
  } catch {
    // 与钻取一致：失败保留当前层级
  } finally {
    if (ticket === loadTicket) loading.value = false;
  }
}

async function download(entry: DiskEntryDto) {
  if (expired.value) {
    ElMessage.warning('分享已过期，文件不再允许下载');
    return;
  }
  if (downloadingId.value) return;
  downloadingId.value = entry.id;
  try {
    const blob = await diskApi.downloadPublicFile(token.value, entry.id);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = entry.name;
    anchor.click();
    URL.revokeObjectURL(url);
    ElMessage.success(`开始下载「${entry.name}」`);
  } catch (error) {
    const state = describeShareError(error);
    if (state.kind === 'invalid' || state.kind === 'contentGone') {
      shareError.value = state;
      share.value = null;
    } else if (state.kind === 'targetGone') {
      await load(currentParentId.value);
    }
  } finally {
    downloadingId.value = null;
  }
}

function goManualExtract() {
  inputToken.value = '';
  router.push('/share');
}

watch(token, (val) => {
  crumbs.value = [];
  if (val) {
    void load();
  } else {
    loadTicket += 1;
    share.value = null;
    shareError.value = null;
    loading.value = false;
  }
});

onMounted(() => {
  if (token.value) {
    void load();
  }
});
</script>

<template>
  <PageContainer>
    <!-- 场景一：未输入提取码/访问 /share，展示提取卡片 -->
    <div v-if="!token" class="extract-portal">
      <div class="extract-card">
        <div class="portal-icon-wrap">
          <el-icon :size="32" color="#00aeec"><Key /></el-icon>
        </div>
        <h1 class="portal-title">提取分享文件</h1>
        <p class="portal-sub">输入分享提取码或粘贴分享链接即可快速获取文件</p>

        <div class="extract-form">
          <el-input
            v-model="inputToken"
            size="large"
            placeholder="请输入分享提取码或分享链接"
            clearable
            @keyup.enter="handleExtract"
          >
            <template #prefix>
              <el-icon><Search /></el-icon>
            </template>
          </el-input>
          <el-button type="primary" size="large" class="extract-btn" @click="handleExtract">
            提取文件
          </el-button>
        </div>

        <div class="extract-tips">
          <p>提示：支持粘贴完整分享链接（如 <code>.../share/token</code>），或直接输入链接中的分享 Token。</p>
        </div>
      </div>
    </div>

    <!-- 场景二：加载中 -->
    <StateLoading v-else-if="loading" :rows="8" />

    <!-- 场景三：提取失败。过期、撤权、提取码错误与网络/服务故障分别给出状态，不再统一显示“加载失败” -->
    <div v-else-if="shareError" class="share-status">
      <el-result :icon="errorIcon" :title="shareError.title" :sub-title="shareError.description">
        <template #extra>
          <el-button v-if="canRetry" @click="load()">重新加载</el-button>
          <el-button @click="goManualExtract">重新输入提取码</el-button>
          <el-button type="primary" @click="router.push('/disk')">前往我的网盘</el-button>
        </template>
      </el-result>
    </div>

    <!-- 场景四：分享仍在列表但已过有效期，禁止继续浏览与下载 -->
    <div v-else-if="expired && share" class="share-status">
      <el-result
        icon="warning"
        title="分享已过期"
        :sub-title="`${share.root.name} 的有效期已结束，文件不再允许下载。请联系分享人重新分享。`"
      >
        <template #extra>
          <el-button @click="goManualExtract">重新输入提取码</el-button>
          <el-button type="primary" @click="router.push('/disk')">前往我的网盘</el-button>
        </template>
      </el-result>
    </div>

    <!-- 场景五：提取成功展示文件 -->
    <template v-else-if="share">
      <div class="share-head">
        <div class="share-meta">
          <h1 class="share-name">{{ share.root.name }}</h1>
          <div class="share-tags">
            <span class="expire-tag" :class="{ 'is-permanent': !share.expiresAt }">
              {{ share.expiresAt ? `有效期至 ${new Date(share.expiresAt).toLocaleString()}` : '长期有效' }}
            </span>
            <span class="type-badge">{{ share.root.entryType === 'folder' ? '目录分享' : '单文件分享' }}</span>
          </div>
        </div>

        <div class="share-actions">
          <el-button plain @click="goManualExtract">
            <el-icon><ArrowLeft /></el-icon>
            <span>提取其他文件</span>
          </el-button>
          <el-button
            v-if="share.root.entryType === 'file'"
            type="primary"
            :loading="downloadingId === share.root.id"
            @click="download(share.root)"
          >
            <el-icon><Download /></el-icon>
            <span>下载此文件</span>
          </el-button>
        </div>
      </div>

      <!-- 面包屑路径（目录分享） -->
      <div v-if="crumbs.length > 1" class="share-crumbs">
        <button
          v-for="(item, index) in crumbs"
          :key="item.id ?? 'root'"
          type="button"
          class="crumb-btn"
          :class="{ 'is-current': index === crumbs.length - 1 }"
          @click="goCrumb(index)"
        >
          {{ item.name }}
          <span v-if="index < crumbs.length - 1" class="crumb-sep">/</span>
        </button>
      </div>

      <!-- 单文件且无子项时的大卡片 -->
      <template v-if="share.root.entryType === 'file' && !share.entries.length">
        <div class="single-file-box">
          <div class="single-file-info">
            <el-icon :size="40" color="#1890ff"><Document /></el-icon>
            <div class="single-file-text">
              <span class="file-name">{{ share.root.name }}</span>
              <span class="file-size">{{ formatSize(share.root.fileSize) }}</span>
            </div>
          </div>
          <el-button
            type="primary"
            size="large"
            :loading="downloadingId === share.root.id"
            @click="download(share.root)"
          >
            <el-icon><Download /></el-icon>
            <span>下载文件 ({{ formatSize(share.root.fileSize) }})</span>
          </el-button>
        </div>
      </template>

      <!-- 目录或者多文件列表 -->
      <template v-else>
        <StateEmpty v-if="!share.entries.length" description="该目录为空" />
        <div v-else class="share-table">
          <div class="table-head">
            <span>文件名称</span>
            <span>大小</span>
            <span>操作</span>
          </div>
          <div v-for="entry in share.entries" :key="entry.id" class="share-row">
            <button
              type="button"
              class="entry-name-btn"
              :class="{ 'is-clickable': entry.entryType === 'folder' }"
              @click="openFolder(entry)"
            >
              <el-icon class="entry-icon" :size="18" :color="entry.entryType === 'folder' ? '#faad14' : '#1890ff'">
                <Folder v-if="entry.entryType === 'folder'" />
                <Document v-else />
              </el-icon>
              <span class="entry-text">{{ entry.name }}</span>
            </button>
            <span class="entry-size">{{ entry.entryType === 'file' ? formatSize(entry.fileSize) : '—' }}</span>
            <div class="entry-actions">
              <el-button
                v-if="entry.entryType === 'file'"
                link
                type="primary"
                :loading="downloadingId === entry.id"
                @click="download(entry)"
              >
                下载
              </el-button>
              <span v-else class="folder-hint" @click="openFolder(entry)">打开</span>
            </div>
          </div>
        </div>
      </template>
    </template>
  </PageContainer>
</template>

<style scoped>
.extract-portal {
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 40px 16px 80px;
}

.extract-card {
  width: 100%;
  max-width: 540px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 16px;
  padding: 36px 32px;
  text-align: center;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.04);
}

.portal-icon-wrap {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: rgba(0, 174, 236, 0.1);
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 16px;
}

.portal-title {
  margin: 0 0 8px;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
}

.portal-sub {
  margin: 0 0 24px;
  font-size: 14px;
  color: var(--text-secondary);
}

.extract-form {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
}

.extract-btn {
  flex-shrink: 0;
  padding: 0 24px;
}

.extract-tips {
  text-align: left;
  background: var(--el-fill-color-light);
  border-radius: 8px;
  padding: 12px 14px;
  font-size: 12px;
  color: var(--text-secondary);
  line-height: 1.6;
}

.extract-tips p {
  margin: 0;
}

.extract-tips code {
  color: var(--el-color-primary);
  font-family: inherit;
}

.share-status {
  padding: 24px 0;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
  background: var(--bg-card);
}

.share-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.share-name {
  margin: 0 0 8px;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
}

.share-tags {
  display: flex;
  gap: 8px;
  align-items: center;
}

.expire-tag {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 4px;
  background: var(--el-fill-color-light);
  color: var(--text-secondary);
}

.expire-tag.is-permanent {
  background: rgba(82, 196, 26, 0.1);
  color: #52c41a;
}

.type-badge {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 4px;
  background: rgba(0, 174, 236, 0.1);
  color: #00aeec;
}

.share-actions {
  display: flex;
  gap: 10px;
  align-items: center;
  flex-shrink: 0;
}

.share-crumbs {
  margin-bottom: 12px;
  padding: 10px 14px;
  border: 1px solid var(--el-border-color-lighter);
  background: var(--bg-card);
  border-radius: 8px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}

.crumb-btn {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--el-color-primary);
  font-size: 13px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.crumb-btn.is-current {
  color: var(--text-regular);
  cursor: default;
}

.crumb-sep {
  color: var(--text-secondary);
  margin-left: 2px;
}

.single-file-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24px;
  border: 1px solid var(--el-border-color-lighter);
  background: var(--bg-card);
  border-radius: 12px;
}

.single-file-info {
  display: flex;
  align-items: center;
  gap: 16px;
}

.single-file-text {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.file-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.file-size {
  font-size: 13px;
  color: var(--text-secondary);
}

.share-table {
  border: 1px solid var(--el-border-color-lighter);
  background: var(--bg-card);
  border-radius: 8px;
  overflow: hidden;
}

.table-head {
  display: grid;
  grid-template-columns: minmax(260px, 1fr) 140px 100px;
  align-items: center;
  min-height: 44px;
  padding: 0 16px;
  background: var(--el-fill-color-light);
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 500;
}

.share-row {
  display: grid;
  grid-template-columns: minmax(260px, 1fr) 140px 100px;
  align-items: center;
  min-height: 48px;
  padding: 0 16px;
  border-top: 1px solid var(--el-border-color-lighter);
  font-size: 14px;
}

.entry-name-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  border: 0;
  background: transparent;
  color: var(--text-primary);
  text-align: left;
  cursor: default;
  padding: 0;
}

.entry-name-btn.is-clickable {
  cursor: pointer;
}

.entry-name-btn.is-clickable:hover .entry-text {
  color: var(--el-color-primary);
}

.entry-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.entry-size {
  color: var(--text-secondary);
  font-size: 13px;
}

.entry-actions {
  display: flex;
  align-items: center;
}

.folder-hint {
  color: var(--el-color-primary);
  font-size: 13px;
  cursor: pointer;
}

.folder-hint:hover {
  text-decoration: underline;
}

@media (max-width: 768px) {
  .share-head {
    flex-direction: column;
    align-items: stretch;
  }

  .single-file-box {
    flex-direction: column;
    gap: 16px;
    align-items: flex-start;
  }

  .table-head, .share-row {
    grid-template-columns: minmax(180px, 1fr) 80px 70px;
  }
}
</style>
