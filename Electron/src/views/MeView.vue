<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Delete, Star } from '@element-plus/icons-vue';

import * as meApi from '@/api/modules/me';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import UserAvatar from '@/components/UserAvatar.vue';
import WorkbenchPanel from '@/components/WorkbenchPanel.vue';
import { useAuthStore } from '@/stores/auth';
import type {
  FavoriteFolderDto,
  UserContentActivityDto,
  UserDraftDto,
  UserReplyDto,
} from '@/types/me';
import { formatDateTime, formatDuration } from '@/utils/format';
import { contentLabel, draftEditRoute, routeForContent } from '@/utils/content';

/** 个人中心：点赞 / 收藏 / 历史 / 回复 / 草稿走 Core /v1/me；工作台走 Core /v1/workflow */

type TabKey = 'workbench' | 'likes' | 'favorites' | 'history' | 'replies' | 'drafts';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'likes', label: '点赞' },
  { key: 'favorites', label: '收藏' },
  { key: 'history', label: '历史' },
  { key: 'replies', label: '回复' },
  { key: 'drafts', label: '草稿' },
  { key: 'workbench', label: '工作台' },
];

const PAGE_SIZE = 20;

const router = useRouter();
const auth = useAuthStore();

const tab = ref<TabKey>('likes');
const activities = ref<UserContentActivityDto[]>([]);
const replies = ref<UserReplyDto[]>([]);
const drafts = ref<UserDraftDto[]>([]);
const total = ref(0);
const pageIndex = ref(1);
const loading = ref(false);
const loadingMore = ref(false);
const error = ref('');

const folders = ref<FavoriteFolderDto[]>([]);
const folderId = ref('');
const folderLoading = ref(false);

const hasMore = computed(() => {
  if (tab.value === 'replies') return replies.value.length < total.value;
  if (tab.value === 'drafts') return drafts.value.length < total.value;
  return activities.value.length < total.value;
});

async function loadFolders() {
  folderLoading.value = true;
  try {
    folders.value = await meApi.getFavoriteFolders();
  } catch {
    folders.value = [];
  } finally {
    folderLoading.value = false;
  }
}

async function loadFavorites(reset = false) {
  const page = folderId.value
    ? await meApi.getFavoriteFolderItems(folderId.value, {
        pageIndex: pageIndex.value,
        pageSize: PAGE_SIZE,
      })
    : await meApi.getFavorites({ pageIndex: pageIndex.value, pageSize: PAGE_SIZE });
  activities.value = pageIndex.value === 1 ? page.items : [...activities.value, ...page.items];
  total.value = page.totalCount;
}

async function load(reset = false) {
  if (tab.value === 'workbench') return;
  if (reset) {
    pageIndex.value = 1;
    loading.value = true;
  } else {
    loadingMore.value = true;
  }
  error.value = '';
  try {
    if (tab.value === 'favorites') {
      await loadFavorites(reset);
    } else if (tab.value === 'likes') {
      const page = await meApi.getLikes({ pageIndex: pageIndex.value, pageSize: PAGE_SIZE });
      activities.value = pageIndex.value === 1 ? page.items : [...activities.value, ...page.items];
      total.value = page.totalCount;
    } else if (tab.value === 'history') {
      const page = await meApi.getHistory({ pageIndex: pageIndex.value, pageSize: PAGE_SIZE });
      activities.value = pageIndex.value === 1 ? page.items : [...activities.value, ...page.items];
      total.value = page.totalCount;
    } else if (tab.value === 'replies') {
      const page = await meApi.getReplies({ pageIndex: pageIndex.value, pageSize: PAGE_SIZE });
      replies.value = pageIndex.value === 1 ? page.items : [...replies.value, ...page.items];
      total.value = page.totalCount;
    } else {
      const page = await meApi.getDrafts({ pageIndex: pageIndex.value, pageSize: PAGE_SIZE });
      drafts.value = pageIndex.value === 1 ? page.items : [...drafts.value, ...page.items];
      total.value = page.totalCount;
    }
  } catch {
    error.value = '加载失败，请稍后重试';
  } finally {
    loading.value = false;
    loadingMore.value = false;
  }
}

