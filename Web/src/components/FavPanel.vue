<script setup lang="ts">
import { useRouter } from 'vue-router';

import { favFolders, favVideos } from '@/mock/portal';

const router = useRouter();

function openFolder(id: number) {
  router.push({ path: '/favorites', query: { folder: String(id) } });
}

function openVideo(id: number) {
  router.push(`/video/${id}`);
}

function openAll() {
  router.push('/favorites');
}
</script>

<template>
  <div class="fav-panel">
    <div class="panel-head">我的收藏</div>
    <button
      v-for="folder in favFolders"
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
      v-for="video in favVideos"
      :key="video.id"
      type="button"
      class="fav-row"
      @click="openVideo(video.id)"
    >
      <img class="row-cover" :src="video.cover" :alt="video.title" />
      <span class="row-main">
        <span class="row-name">{{ video.title }}</span>
        <span class="row-sub">{{ video.up }}</span>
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
