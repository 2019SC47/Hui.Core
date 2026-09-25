<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Clock, Delete, EditPen, FolderAdd, View } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import { favoriteFolders, favoriteItems } from '@/mock/favorites';
import { makeCover } from '@/mock/portal';
import type { FavFolder, FavVideo } from '@/types/portal';

const route = useRoute();
const router = useRouter();

const folders = ref<FavFolder[]>(favoriteFolders.map((f) => ({ ...f })));
const itemsMap = ref<Record<number, FavVideo[]>>({});
for (const [key, list] of Object.entries(favoriteItems)) {
  itemsMap.value[Number(key)] = list.map((v) => ({ ...v }));
}

const activeId = ref(Number(route.query.folder) || 0);
const dialogVisible = ref(false);
const newName = ref('');

const current = computed(() => folders.value.find((f) => f.id === activeId.value) ?? null);

const items = computed(() =>
  activeId.value === 0
    ? Object.values(itemsMap.value).flat()
    : (itemsMap.value[activeId.value] ?? []),
);

const totalCount = computed(() => Object.values(itemsMap.value).reduce((sum, list) => sum + list.length, 0));

function countOf(id: number) {
  return itemsMap.value[id]?.length ?? 0;
}

function formatCount(count: number) {
  return count >= 10000 ? `${(count / 10000).toFixed(1)}万` : String(count);
}

function openFolder(id: number) {
  activeId.value = id;
}

function openVideo(item: FavVideo) {
  router.push(`/video/${item.id}`);
}

async function removeItem(item: FavVideo) {
  const folderId = activeId.value === 0 ? item.folderId : activeId.value;
  if (!folderId) return;
  const list = itemsMap.value[folderId];
  if (!list) return;
  itemsMap.value[folderId] = list.filter((v) => v.id !== item.id);
  ElMessage.success('已取消收藏');
}

function createFolder() {
  if (!newName.value.trim()) {
    ElMessage.warning('请输入收藏夹名称');
    return;
  }
  const id = Math.max(0, ...folders.value.map((f) => f.id)) + 1;
  folders.value.push({
    id,
    name: newName.value.trim(),
    count: 0,
    cover: makeCover(60 + id),
    desc: '新建收藏夹',
    isPublic: false,
    updatedAt: '刚刚',
  });
  itemsMap.value[id] = [];
  newName.value = '';
  dialogVisible.value = false;
  activeId.value = id;
  ElMessage.success('收藏夹已创建');
}

async function renameFolder(folder: FavFolder) {
  try {
    const { value } = await ElMessageBox.prompt('修改收藏夹名称', '重命名', {
      inputValue: folder.name,
      inputPlaceholder: '请输入名称',
      confirmButtonText: '保存',
      cancelButtonText: '取消',
    });
    const name = String(value ?? '').trim();
    if (!name) return;
    folder.name = name;
    ElMessage.success('已重命名');
  } catch {
    /* 取消编辑 */
  }
}

async function removeFolder(folder: FavFolder) {
  try {
    await ElMessageBox.confirm(`删除「${folder.name}」会同时移除其中 ${countOf(folder.id)} 个内容，确定删除吗？`, '提示', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
    });
  } catch {
    return;
  }
  folders.value = folders.value.filter((f) => f.id !== folder.id);
  delete itemsMap.value[folder.id];
  if (activeId.value === folder.id) activeId.value = 0;
  ElMessage.success('收藏夹已删除');
}
</script>

