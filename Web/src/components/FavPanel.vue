<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';

import { getFavoriteFolders, getFavorites } from '@/api/modules/activity';
import { favFolders as mockFolders, favVideos as mockVideos, makeCover } from '@/mock/portal';
import { useAuthStore } from '@/stores/auth';
import type { FavoriteFolderDto, UserContentActivityDto } from '@/types/activity';

const router = useRouter();
const auth = useAuthStore();

interface PanelFolder {
  id: string;
  name: string;
  count: number;
  cover: string;
}

interface PanelItem {
  id: string;
  contentType: string;
  contentId: string;
  title: string;
  cover: string;
  up: string;
}

const folders = ref<PanelFolder[]>(
  mockFolders.map((f) => ({ id: String(f.id), name: f.name, count: f.count, cover: f.cover })),
);
const recentItems = ref<PanelItem[]>(
  mockVideos.map((v) => ({
    id: String(v.id),
    contentType: 'video',
    contentId: String(v.id),
    title: v.title,
    cover: v.cover,
    up: v.up,
  })),
);

async function loadData() {
  if (!auth.isLogin) return;
  try {
    const realFolders = await getFavoriteFolders();
    if (realFolders && realFolders.length > 0) {
      folders.value = realFolders.slice(0, 4).map((f: FavoriteFolderDto) => ({
        id: f.id,
        name: f.name,
        count: f.count,
        cover: f.cover || makeCover(60),
      }));
    }
    const realFavs = await getFavorites({ pageIndex: 1, pageSize: 3 });
    if (realFavs && realFavs.items.length > 0) {
      recentItems.value = realFavs.items.map((x: UserContentActivityDto) => ({
        id: `${x.contentType}-${x.contentId}`,
        contentType: x.contentType,
        contentId: x.contentId,
        title: x.title || '无标题',
        cover: x.cover || makeCover(70),
        up: x.authorName || '未知用户',
      }));
    }
  } catch {
    /* fallback to mock */
  }
}

function openFolder(id: string) {
  router.push({ path: '/favorites', query: { folder: id } });
}

function openItem(item: PanelItem) {
  if (item.contentType === 'video') {
    router.push(`/video/${item.contentId}`);
  } else if (item.contentType === 'blog') {
    router.push(`/blog/${item.contentId}`);
  } else if (item.contentType === 'forum') {
    router.push(`/forum/topic/${item.contentId}`);
  } else {
    router.push(`/video/${item.contentId}`);
  }
}

function openAll() {
  router.push('/favorites');
}

watch(() => auth.isLogin, () => void loadData());
onMounted(() => void loadData());
</script>

<template>
  <div class="fav-panel">
    <div class="panel-head">我的收藏</div>
    <button
      v-for="folder in folders"
      :key="folder.id"
      type="button"
      class="fav-row"
      @click="openFolder(folder.id)"
    >
      <img class="row-cover" :src="folder.cover" :alt="folder.name" />
      <span class="row-main">
        <span class="row-name">{{ folder.name }}</span>
        <span class="row-sub">{{ folder.count }} 个内容</span>
      </span>
    </button>

    <div class="panel-divider" />

    <div class="panel-head">最近收藏</div>
    <button
      v-for="item in recentItems"
      :key="item.id"
      type="button"
      class="fav-row"
      @click="openItem(item)"
    >
      <img class="row-cover" :src="item.cover" :alt="item.title" />
      <span class="row-main">
        <span class="row-name">{{ item.title }}</span>
        <span class="row-sub">{{ item.up }}</span>
      </span>
    </button>

    <div class="panel-divider" />

    <button type="button" class="panel-more" @click="openAll">查看全部收藏</button>
  </div>
</template>

<style scoped>
.fav-panel {
  width: 300px;
  padding: 12px;
  background: var(--bg-card);
  border-radius: 10px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.14);
  color: var(--text-primary);
}

.panel-head {
  padding: 4px 6px 8px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.panel-divider {
  height: 1px;
  margin: 10px 2px;
  background: var(--el-border-color-lighter);
}

.fav-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 6px;
  border: none;
  background: transparent;
  border-radius: 8px;
  text-align: left;
  cursor: pointer;
}

.fav-row:hover {
  background: var(--el-fill-color-light);
}

.row-cover {
  width: 56px;
  height: 38px;
  border-radius: 4px;
  object-fit: cover;
  flex-shrink: 0;
}

.row-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.row-name {
  font-size: 13px;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.row-sub {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.panel-more {
  width: 100%;
  padding: 8px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--el-color-primary);
  font-size: 13px;
  cursor: pointer;
}

.panel-more:hover {
  background: var(--el-color-primary-light-9);
}
</style>
