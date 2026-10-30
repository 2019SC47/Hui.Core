<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showToast } from 'vant';

import * as diskApi from '@/api/modules/disk';
import type { DiskEntryDto, PublicDiskShareDto } from '@/api/modules/disk';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { extractShareToken, fileIconOf, formatBytes, isShareExpired, shareExpireText } from '@/utils/disk';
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
const expired = ref(false);

const token = computed(() => String(route.params.token ?? '').toLowerCase());
const rootIsFolder = computed(() => share.value?.root.entryType === 'folder');
/** 根是文件时列表为空，此时只展示根文件本身 */
const rows = computed(() => (rootIsFolder.value ? (share.value?.entries ?? []) : []));

/** 提取码切换、重复提取或钻取返回时，只有最后一次请求能写界面 */
let ticket = 0;

async function requestShare(
  parentId: string | undefined,
  onSuccess: (result: PublicDiskShareDto) => void,
  onFailure: () => void,
) {
  const current = ++ticket;
  loading.value = true;
  try {
    const result = await diskApi.getPublicShare(token.value, parentId);
    if (current !== ticket) {
      return;
    }
    expired.value = isShareExpired(result.expiresAt, Date.now());
    onSuccess(result);
  } catch {
    // 失效、被撤销或越界的文案由拦截器 toast，这里只决定是否保留当前层
    if (current === ticket) {
      onFailure();
    }
  } finally {
    if (current === ticket) {
      loading.value = false;
    }
  }
}

async function load() {
  if (!token.value) {
    share.value = null;
    trail.value = [];
    failed.value = false;
    expired.value = false;
    return;
  }
  failed.value = false;
  share.value = null;
  trail.value = [];
  await requestShare(
    undefined,
    (result) => {
      share.value = result;
      trail.value = result.root.entryType === 'folder' ? [result.root] : [];
    },
    () => {
      failed.value = true;
    },
  );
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

/** 过期时间到达后不再发浏览/下载请求，避免把服务端 403 当成普通网络失败 */
function blockIfExpired(): boolean {
  if (!expired.value && isShareExpired(share.value?.expiresAt ?? null, Date.now())) {
    expired.value = true;
  }
  if (expired.value) {
    showToast('分享已过期，链接不可再使用');
    return true;
  }
  return false;
}

async function openFolder(entry: DiskEntryDto) {
  if (loading.value || !share.value || blockIfExpired()) return;
  await requestShare(
    entry.id,
    (result) => {
      share.value = result;
      trail.value = [...trail.value, entry];
    },
    () => undefined,
  );
}

/** 面包屑回退：depth 0 是分享根（不带 parentId），其后是各级目录本身 */
async function goToDepth(depth: number) {
  if (loading.value || depth < 0 || depth >= trail.value.length || blockIfExpired()) return;
  const node = trail.value[depth];
  await requestShare(
    depth === 0 ? undefined : node.id,
    (result) => {
      share.value = result;
      trail.value = trail.value.slice(0, depth + 1);
    },
    () => undefined,
  );
}

async function download(entry: DiskEntryDto) {
  if (downloadingId.value) return;
  if (blockIfExpired()) return;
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
              :disabled="loading || expired"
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

          <button
            v-else
            type="button"
            class="share-save"
            :disabled="expired || Boolean(downloadingId)"
            @click="download(share.root)"
          >
            {{ expired ? '分享已过期' : downloadingId ? '下载中…' : '下载文件' }}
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