<template>
  <PageContainer>
    <div class="head-row">
      <h1 class="page-title">我的收藏</h1>
      <button type="button" class="create-btn" @click="dialogVisible = true">
        <el-icon :size="14"><FolderAdd /></el-icon>
        <span>新建收藏夹</span>
      </button>
    </div>

    <div class="fav-layout">
      <aside class="folder-side">
        <button type="button" class="folder-item" :class="{ active: activeId === 0 }" @click="openFolder(0)">
          <span class="folder-name">全部收藏</span>
          <span class="folder-count">{{ totalCount }}</span>
        </button>
        <button
          v-for="folder in folders"
          :key="folder.id"
          type="button"
          class="folder-item"
          :class="{ active: activeId === folder.id }"
          @click="openFolder(folder.id)"
        >
          <span class="folder-name">{{ folder.name }}</span>
          <span class="folder-count">{{ countOf(folder.id) }}</span>
        </button>
      </aside>

      <section class="fav-main">
        <div class="folder-head">
          <div class="head-left">
            <h2 class="folder-title">{{ current ? current.name : '全部收藏' }}</h2>
            <span class="folder-sub">
              {{ items.length }} 个内容
              <template v-if="current">· {{ current.isPublic ? '公开' : '私密' }} · 更新于 {{ current.updatedAt }}</template>
            </span>
            <p v-if="current?.desc" class="folder-desc">{{ current.desc }}</p>
          </div>
          <div v-if="current" class="head-actions">
            <button type="button" class="act-btn" @click="renameFolder(current)">
              <el-icon :size="13"><EditPen /></el-icon>
              <span>重命名</span>
            </button>
            <button type="button" class="act-btn danger" @click="removeFolder(current)">
              <el-icon :size="13"><Delete /></el-icon>
              <span>删除</span>
            </button>
          </div>
        </div>

        <div v-if="items.length" class="item-grid">
          <div v-for="item in items" :key="`${item.folderId}-${item.id}`" class="item-card">
            <div class="cover-wrap" @click="openVideo(item)">
              <img class="item-cover" :src="item.cover" :alt="item.title" />
              <span v-if="item.duration" class="item-duration">{{ item.duration }}</span>
              <button type="button" class="remove-btn" title="取消收藏" @click.stop="removeItem(item)">×</button>
            </div>
            <div class="item-title" @click="openVideo(item)">{{ item.title }}</div>
            <div class="item-meta">
              <span class="item-up">{{ item.up }}</span>
              <span v-if="item.playCount" class="item-play">
                <el-icon :size="12"><View /></el-icon>
                {{ formatCount(item.playCount) }}
              </span>
            </div>
            <div v-if="item.favAt" class="item-time">
              <el-icon :size="12"><Clock /></el-icon>
              收藏于 {{ item.favAt }}
            </div>
          </div>
        </div>
        <div v-else class="fav-empty">这个收藏夹还没有内容</div>
      </section>
    </div>

    <el-dialog v-model="dialogVisible" title="新建收藏夹" width="380px">
      <el-input v-model="newName" placeholder="请输入收藏夹名称" maxlength="20" @keyup.enter="createFolder" />
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="createFolder">创建</el-button>
      </template>
    </el-dialog>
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
  color: var(--text-primary);
}

.create-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 7px 14px;
  border: 1px solid var(--el-border-color);
  border-radius: 999px;
  background: var(--bg-card);
  color: var(--text-regular);
  font-size: 13px;
  cursor: pointer;
}

.create-btn:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

.fav-layout {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

.folder-side {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 200px;
  flex-shrink: 0;
  padding: 10px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
}

.folder-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  border: none;
  background: transparent;
  border-radius: 8px;
  font-size: 14px;
  color: var(--text-regular);
  cursor: pointer;
  text-align: left;
}

.folder-item:hover {
  background: var(--el-fill-color-light);
}

.folder-item.active {
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-weight: 600;
}

.folder-name {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.folder-count {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.fav-main {
  flex: 1;
  min-width: 0;
  padding: 18px 20px 22px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
}

.folder-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.folder-title {
  margin: 0;
  font-size: 17px;
  color: var(--text-primary);
}

.folder-sub {
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-secondary);
}

.folder-desc {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--text-secondary);
}

.head-actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}

.act-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  border: 1px solid var(--el-border-color);
  border-radius: 999px;
  background: transparent;
  color: var(--text-regular);
  font-size: 12px;
  cursor: pointer;
}

.act-btn:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

.act-btn.danger:hover {
  border-color: var(--el-color-danger);
  color: var(--el-color-danger);
}

.item-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 16px;
  margin-top: 18px;
}

.cover-wrap {
  position: relative;
  border-radius: 8px;
  overflow: hidden;
  cursor: pointer;
}

.item-cover {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 10;
  object-fit: cover;
}

.item-duration {
  position: absolute;
  right: 6px;
  bottom: 6px;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.65);
  color: #fff;
  font-size: 12px;
}

.remove-btn {
  position: absolute;
  top: 6px;
  right: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: none;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.15s ease;
}

.cover-wrap:hover .remove-btn {
  opacity: 1;
}

.item-title {
  margin-top: 8px;
  font-size: 14px;
  line-height: 1.4;
  color: var(--text-primary);
  cursor: pointer;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.item-title:hover {
  color: var(--el-color-primary);
}

.item-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 5px;
  font-size: 12px;
  color: var(--text-secondary);
}

.item-play {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.item-time {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 3px;
  font-size: 12px;
  color: var(--text-secondary);
}

.fav-empty {
  padding: 80px 0;
  text-align: center;
  font-size: 14px;
  color: var(--text-secondary);
}

@media (max-width: 900px) {
  .fav-layout {
    flex-direction: column;
  }

  .folder-side {
    display: flex;
    flex-direction: row;
    width: 100%;
    overflow-x: auto;
  }
}
</style>
