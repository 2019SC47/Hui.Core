<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Clock, Delete, EditPen, FolderAdd, View } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import Pagination from '@/components/Pagination.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import {
  createFavoriteFolder,
  deleteFavoriteFolder,
  getFavoriteFolderItems,
  getFavoriteFolders,
  getFavorites,
  removeFavoriteFolderItem,
  updateFavoriteFolder,
} from '@/api/modules/activity';
import { useAuthStore } from '@/stores/auth';
import { formatCount } from '@/utils/format';
import type { FavoriteFolderDto, UserContentActivityDto } from '@/types/activity';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

interface UIItem {
  id: string;
  folderId?: string;
  contentType: string;
  contentId: string;
  authorId: string | null;
  available: boolean;
  title: string;
  cover: string | null;
  up: string;
  playCount?: number;
  duration?: string;
  favAt?: string;
}

interface UIFolder {
  id: string;
  name: string;
  count: number;
  isPublic: boolean;
  desc?: string;
  updatedAt?: string;
}

const folders = ref<UIFolder[]>([]);
const items = ref<UIItem[]>([]);
const totalCount = ref(0);
const pageIndex = ref(1);
const pageSize = ref(20);

const activeId = ref(String(route.query.folder || '0'));
const dialogVisible = ref(false);
const newName = ref('');
const loading = ref(false);
const error = ref(false);
/** 收藏夹列表失败要能被看见，不能只把 folders 清空伪装成「只有全部收藏」 */
const folderError = ref(false);

const current = computed(() => folders.value.find((f) => f.id === activeId.value) ?? null);

async function loadData() {
  if (!auth.isLogin) {
    folders.value = [];
    items.value = [];
    totalCount.value = 0;
    return;
  }

  try {
    const realFolders = await getFavoriteFolders();
    folders.value = realFolders.map((f: FavoriteFolderDto) => ({
      id: f.id,
      name: f.name,
      count: f.count,
      isPublic: f.isPublic,
      desc: f.description || '',
      updatedAt: f.updatedAt ? new Date(f.updatedAt).toLocaleDateString() : '最近',
    }));
    folderError.value = false;
    await loadItems();
  } catch {
    folders.value = [];
    folderError.value = true;
  }
}

/** 连续切换收藏夹时先发出的响应可能后到，用票号丢弃旧列表 */
let itemsTicket = 0;

async function loadItems() {
  const ticket = ++itemsTicket;
  const folderId = activeId.value;
  loading.value = true;
  error.value = false;
  try {
    if (folderId === '0') {
      const res = await getFavorites({ pageIndex: pageIndex.value, pageSize: pageSize.value });
      if (ticket !== itemsTicket) return;
      items.value = (res.items || []).map((x: UserContentActivityDto) => ({
        id: `${x.contentType}-${x.contentId}`,
        contentType: x.contentType,
        contentId: x.contentId,
        authorId: x.authorId || null,
        available: x.available !== false,
        title: x.title || '无标题内容',
        cover: x.cover || null,
        up: x.authorName || '创作者',
        favAt: x.at ? x.at.slice(0, 10) : undefined,
      }));
      totalCount.value = res.totalCount || 0;
    } else {
      const res = await getFavoriteFolderItems(folderId, { pageIndex: pageIndex.value, pageSize: pageSize.value });
      if (ticket !== itemsTicket) return;
      items.value = (res.items || []).map((x: UserContentActivityDto) => ({
        id: `${folderId}-${x.contentId}`,
        folderId,
        contentType: x.contentType,
        contentId: x.contentId,
        authorId: x.authorId || null,
        available: x.available !== false,
        title: x.title || '无标题内容',
        cover: x.cover || null,
        up: x.authorName || '创作者',
        favAt: x.at ? x.at.slice(0, 10) : undefined,
      }));
      totalCount.value = res.totalCount || res.items.length;
    }
  } catch {
    if (ticket === itemsTicket) {
      items.value = [];
      totalCount.value = 0;
      error.value = true;
    }
  } finally {
    if (ticket === itemsTicket) loading.value = false;
  }
}

