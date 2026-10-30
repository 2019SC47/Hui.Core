<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { showConfirmDialog, showToast } from 'vant';

import * as diskApi from '@/api/modules/disk';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import type { DiskEntryDto } from '@/api/modules/disk';
import { fileIconOf, formatBytes } from '@/utils/disk';
import { formatDateTime } from '@/utils/format';

const goBack = useNavBack();

/** Core 回收站没有分页契约（只有 GET recycle-bin 整表端点），这里据实整表渲染，不做假分页 */
const entries = ref<DiskEntryDto[]>([]);
const loading = ref(true);
const error = ref(false);
const busy = ref('');
const emptying = ref(false);

async function load() {
  loading.value = true;
  error.value = false;
  try {
    entries.value = await diskApi.getRecycleBin();
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function restore(entry: DiskEntryDto) {
  if (busy.value || emptying.value) {
    return;
  }
  busy.value = entry.id;
  try {
    await diskApi.restoreEntry(entry.id);
    entries.value = entries.value.filter((item) => item.id !== entry.id);
    showToast('已还原到原位置');
  } catch {
    // 失败提示由 http 层统一 Toast，条目保留在回收站
  } finally {
    busy.value = '';
  }
}

/**
 * 彻底删除与清空都是不可逆动作，文案里点名对象与后果；
 * 与「删除（移入回收站）」在词上严格区分，避免误当回收站操作。
 */
async function purge(entry: DiskEntryDto) {
  if (busy.value || emptying.value) {
    return;
  }
  busy.value = entry.id;
  try {
    await showConfirmDialog({
      title: '彻底删除',
      message: `“${entry.name}”将从回收站永久删除，彻底删除后无法恢复。`,
      confirmButtonText: '彻底删除',
      confirmButtonColor: '#ee0a24',
    });
  } catch {
    busy.value = '';
    return;
  }
  try {
    await diskApi.permanentlyDeleteEntry(entry.id);
    entries.value = entries.value.filter((item) => item.id !== entry.id);
    showToast('已彻底删除');
  } catch {
    // 失败提示由 http 层统一 Toast，条目保留在回收站
  } finally {
    busy.value = '';
  }
}

async function emptyAll() {
  if (busy.value || emptying.value) {
    return;
  }
  emptying.value = true;
  try {
    await showConfirmDialog({
      title: '清空回收站',
      message: `回收站里 ${entries.value.length} 条内容将被永久删除，彻底删除后无法恢复。`,
      confirmButtonText: '清空回收站',
      confirmButtonColor: '#ee0a24',
    });
  } catch {
    emptying.value = false;
    return;
  }
  try {
    await diskApi.emptyRecycleBin();
    entries.value = [];
    showToast('回收站已清空');
  } catch {
    // 失败提示由 http 层统一 Toast，列表保持原样
  } finally {
    emptying.value = false;
  }
}
</script>

<template>
  <div class="recycle-page">
    <van-nav-bar title="回收站" left-arrow fixed placeholder @click-left="goBack">
      <template #right>
        <button
          class="nav-action nav-action--danger"
          :disabled="emptying || !entries.length"
          @click="emptyAll"
        >
          {{ emptying ? '清空中…' : '清空' }}
        </button>
      </template>
    </van-nav-bar>

    <p class="recycle-hint">删除的内容在这里保留，可随时还原；彻底删除后无法恢复。</p>

    <main class="recycle-body">
      <StateBlock
        :loading="loading"
        :error="error"
        :empty="!loading && !error && entries.length === 0"
        empty-text="回收站是空的"
        @retry="load"
      >
        <div class="recycle-list">
          <div v-for="entry in entries" :key="entry.id" class="recycle-row">
            <van-icon :name="fileIconOf(entry)" size="22" class="recycle-icon" />
            <div class="recycle-main">
              <p class="recycle-name">{{ entry.name }}</p>
              <p class="recycle-meta">
                <span v-if="entry.entryType === 'file'" class="num">{{ formatBytes(entry.fileSize ?? 0) }}</span>
                <span v-else>目录</span>
                <span> · 删除于 {{ formatDateTime(entry.deletedAt) }}</span>
              </p>
            </div>
            <div class="recycle-ops">
              <button
                type="button"
                class="recycle-op"
                :disabled="busy === entry.id || emptying"
                @click="restore(entry)"
              >
                还原
              </button>
              <button
                type="button"
                class="recycle-op recycle-op--danger"
                :disabled="busy === entry.id || emptying"
                @click="purge(entry)"
              >
                {{ busy === entry.id ? '处理中…' : '彻底删除' }}
              </button>
            </div>
          </div>
        </div>
      </StateBlock>
    </main>
  </div>
</template>

<style scoped>
.recycle-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

.recycle-hint {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.recycle-body {
  padding: var(--h5-gap-md) var(--h5-gap-lg) 0;
}

.recycle-list {
  overflow: hidden;
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-card);
  background: var(--h5-card);
}

.recycle-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  min-height: 56px;
  padding: 8px var(--h5-gap-md);
  border-bottom: 1px solid var(--h5-hairline);
}

.recycle-row:last-child {
  border-bottom: 0;
}

.recycle-icon {
  flex: none;
  color: var(--h5-text-secondary);
}

.recycle-main {
  flex: 1;
  min-width: 0;
}

.recycle-name {
  overflow: hidden;
  margin: 0;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 15px;
  line-height: 22px;
}

.recycle-meta {
  margin: 2px 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.recycle-ops {
  display: flex;
  flex: none;
  gap: var(--h5-gap-md);
}

.recycle-op {
  padding: 5px 10px;
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-pill);
  background: transparent;
  color: var(--h5-text-secondary);
  font-size: 12px;
  line-height: 18px;
}

.recycle-op:active {
  background: var(--h5-fill);
}

.recycle-op[disabled] {
  opacity: 0.5;
}

.recycle-op--danger {
  border-color: var(--h5-danger);
  color: var(--h5-danger);
}

.nav-action--danger {
  color: var(--h5-danger);
}

.nav-action[disabled] {
  opacity: 0.4;
}
</style>
