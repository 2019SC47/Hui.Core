<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { showToast } from 'vant';

import * as activityApi from '@/api/modules/activity';
import ActivityRow from '@/components/ActivityRow.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import type { FavoriteFolderDto, UserContentActivityDto } from '@/types/activity';

const route = useRoute();
const goBack = useNavBack();
const folderId = computed(() => String(route.params.id));
const folder = ref<FavoriteFolderDto>();
const pickerVisible = ref(false);
const candidateLoading = ref(false);
const candidateError = ref(false);
const candidates = ref<UserContentActivityDto[]>([]);
const actingKey = ref('');

const { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh, drop } =
  usePagedList<UserContentActivityDto>((pageIndex, pageSize) => activityApi.getFavoriteFolderItems(folderId.value, { pageIndex, pageSize }));

async function loadFolder(): Promise<void> {
  folder.value = (await activityApi.getFavoriteFolders()).find((item) => item.id === folderId.value);
}

function itemKey(item: UserContentActivityDto) {
  return `${item.contentType}-${item.contentId}`;
}

async function openPicker(): Promise<void> {
  if (candidateLoading.value) {
    return;
  }
  pickerVisible.value = true;
  candidateLoading.value = true;
  candidateError.value = false;
  try {
    const [favorites, folderItems] = await Promise.all([
      activityApi.getFavorites({ pageIndex: 1, pageSize: 100 }),
      activityApi.getFavoriteFolderItems(folderId.value, { pageIndex: 1, pageSize: 100 }),
    ]);
    const existing = new Set(folderItems.items.map((item) => `${item.contentType}:${item.contentId}`));
    candidates.value = favorites.items.filter((item) => item.available && !existing.has(`${item.contentType}:${item.contentId}`));
  } catch {
    candidates.value = [];
    candidateError.value = true;
  } finally {
    candidateLoading.value = false;
  }
}

async function add(item: UserContentActivityDto): Promise<void> {
  if (actingKey.value) {
    return;
  }
  actingKey.value = itemKey(item);
  try {
    await activityApi.addFavoriteFolderItem(folderId.value, item.contentType, item.contentId);
    await reload();
    await loadFolder();
    candidates.value = candidates.value.filter((row) => itemKey(row) !== itemKey(item));
    showToast('已加入收藏夹');
  } catch {
    // 写入或回读失败都保留候选，不提示已加入
  } finally {
    actingKey.value = '';
  }
}

async function remove(item: UserContentActivityDto): Promise<void> {
  if (actingKey.value) {
    return;
  }
  actingKey.value = itemKey(item);
  try {
    await activityApi.removeFavoriteFolderItem(folderId.value, item.contentType, item.contentId);
    drop((row) => itemKey(row) === itemKey(item));
    await loadFolder();
    showToast('已移出收藏夹');
  } catch {
    // 失败保留夹内这一行
  } finally {
    actingKey.value = '';
  }
}

onMounted(loadFolder);
</script>

<template>
  <div class="folder-detail-page">
    <van-nav-bar :title="folder?.name || '收藏夹'" left-arrow fixed placeholder @click-left="goBack">
      <template #right><button class="nav-action" @click="openPicker">添加</button></template>
    </van-nav-bar>
    <main class="folder-detail-body">
      <div v-if="folder" class="folder-summary"><strong>{{ folder.name }}</strong><span>{{ totalCount }} 条</span><p v-if="folder.description">{{ folder.description }}</p></div>
      <van-pull-refresh v-model="refreshing" @refresh="refresh">
        <StateBlock :loading="!loaded && !error" :error="error && !items.length" :empty="loaded && !error && items.length === 0" empty-text="收藏夹还是空的" @retry="reload">
          <van-list v-model:loading="loading" v-model:error="error" :immediate-check="false" :finished="finished" finished-text="没有更多了" @load="load">
            <div v-for="item in items" :key="`${item.contentType}-${item.contentId}`" class="folder-item">
              <ActivityRow :item="item" action="收藏于" />
              <button
                class="remove-action"
                type="button"
                :disabled="actingKey === `${item.contentType}-${item.contentId}`"
                @click="remove(item)"
              >
                {{ actingKey === `${item.contentType}-${item.contentId}` ? '正在移出' : '移出收藏夹' }}
              </button>
            </div>
          </van-list>
        </StateBlock>
      </van-pull-refresh>
    </main>

    <van-action-sheet v-model:show="pickerVisible" title="从我的收藏中添加">
      <div class="picker-body">
        <StateBlock
          :loading="candidateLoading"
          :error="candidateError"
          :empty="!candidateLoading && !candidateError && candidates.length === 0"
          empty-text="没有可添加的收藏"
          @retry="openPicker"
        >
          <button
            v-for="item in candidates"
            :key="`${item.contentType}-${item.contentId}`"
            class="candidate-row"
            type="button"
            :disabled="!!actingKey"
            @click="add(item)"
          >
            <span>{{ item.title || '未命名内容' }}</span>
            <small>{{ actingKey === `${item.contentType}-${item.contentId}` ? '正在加入' : item.contentType }}</small>
          </button>
        </StateBlock>
      </div>
    </van-action-sheet>
  </div>
</template>

<style scoped>
.folder-detail-page { min-height: 100%; background: var(--h5-bg); }
.folder-detail-body { padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-page-bottom); }
.folder-summary { margin-bottom: 12px; padding: 14px 16px; border: 1px solid var(--h5-border); border-radius: var(--h5-radius-card); background: var(--h5-card); }
.folder-summary strong { font-size: 16px; }
.folder-summary span { margin-left: 8px; color: var(--h5-text-tertiary); font-size: 12px; }
.folder-summary p { margin: 6px 0 0; color: var(--h5-text-secondary); font-size: 13px; }
.folder-item { overflow: hidden; border: 1px solid var(--h5-border); border-radius: var(--h5-radius-card); background: var(--h5-card); }
.folder-item + .folder-item { margin-top: 10px; }
.folder-item :deep(.activity-item) { border-bottom: 0; }
.remove-action, .nav-action { border: 0; background: none; font: inherit; }
.remove-action { display: block; margin: 0 16px 10px auto; color: var(--h5-danger); font-size: 13px; }
.remove-action:disabled { opacity: 0.45; }
.nav-action { color: var(--h5-text-secondary); }
.picker-body { max-height: 60vh; padding: 0 16px calc(16px + env(safe-area-inset-bottom)); overflow-y: auto; }
.candidate-row { display: flex; align-items: center; justify-content: space-between; width: 100%; min-height: 48px; padding: 0; border: 0; border-bottom: 1px solid var(--h5-hairline); background: none; color: var(--h5-text); text-align: left; font: inherit; }
.candidate-row small { color: var(--h5-text-tertiary); }
</style>