function openFolder(id: string) {
  if (activeId.value === id) return;
  activeId.value = id;
  pageIndex.value = 1;
  void loadItems();
}

function handlePageChange(page: number) {
  pageIndex.value = page;
  void loadItems();
}

function openItem(item: UIItem) {
  if (!item.available) {
    ElMessage.info('该内容已下架或无权访问');
    return;
  }
  if (item.contentType === 'video') {
    router.push(`/video/${item.contentId}`);
  } else if (item.contentType === 'blog') {
    router.push(`/blog/${item.contentId}`);
  } else if (item.contentType === 'forum') {
    router.push(`/forum/topic/${item.contentId}`);
  } else if (item.contentType === 'space') {
    // 收藏存的是动态 id，Web 只有作者空间路由，按作者打开而不是把动态 id 当 userId
    if (item.authorId) router.push(`/space/${item.authorId}`);
    else ElMessage.info('该动态暂不支持在网页端打开');
  } else if (item.contentType === 'podcast') {
    router.push(`/podcast/${item.contentId}`);
  } else if (item.contentType === 'game') {
    router.push(`/game/${item.contentId}`);
  } else if (item.contentType === 'product' || item.contentType === 'mall') {
    router.push(`/mall/product/${item.contentId}`);
  } else {
    ElMessage.info('该内容暂不支持在网页端打开');
  }
}

async function removeItem(item: UIItem) {
  if (activeId.value === '0') {
    ElMessage.info('「全部收藏」不支持直接移出，请到内容页取消收藏');
    return;
  }
  try {
    await removeFavoriteFolderItem(activeId.value, item.contentType, item.contentId);
    ElMessage.success('已移出收藏');
    await loadItems();
    await loadData();
  } catch {
    ElMessage.error('移出失败');
  }
}

async function createFolder() {
  const name = newName.value.trim();
  if (!name) {
    ElMessage.warning('请输入收藏夹名称');
    return;
  }

  try {
    const newId = await createFavoriteFolder({ name, isPublic: false });
    ElMessage.success('收藏夹已创建');
    newName.value = '';
    dialogVisible.value = false;
    await loadData();
    activeId.value = newId;
    pageIndex.value = 1;
    await loadItems();
  } catch {
    ElMessage.error('创建失败');
  }
}

async function renameFolder(folder: UIFolder) {
  try {
    const { value } = await ElMessageBox.prompt('修改收藏夹名称', '重命名', {
      inputValue: folder.name,
      inputPlaceholder: '请输入名称',
      confirmButtonText: '保存',
      cancelButtonText: '取消',
    });
    const name = String(value ?? '').trim();
    if (!name) return;

    await updateFavoriteFolder(folder.id, {
      name,
      isPublic: folder.isPublic,
      description: folder.desc,
    });
    ElMessage.success('已重命名');
    await loadData();
  } catch {
    /* 取消编辑 */
  }
}

async function removeFolder(folder: UIFolder) {
  try {
    await ElMessageBox.confirm(`确定删除收藏夹「${folder.name}」吗？`, '提示', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
    });
  } catch {
    return;
  }

  try {
    await deleteFavoriteFolder(folder.id);
    ElMessage.success('收藏夹已删除');
    if (activeId.value === folder.id) activeId.value = '0';
    pageIndex.value = 1;
    await loadData();
  } catch {
    ElMessage.error('删除失败');
  }
}

watch(
  () => route.query.folder,
  (val) => {
    activeId.value = String(val || '0');
    pageIndex.value = 1;
    void loadItems();
  },
);

onMounted(() => {
  void loadData();
});
</script>

