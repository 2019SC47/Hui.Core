<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showToast } from 'vant';

import * as diskApi from '@/api/modules/disk';
import type { DiskEntryDto, PublicDiskShareDto } from '@/api/modules/disk';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { extractShareToken, fileIconOf, formatBytes, shareExpireText } from '@/utils/disk';
import { formatDateTime } from '@/utils/format';

const route = useRoute();
const router = useRouter();
const goBack = useNavBack();

const pasted = ref('');
const loading = ref(false);
const failed = ref(false);
const share = ref<PublicDiskShareDto | null>(null);
/** 目录下钻栈：第 0 项是分享根，用于面包屑与逐层返回 */
const trail = ref<DiskEntryDto[]>([]);
const downloadingId = ref('');

const token = computed(() => String(route.params.token ?? '').toLowerCase());
const rootIsFolder = computed(() => share.value?.root.entryType === 'folder');
/** 根是文件时列表为空，此时只展示根文件本身 */
const rows = computed(() => (rootIsFolder.value ? (share.value?.entries ?? []) : []));

async function fetchEntries(parentId?: string): Promise<boolean> {
  loading.value = true;
  try {
    share.value = await diskApi.getPublicShare(token.value, parentId);
    return true;
  } catch {
    // 失效、被撤销或越界的文案由拦截器 toast，这里只决定是否保留当前层
    return false;
  } finally {
    loading.value = false;
  }
}

async function load() {
  if (!token.value) {
    share.value = null;
    trail.value = [];
    failed.value = false;
    return;
  }
  failed.value = false;
  const ok = await fetchEntries();
  if (!ok) {
    share.value = null;
    trail.value = [];
    failed.value = true;
    return;
  }
  const root = share.value!.root;
  trail.value = root.entryType === 'folder' ? [root] : [];
}

watch(token, () => void load(), { immediate: true });

function submit() {
  const parsed = extractShareToken(pasted.value);
  if (!parsed) {
    showToast('请输入分享链接或提取码');
    return;
  }
  pasted.value = '';
  if (parsed === token.value) void load();
  else void router.push({ name: 'disk-share', params: { token: parsed } });
}

async function openFolder(entry: DiskEntryDto) {
  if (loading.value || !share.value) return;
  if (await fetchEntries(entry.id)) trail.value = [...trail.value, entry];
}

/** 面包屑回退：depth 0 是分享根（不带 parentId），其后是各级目录本身 */
async function goToDepth(depth: number) {
  if (loading.value || depth < 0 || depth >= trail.value.length) return;
  const node = trail.value[depth];
  if (await fetchEntries(depth === 0 ? undefined : node.id)) trail.value = trail.value.slice(0, depth + 1);
}

async function download(entry: DiskEntryDto) {
  if (downloadingId.value) return;
  if (!entry.contentUrl) {
    showToast('该文件暂不可下载');
    return;
  }
  downloadingId.value = entry.id;
  try {
    await diskApi.downloadSharedFile(entry);
  } catch {
    // 失败原因（权限、断流）由拦截器提示，这里不叠加文案
  } finally {
    downloadingId.value = '';
  }
}
</script>

