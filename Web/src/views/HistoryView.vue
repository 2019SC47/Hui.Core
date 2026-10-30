<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Delete } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import Pagination from '@/components/Pagination.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { clearHistory, getHistory, removeHistory } from '@/api/modules/activity';
import { useAuthStore } from '@/stores/auth';
import type { UserContentActivityDto } from '@/types/activity';

const router = useRouter();
const auth = useAuthStore();

interface UIHistory {
  id: string;
  contentType: string;
  contentId: string;
  authorId: string | null;
  available: boolean;
  title: string;
  cover: string | null;
  up: string;
  progress: number;
  watchedAt: string;
}

const list = ref<UIHistory[]>([]);
const totalCount = ref(0);
const pageIndex = ref(1);
const pageSize = ref(20);
const loading = ref(false);
const error = ref(false);

async function loadData() {
  if (!auth.isLogin) {
    list.value = [];
    totalCount.value = 0;
    return;
  }

  loading.value = true;
  error.value = false;
  try {
    const res = await getHistory({ pageIndex: pageIndex.value, pageSize: pageSize.value });
    list.value = (res.items || []).map((x: UserContentActivityDto) => ({
      id: `${x.contentType}-${x.contentId}`,
      contentType: x.contentType,
      contentId: x.contentId,
      authorId: x.authorId || null,
      available: x.available !== false,
      title: x.title || '无标题内容',
      cover: x.cover || null,
      up: x.authorName || '创作者',
      progress:
        x.durationSeconds && x.durationSeconds > 0
          ? Math.min(100, Math.round(((x.progressSeconds ?? 0) / x.durationSeconds) * 100))
          : 100,
      watchedAt: x.at ? x.at.slice(0, 10) : '最近',
    }));
    totalCount.value = res.totalCount || 0;
  } catch {
    list.value = [];
    totalCount.value = 0;
    error.value = true;
  } finally {
    loading.value = false;
  }
}

function handlePageChange(page: number) {
  pageIndex.value = page;
  void loadData();
}

function openItem(item: UIHistory) {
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
    // 记录里存的是动态 id，Web 只有作者空间路由，按作者打开而不是把动态 id 当 userId
    if (item.authorId) router.push(`/space/${item.authorId}`);
    else ElMessage.info('该动态暂不支持在网页端打开');
  } else {
    ElMessage.info('该内容暂不支持在网页端打开');
  }
}

function clearAll() {
  ElMessageBox.confirm('清空后不可恢复，确定清空全部历史记录吗？', '提示', {
    confirmButtonText: '清空',
    cancelButtonText: '取消',
    type: 'warning',
  })
    .then(async () => {
      try {
        await clearHistory();
        list.value = [];
        totalCount.value = 0;
        ElMessage.success('已清空历史记录');
      } catch {
        ElMessage.error('清空失败');
      }
    })
    .catch(() => {});
}

async function removeItem(item: UIHistory) {
  try {
    await removeHistory(item.contentType, item.contentId);
    list.value = list.value.filter((x) => x.id !== item.id);
    totalCount.value = Math.max(0, totalCount.value - 1);
    ElMessage.success('已删除');
  } catch {
    ElMessage.error('删除失败');
  }
}

watch(
  () => auth.isLogin,
  () => {
    pageIndex.value = 1;
    void loadData();
  },
);

onMounted(() => void loadData());
</script>

<template>
  <PageContainer>
    <div class="head-row">
      <h1 class="page-title">历史记录</h1>
      <button
        v-if="auth.isLogin && list.length"
        type="button"
        class="clear-btn"
        @click="clearAll"
      >
        <el-icon :size="14"><Delete /></el-icon>
        <span>清空</span>
      </button>
    </div>

    <StateEmpty v-if="!auth.isLogin" description="请登录后查看历史记录" />
    <StateLoading v-else-if="loading" :rows="3" />
    <StateError v-else-if="error" message="历史记录加载失败" @retry="loadData" />
    <StateEmpty v-else-if="!list.length" description="暂无历史浏览记录" />

    <template v-else>
      <div class="history-list">
        <div
          v-for="item in list"
          :key="item.id"
          class="history-row"
          :class="{ 'is-dead': !item.available }"
          @click="openItem(item)"
        >
          <div class="row-cover-wrap">
            <img v-if="item.cover" class="row-cover" :src="item.cover" :alt="item.title" />
            <div v-else class="row-cover-placeholder">
              <span>{{ item.contentType === 'video' ? '🎬' : item.contentType === 'blog' ? '📝' : '💬' }}</span>
            </div>
          </div>
          <div class="row-main">
            <div class="row-title" :title="item.title">
              {{ item.title }}
              <span v-if="!item.available" class="row-dead">已失效</span>
            </div>
            <div class="row-up">UP：{{ item.up }}</div>
            <div class="progress-wrap">
              <div class="progress-track">
                <div class="progress-bar" :style="{ width: `${item.progress}%` }" />
              </div>
              <span class="progress-text">
                {{ item.progress >= 100 ? '已看完' : `看到 ${item.progress}%` }}
              </span>
            </div>
          </div>
          <span class="row-time">{{ item.watchedAt }}</span>
          <button type="button" class="row-delete" @click.stop="removeItem(item)">删除</button>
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

.clear-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 7px 16px;
  border: 1px solid var(--el-border-color);
  border-radius: 999px;
  background: transparent;
  font-size: 13px;
  color: var(--text-regular);
  cursor: pointer;
  transition: all 0.15s;
}

.clear-btn:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

.history-list {
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  overflow: hidden;
}

.history-row {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 16px;
  cursor: pointer;
  transition: background-color 0.15s;
}

.history-row:hover {
  background: var(--bg-card-hover);
}

.history-row.is-dead {
  cursor: default;
  opacity: 0.55;
}

.row-dead {
  margin-left: 8px;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--el-fill-color);
  font-size: 11px;
  color: var(--text-secondary);
  font-weight: 400;
}

.history-row + .history-row {
  border-top: 1px solid var(--el-border-color-lighter);
}

.row-cover-wrap {
  width: 168px;
  height: 104px;
  border-radius: 6px;
  overflow: hidden;
  flex-shrink: 0;
  background: var(--el-fill-color-light);
}

.row-cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.row-cover-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
}

.row-main {
  flex: 1;
  min-width: 0;
}

.row-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.row-title:hover {
  color: var(--el-color-primary);
}

.row-up {
  margin-top: 6px;
  font-size: 12px;
  color: var(--text-secondary);
}

.progress-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
}

.progress-track {
  width: 180px;
  height: 4px;
  border-radius: 2px;
  background: var(--el-fill-color-dark);
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  border-radius: 2px;
  background: var(--el-color-primary);
}

.progress-text {
  font-size: 12px;
  color: var(--text-secondary);
}

.row-time {
  align-self: flex-start;
  font-size: 12px;
  color: var(--text-secondary);
  flex-shrink: 0;
}

.row-delete {
  flex: none;
  border: 0;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
  transition: all 0.15s;
}

.row-delete:hover {
  color: var(--el-color-danger);
  background: var(--el-color-danger-light-9);
}

.pagination-wrap {
  margin-top: 24px;
  display: flex;
  justify-content: center;
}

@media (max-width: 640px) {
  .row-cover-wrap {
    width: 120px;
    height: 76px;
  }
}
</style>
