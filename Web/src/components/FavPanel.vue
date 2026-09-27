<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { CaretRight } from '@element-plus/icons-vue';

import { getFavoriteFolders, getFavorites } from '@/api/modules/activity';
import { useAuthStore } from '@/stores/auth';

const router = useRouter();
const auth = useAuthStore();

interface FolderItem {
  id: string;
  name: string;
  count: number;
}

interface VideoFavItem {
  id: string;
  contentType?: string;
  title: string;
  cover: string;
  duration: string;
  up: string;
  contentId: string;
}

const folders = ref<FolderItem[]>([]);
const activeFolderId = ref('default');
const videoItems = ref<VideoFavItem[]>([]);

async function loadRealData() {
  if (!auth.isLogin) {
    folders.value = [];
    videoItems.value = [];
    return;
  }
  try {
    const realFolders = await getFavoriteFolders();
    if (realFolders && realFolders.length > 0) {
      folders.value = realFolders.map((f) => ({
        id: f.id,
        name: f.name,
        count: f.count || 0,
      }));
      activeFolderId.value = folders.value[0]?.id || 'default';
    } else {
      folders.value = [{ id: 'default', name: '默认收藏夹', count: 0 }];
      activeFolderId.value = 'default';
    }

    const realFavs = await getFavorites({ pageIndex: 1, pageSize: 6 });
    if (realFavs && realFavs.items && realFavs.items.length > 0) {
      videoItems.value = realFavs.items.map((x, i) => ({
        id: `${x.contentType}-${x.contentId}`,
        contentType: x.contentType,
        contentId: x.contentId,
        title: x.title || '收藏内容',
        cover: x.cover || '',
        duration: '10:24',
        up: x.authorName || '创作者',
      }));
    } else {
      videoItems.value = [];
    }
  } catch {
    folders.value = [{ id: 'default', name: '默认收藏夹', count: 0 }];
    videoItems.value = [];
  }
}

function selectFolder(id: string) {
  activeFolderId.value = id;
}

function openItem(item: VideoFavItem) {
  if (item.contentType === 'blog') {
    router.push(`/blog/${item.contentId}`);
  } else if (item.contentType === 'forum') {
    router.push(`/forum/topic/${item.contentId}`);
  } else {
    router.push(`/video/${item.contentId}`);
  }
}

function viewAll() {
  router.push({ path: '/favorites', query: { folder: activeFolderId.value } });
}

function playAll() {
  if (videoItems.value.length > 0) {
    openItem(videoItems.value[0]);
  } else {
    router.push('/favorites');
  }
}

watch(() => auth.isLogin, () => void loadRealData());
onMounted(() => void loadRealData());
</script>

<template>
  <div class="fav-panel-container">
    <div class="fav-body">
      <!-- 左侧：收藏夹列表 -->
      <div class="folder-list">
        <div
          v-for="folder in folders"
          :key="folder.id"
          class="folder-item"
          :class="{ active: folder.id === activeFolderId }"
          @click="selectFolder(folder.id)"
        >
          <span class="folder-name">{{ folder.name }}</span>
          <span class="folder-count">{{ folder.count }}</span>
        </div>
      </div>

      <!-- 右侧：收藏视频列表 -->
      <div class="video-list">
        <div
          v-for="item in videoItems"
          :key="item.id"
          class="video-card-row"
          @click="openItem(item)"
        >
          <div class="thumb-wrap">
            <img :src="item.cover" class="video-thumb" :alt="item.title" />
            <span class="duration-badge">{{ item.duration }}</span>
          </div>
          <div class="video-info">
            <div class="video-title" :title="item.title">{{ item.title }}</div>
            <div class="video-up">
              <span class="up-tag">UP</span>
              <span class="up-name">{{ item.up }}</span>
            </div>
          </div>
        </div>
        <div v-if="!videoItems.length" class="empty-fav">
          暂无收藏内容
        </div>
      </div>
    </div>

    <!-- 底部操作栏 -->
    <div class="fav-footer">
      <button type="button" class="foot-btn view-all" @click="viewAll">
        查看全部
      </button>
      <button type="button" class="foot-btn play-all" @click="playAll">
        <el-icon :size="15"><CaretRight /></el-icon>
        <span>播放全部</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.fav-panel-container {
  width: 530px;
  height: 420px;
  background: #ffffff;
  border-radius: 12px;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.12);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-sizing: border-box;
}

.fav-body {
  flex: 1;
  display: flex;
  overflow: hidden;
}

/* 左侧收藏夹列表 */
.folder-list {
  width: 140px;
  background-color: #fafafa;
  border-right: 1px solid #f1f2f3;
  overflow-y: auto;
  padding: 6px 0;
}

.folder-list::-webkit-scrollbar {
  width: 3px;
}

.folder-list::-webkit-scrollbar-thumb {
  background: #e3e5e7;
  border-radius: 3px;
}

.folder-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  font-size: 13px;
  color: #18191c;
  cursor: pointer;
  transition: all 0.15s;
  user-select: none;
}

.folder-item:hover:not(.active) {
  background-color: #f1f2f3;
}

.folder-item.active {
  background-color: #00aeec;
  color: #ffffff;
}

.folder-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
  margin-right: 8px;
}

.folder-count {
  font-size: 11px;
  color: #9499a0;
}

.folder-item.active .folder-count {
  color: rgba(255, 255, 255, 0.9);
}

/* 右侧收藏内容列表 */
.video-list {
  flex: 1;
  overflow-y: auto;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.empty-fav {
  padding: 60px 0;
  text-align: center;
  color: #9499a0;
  font-size: 13px;
}

.video-list::-webkit-scrollbar {
  width: 4px;
}

.video-list::-webkit-scrollbar-thumb {
  background: #e3e5e7;
  border-radius: 4px;
}

.video-card-row {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  cursor: pointer;
}

.thumb-wrap {
  position: relative;
  width: 106px;
  height: 64px;
  border-radius: 4px;
  overflow: hidden;
  flex-shrink: 0;
  background-color: #f1f2f3;
}

.video-thumb {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.duration-badge {
  position: absolute;
  right: 4px;
  bottom: 4px;
  padding: 1px 4px;
  border-radius: 3px;
  background: rgba(0, 0, 0, 0.65);
  color: #ffffff;
  font-size: 10px;
  line-height: 1.2;
}

.video-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  height: 64px;
  padding: 2px 0;
  box-sizing: border-box;
}

.video-title {
  font-size: 13px;
  font-weight: 500;
  color: #18191c;
  line-height: 18px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  transition: color 0.15s;
}

.video-card-row:hover .video-title {
  color: #00aeec;
}

.video-up {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #9499a0;
}

.up-tag {
  font-size: 10px;
  border: 1px solid #c9ccd0;
  border-radius: 2px;
  padding: 0 2px;
  line-height: 1.1;
}

.up-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 底部操作栏 */
.fav-footer {
  height: 44px;
  border-top: 1px solid #f1f2f3;
  display: flex;
  align-items: center;
  background: #ffffff;
}

.foot-btn {
  flex: 1;
  height: 100%;
  border: none;
  background: transparent;
  cursor: pointer;
  font-size: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  transition: background-color 0.15s;
}

.foot-btn:hover {
  background-color: #f6f7f8;
}

.view-all {
  color: #18191c;
  border-right: 1px solid #f1f2f3;
}

.play-all {
  color: #00aeec;
  font-weight: 500;
}
</style>
