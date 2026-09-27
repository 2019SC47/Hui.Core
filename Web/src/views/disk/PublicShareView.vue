<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { Document, Folder } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import * as diskApi from '@/api/modules/disk';
import type { DiskEntryDto, PublicDiskShareDto } from '@/types/disk';

interface FolderCrumb { id: string | null; name: string }

const route = useRoute();
const token = computed(() => route.params.token as string);
const share = ref<PublicDiskShareDto | null>(null);
const loading = ref(true);
const failed = ref(false);
const crumbs = ref<FolderCrumb[]>([]);

const currentParentId = computed(() => crumbs.value[crumbs.value.length - 1]?.id ?? null);

function formatSize(size?: number | null): string {
  if (!size) return '—';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`;
  return `${(size / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

async function load(parentId?: string | null) {
  loading.value = true;
  failed.value = false;
  try {
    share.value = await diskApi.getPublicShare(token.value, parentId);
    if (!crumbs.value.length && share.value.root.entryType === 'folder') {
      crumbs.value = [{ id: share.value.root.id, name: share.value.root.name }];
    }
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function openFolder(entry: DiskEntryDto) {
  if (entry.entryType !== 'folder') return;
  crumbs.value.push({ id: entry.id, name: entry.name });
  await load(entry.id);
}

async function goCrumb(index: number) {
  crumbs.value = crumbs.value.slice(0, index + 1);
  await load(currentParentId.value);
}

async function download(entry: DiskEntryDto) {
  const blob = await diskApi.downloadPublicFile(token.value, entry.id);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = entry.name;
  anchor.click();
  URL.revokeObjectURL(url);
}

onMounted(() => load());
</script>

<template>
  <PageContainer>
    <StateLoading v-if="loading" :rows="8" />
    <StateError v-else-if="failed" @retry="load(currentParentId)" />

    <template v-else-if="share">
      <div class="share-head">
        <div>
          <h1>{{ share.root.name }}</h1>
          <p>{{ share.expiresAt ? `有效期至 ${new Date(share.expiresAt).toLocaleString()}` : '长期有效' }}</p>
        </div>
      </div>

      <div v-if="crumbs.length" class="share-crumbs">
        <button v-for="(item, index) in crumbs" :key="item.id ?? 'root'" type="button" @click="goCrumb(index)">
          {{ item.name }}<span v-if="index < crumbs.length - 1"> / </span>
        </button>
      </div>

      <template v-if="share.root.entryType === 'file' && !share.entries.length">
        <div class="single-file">
          <span>📄 {{ share.root.name }}</span>
          <el-button type="primary" @click="download(share.root)">下载文件</el-button>
        </div>
      </template>

      <template v-else>
        <StateEmpty v-if="!share.entries.length" description="目录为空" />
        <div v-else class="share-list">
          <div v-for="entry in share.entries" :key="entry.id" class="share-row">
            <button type="button" class="entry-name" @click="openFolder(entry)">
              <el-icon class="entry-icon" :size="16" :color="entry.entryType === 'folder' ? '#faad14' : '#1890ff'">
                <Folder v-if="entry.entryType === 'folder'" />
                <Document v-else />
              </el-icon>
              {{ entry.name }}
            </button>
            <span>{{ entry.entryType === 'file' ? formatSize(entry.fileSize) : '—' }}</span>
            <el-button v-if="entry.entryType === 'file'" link @click="download(entry)">下载</el-button>
          </div>
        </div>
      </template>
    </template>
  </PageContainer>
</template>

<style scoped>
.share-head { margin-bottom: 16px; }
.share-head h1 { margin: 0; font-size: 22px; }
.share-head p { margin: 6px 0 0; color: var(--text-secondary); font-size: 13px; }
.share-crumbs { margin-bottom: 10px; padding: 10px 12px; border: 1px solid var(--el-border-color-lighter); background: var(--bg-card); }
.share-crumbs button { padding: 0; border: 0; background: transparent; color: var(--el-color-primary); cursor: pointer; }
.single-file { display: flex; align-items: center; justify-content: space-between; padding: 18px; border: 1px solid var(--el-border-color-lighter); background: var(--bg-card); }
.share-list { border: 1px solid var(--el-border-color-lighter); background: var(--bg-card); }
.share-row { min-height: 48px; display: grid; grid-template-columns: minmax(220px, 1fr) 120px 80px; align-items: center; gap: 12px; padding: 0 14px; border-top: 1px solid var(--el-border-color-lighter); }
.share-row:first-child { border-top: 0; }
.entry-name { min-width: 0; overflow: hidden; border: 0; background: transparent; color: var(--text-primary); text-align: left; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
</style>