// 仅置位，实际加载由 watch(tab) 统一触发
function switchTab(next: TabKey) {
  tab.value = next;
}

function selectFolder(id: string) {
  folderId.value = id;
  void load(true);
}

async function createFolder() {
  try {
    const { value } = await ElMessageBox.prompt('请输入收藏夹名称', '新建收藏夹', {
      inputPlaceholder: '例如：稍后再看',
      inputValidator: (input: string) => (input.trim() ? true : '名称不能为空'),
    });
    await meApi.createFavoriteFolder({ name: value.trim(), isPublic: false });
    ElMessage.success('收藏夹已创建');
    await loadFolders();
  } catch {
    // 取消不提示
  }
}

async function renameFolder(folder: FavoriteFolderDto) {
  try {
    const { value } = await ElMessageBox.prompt('请输入新名称', '重命名收藏夹', {
      inputValue: folder.name,
      inputValidator: (input: string) => (input.trim() ? true : '名称不能为空'),
    });
    await meApi.updateFavoriteFolder(folder.id, {
      name: value.trim(),
      description: folder.description,
      isPublic: folder.isPublic,
    });
    await loadFolders();
  } catch {
    // 取消不提示
  }
}

async function removeFolder(folder: FavoriteFolderDto) {
  try {
    await ElMessageBox.confirm(`删除后「${folder.name}」内的收藏不会删除，确认删除收藏夹？`, '删除收藏夹', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  await meApi.deleteFavoriteFolder(folder.id);
  if (folderId.value === folder.id) {
    folderId.value = '';
  }
  await loadFolders();
  void load(true);
}

async function removeFavorite(item: UserContentActivityDto) {
  if (!folderId.value) {
    ElMessage.warning('请先选择具体收藏夹，再移除收藏');
    return;
  }
  await meApi.removeFavoriteFolderItem(folderId.value, item.contentType, item.contentId);
  activities.value = activities.value.filter(
    (entry) => !(entry.contentType === item.contentType && entry.contentId === item.contentId),
  );
  total.value = Math.max(0, total.value - 1);
  await loadFolders();
}

async function addToFolder(id: string, item: UserContentActivityDto) {
  await meApi.addFavoriteFolderItem(id, {
    contentType: item.contentType,
    contentId: item.contentId,
  });
  ElMessage.success('已加入收藏夹');
  await loadFolders();
}

async function removeHistoryItem(item: UserContentActivityDto) {
  await meApi.removeHistory(item.contentType, item.contentId);
  activities.value = activities.value.filter(
    (entry) => !(entry.contentType === item.contentType && entry.contentId === item.contentId),
  );
  total.value = Math.max(0, total.value - 1);
}

async function clearAllHistory() {
  try {
    await ElMessageBox.confirm('浏览历史将全部清空，确认执行？', '清空历史', {
      type: 'warning',
      confirmButtonText: '清空',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  await meApi.clearHistory();
  activities.value = [];
  total.value = 0;
  ElMessage.success('浏览历史已清空');
}

function openActivity(item: UserContentActivityDto) {
  if (!item.available) {
    ElMessage.warning('该内容已不可用');
    return;
  }
  const target = routeForContent(item.contentType, item.contentId);
  if (target) {
    void router.push(target);
  }
}

function openReply(reply: UserReplyDto) {
  if (!reply.available) {
    ElMessage.warning('原帖已不可用');
    return;
  }
  const target = routeForContent(reply.contentType, reply.targetId);
  if (target) {
    void router.push(target);
  }
}

function editDraft(draft: UserDraftDto) {
  const target = draftEditRoute(draft.contentType, draft.contentId);
  if (!target) {
    ElMessage.warning(`${contentLabel(draft.contentType)}草稿暂不支持继续编辑`);
    return;
  }
  void router.push(target);
}

function progressText(item: UserContentActivityDto): string {
  if (item.progressSeconds === null || item.durationSeconds === null || !item.durationSeconds) {
    return '';
  }
  return `看到 ${formatDuration(item.progressSeconds)} / ${formatDuration(item.durationSeconds)}`;
}

onMounted(async () => {
  await load(true);
  await loadFolders();
});

watch(tab, () => {
  activities.value = [];
  replies.value = [];
  drafts.value = [];
  void load(true);
});
</script>

<template>
  <div class="me-page">
    <div class="inner">
      <header class="head">
        <div class="user-box">
          <UserAvatar :name="auth.displayName" :avatar="auth.avatar" :size="52" brand />
          <div class="user-meta">
            <h2 class="page-title">{{ auth.displayName }}</h2>
            <p class="page-subtitle">@{{ auth.account || 'user' }} · {{ auth.profile?.bio || '这个人很懒，什么都没写' }}</p>
          </div>
        </div>
        <el-button size="small" @click="router.push({ name: 'profile-edit' })">编辑资料</el-button>
      </header>

      <div class="tab-bar">
        <button
          v-for="item in TABS"
          :key="item.key"
          type="button"
          class="tab-btn"
          :class="{ active: tab === item.key }"
          @click="switchTab(item.key)"
        >
          {{ item.label }}
        </button>
        <span class="spacer" />
        <el-button v-if="tab === 'history' && activities.length" size="small" :icon="Delete" @click="clearAllHistory">
          清空历史
        </el-button>
      </div>

      <div v-if="tab === 'workbench'" class="workbench-panel">
        <WorkbenchPanel />
      </div>

      <div v-else-if="tab === 'favorites'" class="favorites-layout">
        <aside class="folder-panel">
          <div class="folder-head">
            <h3>收藏夹</h3>
            <button type="button" class="link-btn" @click="createFolder">新建</button>
          </div>
          <button
            type="button"
            class="folder-item"
            :class="{ active: folderId === '' }"
            @click="selectFolder('')"
          >
            <el-icon><Star /></el-icon>
            <span class="folder-name ellipsis-1">全部收藏</span>
          </button>
          <div v-for="folder in folders" :key="folder.id" class="folder-row">
            <button
              type="button"
              class="folder-item"
              :class="{ active: folderId === folder.id }"
              @click="selectFolder(folder.id)"
            >
              <span class="folder-name ellipsis-1">{{ folder.name }}</span>
              <span class="folder-count">{{ folder.count }}</span>
            </button>
            <div class="folder-ops">
              <button type="button" class="op" @click="renameFolder(folder)">重命名</button>
              <button type="button" class="op danger" @click="removeFolder(folder)">删除</button>
            </div>
          </div>
          <p v-if="folderLoading" class="folder-hint">加载中...</p>
        </aside>

        <div class="content-panel">
          <StateLoading v-if="loading" :rows="5" />
          <StateError v-else-if="error" :description="error" @retry="load(true)" />
          <StateEmpty v-else-if="!activities.length" description="这个收藏夹还是空的" />
          <template v-else>
            <div class="activity-list">
              <article v-for="item in activities" :key="`${item.contentType}-${item.contentId}`" class="activity">
                <div class="activity-cover" @click="openActivity(item)">
                  <img v-if="item.cover" :src="item.cover" alt="" loading="lazy" />
                  <span v-else class="cover-text">{{ contentLabel(item.contentType) }}</span>
                </div>
                <div class="activity-main" @click="openActivity(item)">
                  <h3 class="activity-title ellipsis-1">{{ item.title || '（无标题）' }}</h3>
                  <p v-if="item.summary" class="activity-summary ellipsis-2">{{ item.summary }}</p>
                  <div class="activity-meta">
                    <span class="type-tag">{{ contentLabel(item.contentType) }}</span>
                    <span v-if="item.authorName">{{ item.authorName }}</span>
                    <span>{{ formatDateTime(item.at) }}</span>
                  </div>
                </div>
                <div class="activity-ops">
                  <el-dropdown
                    v-if="folders.length"
                    trigger="click"
                    @command="(command: string) => addToFolder(command, item)"
                  >
                    <button type="button" class="op">移入</button>
                    <template #dropdown>
                      <el-dropdown-menu>
                        <el-dropdown-item
                          v-for="folder in folders"
                          :key="folder.id"
                          :command="folder.id"
                        >
                          {{ folder.name }}
                        </el-dropdown-item>
                      </el-dropdown-menu>
                    </template>
                  </el-dropdown>
                  <button v-if="folderId" type="button" class="op danger" @click="removeFavorite(item)">
                    取消收藏
                  </button>
                </div>
              </article>
            </div>
            <div v-if="hasMore" class="load-more">
              <el-button :loading="loadingMore" @click="pageIndex += 1; load()">加载更多</el-button>
            </div>
          </template>
        </div>
      </div>

      <template v-else>
        <StateLoading v-if="loading" :rows="5" />
        <StateError v-else-if="error" :description="error" @retry="load(true)" />

        <StateEmpty v-else-if="tab === 'replies' && !replies.length" description="还没有发表过回复" />
        <StateEmpty v-else-if="tab === 'drafts' && !drafts.length" description="没有草稿" />
        <StateEmpty v-else-if="!activities.length" :description="tab === 'likes' ? '还没有点赞内容' : '暂无浏览历史'" />

        <div v-else-if="tab === 'replies'" class="reply-list">
          <article v-for="reply in replies" :key="reply.id" class="reply" @click="openReply(reply)">
            <div class="reply-head">
              <span class="type-tag">{{ contentLabel(reply.contentType) }}</span>
              <span class="reply-target ellipsis-1">{{ reply.targetTitle || '原帖已删除' }}</span>
            </div>
            <p class="reply-content ellipsis-2">{{ reply.content }}</p>
            <div class="reply-meta">
              <span>{{ reply.likeCount }} 赞</span>
              <span>{{ reply.replyCount }} 回复</span>
              <span>{{ formatDateTime(reply.createdAt) }}</span>
            </div>
          </article>
          <div v-if="hasMore" class="load-more">
            <el-button :loading="loadingMore" @click="pageIndex += 1; load()">加载更多</el-button>
          </div>
        </div>

        <div v-else-if="tab === 'drafts'" class="draft-list">
          <article v-for="draft in drafts" :key="`${draft.contentType}-${draft.contentId}`" class="draft">
            <div class="draft-main">
              <h3 class="draft-title ellipsis-1">{{ draft.title }}</h3>
              <p v-if="draft.summary" class="draft-summary ellipsis-1">{{ draft.summary }}</p>
              <div class="draft-meta">
                <span class="type-tag">{{ contentLabel(draft.contentType) }}</span>
                <span>编辑于 {{ formatDateTime(draft.updatedAt) }}</span>
              </div>
            </div>
            <el-button size="small" @click="editDraft(draft)">继续编辑</el-button>
          </article>
          <div v-if="hasMore" class="load-more">
            <el-button :loading="loadingMore" @click="pageIndex += 1; load()">加载更多</el-button>
          </div>
        </div>

        <div v-else class="activity-list">
          <article v-for="item in activities" :key="`${item.contentType}-${item.contentId}`" class="activity">
            <div class="activity-cover" @click="openActivity(item)">
              <img v-if="item.cover" :src="item.cover" alt="" loading="lazy" />
              <span v-else class="cover-text">{{ contentLabel(item.contentType) }}</span>
            </div>
            <div class="activity-main" @click="openActivity(item)">
              <h3 class="activity-title ellipsis-1">{{ item.title || '（无标题）' }}</h3>
              <p v-if="item.summary" class="activity-summary ellipsis-2">{{ item.summary }}</p>
              <div class="activity-meta">
                <span class="type-tag">{{ contentLabel(item.contentType) }}</span>
                <span v-if="item.authorName">{{ item.authorName }}</span>
                <span>{{ formatDateTime(item.at) }}</span>
                <span v-if="progressText(item)" class="progress">{{ progressText(item) }}</span>
              </div>
            </div>
            <div class="activity-ops">
              <button
                v-if="tab === 'history'"
                type="button"
                class="op danger"
                @click="removeHistoryItem(item)"
              >
                删除
              </button>
            </div>
          </article>
          <div v-if="hasMore" class="load-more">
            <el-button :loading="loadingMore" @click="pageIndex += 1; load()">加载更多</el-button>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.me-page {
  height: 100%;
  overflow: auto;
  background: var(--bg-app);
}

.inner {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 1040px;
  margin: 0 auto;
  padding: 20px 24px 32px;
}

.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.user-box {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.user-meta {
  min-width: 0;
}

.tab-bar {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tab-btn {
  padding: 5px 14px;
  border-radius: 16px;
  border: 1px solid var(--border-line);
  background: var(--bg-panel);
  color: var(--text-secondary);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.tab-btn.active {
  background: var(--el-color-primary);
  border-color: var(--el-color-primary);
  color: #fff;
}

.spacer {
  flex: 1;
}

.favorites-layout {
  display: grid;
  grid-template-columns: 200px 1fr;
  gap: 14px;
  align-items: start;
}

.folder-panel {
  padding: 12px;
  border: 1px solid var(--border-line);
  border-radius: 12px;
  background: var(--bg-panel);
}

.folder-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.folder-head h3 {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
}

.link-btn {
  padding: 0;
  border: none;
  background: transparent;
  font-size: 12px;
  color: var(--el-color-primary);
  cursor: pointer;
}

.folder-row {
  display: flex;
  flex-direction: column;
}

.folder-item {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 7px 10px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--text-regular);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease;
}

.folder-item:hover {
  background: var(--bg-hover);
}

.folder-item.active {
  background: var(--bg-active);
  color: var(--el-color-primary);
}

.folder-name {
  flex: 1;
  min-width: 0;
}

.folder-count {
  flex: none;
  font-size: 11px;
  color: var(--text-placeholder);
}

.folder-ops {
  display: flex;
  gap: 8px;
  padding: 0 10px 4px;
}

.folder-ops .op {
  padding: 0;
  border: none;
  background: transparent;
  font-size: 11px;
  color: var(--text-placeholder);
  cursor: pointer;
}

.folder-ops .op:hover {
  color: var(--el-color-primary);
}

.folder-ops .op.danger:hover {
  color: var(--el-color-danger);
}

.folder-hint {
  margin: 0;
  padding: 0 10px;
  font-size: 11px;
  color: var(--text-placeholder);
}

.content-panel {
  min-width: 0;
}

.activity-list,
.reply-list,
.draft-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.activity,
.reply,
.draft {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--border-line);
  border-radius: 12px;
  background: var(--bg-panel);
  cursor: pointer;
  transition: transform 0.18s var(--ease-smooth), box-shadow 0.18s var(--ease-smooth);
}

.activity:hover,
.reply:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
}

.draft {
  cursor: default;
}

.activity-cover {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 96px;
  height: 64px;
  flex: none;
  overflow: hidden;
  border-radius: 8px;
  background: var(--bg-panel-subtle);
}

.activity-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-text {
  font-size: 12px;
  color: var(--text-placeholder);
}

.activity-main,
.reply-head,
.draft-main {
  flex: 1;
  min-width: 0;
}

.activity-title,
.draft-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.activity-summary,
.draft-summary {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-regular);
}

.activity-meta,
.reply-meta,
.draft-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 6px;
  font-size: 11px;
  color: var(--text-secondary);
}

.type-tag {
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--bg-panel-subtle);
  color: var(--el-color-primary);
}

.progress {
  color: var(--el-color-primary);
}

.activity-ops {
  display: flex;
  gap: 10px;
  flex: none;
}

.op {
  padding: 0;
  border: none;
  background: transparent;
  font-size: 12px;
  color: var(--text-secondary);
  cursor: pointer;
}

.op:hover {
  color: var(--el-color-primary);
}

.op.danger:hover {
  color: var(--el-color-danger);
}

.reply {
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
}

.reply-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.reply-target {
  font-size: 12px;
  color: var(--text-secondary);
}

.reply-content {
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-regular);
}
</style>