<template>
  <PageContainer>
    <div class="head-row">
      <h1 class="page-title">我的收藏</h1>
      <button v-if="auth.isLogin" type="button" class="create-btn" @click="dialogVisible = true">
        <el-icon :size="14"><FolderAdd /></el-icon>
        <span>新建收藏夹</span>
      </button>
    </div>

    <StateEmpty v-if="!auth.isLogin" description="请登录后查看收藏内容" />

    <div v-else class="fav-layout">
      <aside class="folder-side">
        <button
          type="button"
          class="folder-item"
          :class="{ active: activeId === '0' }"
          @click="openFolder('0')"
        >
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
          <span class="folder-count">{{ folder.count }}</span>
        </button>
        <p v-if="folderError" class="folder-error">
          收藏夹加载失败
          <button type="button" class="folder-retry" @click="loadData">重试</button>
        </p>
      </aside>

      <section class="fav-main">
        <div class="folder-head">
          <div class="head-left">
            <h2 class="folder-title">{{ current ? current.name : '全部收藏' }}</h2>
            <span class="folder-sub">
              {{ totalCount }} 个内容
              <template v-if="current">
                · {{ current.isPublic ? '公开' : '私密' }} · 更新于 {{ current.updatedAt }}
              </template>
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

        <StateLoading v-if="loading" :rows="3" />
        <StateError v-else-if="error" message="收藏夹内容加载失败" @retry="loadItems" />
        <StateEmpty v-else-if="!items.length" description="这个收藏夹还没有内容" />

        <template v-else>
          <div class="item-grid">
            <div
              v-for="item in items"
              :key="`${item.folderId || 'all'}-${item.id}`"
              class="item-card"
              :class="{ 'is-dead': !item.available }"
            >
              <div class="cover-wrap" @click="openItem(item)">
                <img v-if="item.cover" class="item-cover" :src="item.cover" :alt="item.title" />
                <div v-else class="item-cover-placeholder">
                  <span>{{ item.contentType === 'video' ? '🎬' : item.contentType === 'blog' ? '📝' : '💬' }}</span>
                </div>
                <span v-if="item.duration" class="item-duration">{{ item.duration }}</span>
                <span v-if="!item.available" class="item-dead">已失效</span>
                <button
                  type="button"
                  class="remove-btn"
                  title="取消收藏"
                  @click.stop="removeItem(item)"
                >
                  ×
                </button>
              </div>
              <div class="item-title" :title="item.title" @click="openItem(item)">
                {{ item.title }}
              </div>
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

          <div v-if="totalCount > pageSize" class="pagination-wrap">
            <Pagination
              :total="totalCount"
              :page-index="pageIndex"
              :page-size="pageSize"
              @change="handlePageChange"
            />
          </div>
        </template>
      </section>
    </div>

    <el-dialog v-model="dialogVisible" title="新建收藏夹" width="380px">
      <el-input
        v-model="newName"
        placeholder="请输入收藏夹名称"
        maxlength="20"
        @keyup.enter="createFolder"
      />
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
  font-weight: 700;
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
  transition: all 0.15s;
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
  transition: background-color 0.15s;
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

.folder-error {
  margin: 8px 0 0;
  padding: 6px 10px;
  border-radius: 6px;
  background: var(--el-color-danger-light-9);
  font-size: 12px;
  color: var(--el-color-danger);
}

.folder-retry {
  margin-left: 6px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--el-color-primary);
  font-size: 12px;
  cursor: pointer;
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
  font-weight: 600;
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
  aspect-ratio: 16 / 10;
  background: var(--el-fill-color-light);
}

.item-cover {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.item-cover-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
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

.item-card.is-dead .item-cover,
.item-card.is-dead .item-cover-placeholder {
  opacity: 0.5;
}

.item-card.is-dead .item-title {
  color: var(--text-secondary);
}

.item-dead {
  position: absolute;
  left: 6px;
  bottom: 6px;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.6);
  color: #fff;
  font-size: 11px;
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

.pagination-wrap {
  margin-top: 24px;
  display: flex;
  justify-content: center;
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