<template>
  <div class="share-page">
    <van-nav-bar title="分享提取" left-arrow fixed placeholder @click-left="goBack" />

    <section class="share-entry">
      <van-field
        v-model="pasted"
        placeholder="粘贴分享链接或提取码"
        maxlength="200"
        @keyup.enter="submit"
      >
        <template #button>
          <van-button size="small" type="primary" :disabled="!pasted.trim()" @click="submit">提取</van-button>
        </template>
      </van-field>
      <p class="share-hint">本站分享链接形如 /disk/share/&lt;提取码&gt;，直接在浏览器打开即可进入本页。</p>
    </section>

    <main class="share-body">
      <StateBlock
        :loading="loading && !share"
        :error="failed"
        :empty="!token && !share"
        empty-text="粘贴分享链接后提取文件"
        @retry="load"
      >
        <section v-if="share" class="share-card">
          <header class="share-root">
            <van-icon :name="fileIconOf(share.root)" size="22" class="share-root-icon" />
            <div class="share-root-main">
              <p class="share-root-name">{{ share.root.name }}</p>
              <p class="share-root-meta">
                <span>{{ rootIsFolder ? '分享目录' : '分享文件' }}</span>
                <span v-if="share.root.entryType === 'file'"> · <span class="num">{{ formatBytes(share.root.fileSize ?? 0) }}</span></span>
                <span> · {{ shareExpireText(share.expiresAt, Date.now()) }}</span>
              </p>
            </div>
          </header>

          <nav v-if="rootIsFolder" class="share-crumb" aria-label="分享目录路径">
            <template v-for="(node, index) in trail" :key="node.id">
              <span v-if="index" class="share-crumb-sep">/</span>
              <button
                type="button"
                :class="{ 'share-crumb--on': index === trail.length - 1 }"
                @click="goToDepth(index)"
              >
                {{ index === 0 ? '分享目录' : node.name }}
              </button>
            </template>
          </nav>

          <div v-if="rootIsFolder" class="share-list">
            <button
              v-for="entry in rows"
              :key="entry.id"
              type="button"
              class="share-row"
              :disabled="loading"
              @click="entry.entryType === 'folder' ? openFolder(entry) : download(entry)"
            >
              <van-icon :name="fileIconOf(entry)" size="22" class="share-row-icon" />
              <span class="share-row-main">
                <span class="share-row-name">{{ entry.name }}</span>
                <span class="share-row-meta">
                  <template v-if="entry.entryType === 'file'">
                    <span class="num">{{ formatBytes(entry.fileSize ?? 0) }}</span>
                    <span class="share-row-dot">·</span>
                  </template>
                  <span>{{ formatDateTime(entry.updatedAt || entry.createdAt) }}</span>
                </span>
              </span>
              <van-icon
                v-if="entry.entryType === 'folder'"
                name="arrow"
                class="share-row-arrow"
              />
              <van-loading v-else-if="downloadingId === entry.id" size="18" />
              <van-icon v-else name="down" class="share-row-download" />
            </button>
            <p v-if="!rows.length" class="share-empty">该目录下没有内容</p>
          </div>

          <button v-else type="button" class="share-save" :disabled="Boolean(downloadingId)" @click="download(share.root)">
            {{ downloadingId ? '下载中…' : '下载文件' }}
          </button>
        </section>
      </StateBlock>
    </main>
  </div>
</template>

<style scoped>
.share-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

.share-entry {
  padding: var(--h5-gap-md) var(--h5-gap-lg) 0;
}

.share-entry :deep(.van-field) {
  border-radius: var(--h5-radius-card);
}

.share-hint {
  margin: var(--h5-gap-sm) 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.share-body {
  padding: var(--h5-gap-md) var(--h5-gap-lg) 0;
}

.share-card {
  overflow: hidden;
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-card);
  background: var(--h5-card);
}

.share-root {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-md);
  border-bottom: 1px solid var(--h5-hairline);
}

.share-root-icon {
  flex: none;
  color: var(--h5-primary);
}

.share-root-main {
  min-width: 0;
}

.share-root-name {
  overflow: hidden;
  margin: 0;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 16px;
  line-height: 24px;
}

.share-root-meta {
  margin: 2px 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.share-crumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--h5-gap-xs);
  padding: var(--h5-gap-sm) var(--h5-gap-md);
  border-bottom: 1px solid var(--h5-hairline);
  background: var(--h5-fill);
}

.share-crumb button {
  max-width: 40vw;
  overflow: hidden;
  padding: 2px 6px;
  border: 0;
  border-radius: var(--h5-radius-chip);
  background: transparent;
  color: var(--h5-text-secondary);
  font-size: 12px;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.share-crumb--on {
  color: var(--h5-text);
  font-weight: 600;
}

.share-crumb-sep {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.share-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  width: 100%;
  min-height: 56px;
  padding: 8px var(--h5-gap-md);
  border: 0;
  border-bottom: 1px solid var(--h5-hairline);
  background: transparent;
  color: inherit;
  text-align: left;
}

.share-row:last-child {
  border-bottom: 0;
}

.share-row:active {
  background: var(--h5-fill);
}

.share-row-icon {
  flex: none;
  color: var(--h5-text-secondary);
}

.share-row-main {
  flex: 1;
  min-width: 0;
}

.share-row-name {
  display: block;
  overflow: hidden;
  font-size: 15px;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.share-row-meta {
  display: block;
  margin-top: 2px;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.share-row-dot {
  margin: 0 4px;
}

.share-row-arrow,
.share-row-download {
  flex: none;
  color: var(--h5-text-tertiary);
}

.share-empty {
  margin: 0;
  padding: var(--h5-gap-lg);
  color: var(--h5-text-tertiary);
  font-size: 13px;
  text-align: center;
}

.share-save {
  display: block;
  width: 100%;
  padding: 12px;
  border: 0;
  background: var(--h5-primary);
  color: var(--h5-on-cover);
  font-size: 15px;
}

.share-save:disabled {
  opacity: 0.6;
}
</style>
