<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Delete, EditPen } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { getDraftCounts, getDrafts } from '@/api/modules/activity';
import { deletePost as deleteBlog } from '@/api/modules/blog';
import { deleteVideo } from '@/api/modules/video';
import { useAuthStore } from '@/stores/auth';
import type { UserDraftDto } from '@/types/activity';

const router = useRouter();
const auth = useAuthStore();

interface UIDraft {
  id: string;
  type: string;
  contentId: string;
  title: string;
  summary: string;
  cover: string | null;
  status: string;
  updatedAt: string;
}

const typeTabs = [
  { key: 'all', label: '全部' },
  { key: 'video', label: '视频' },
  { key: 'blog', label: '博客' },
  { key: 'podcast', label: '播客' },
  { key: 'dynamic', label: '动态' },
];

const typeLabel: Record<string, string> = {
  video: '视频',
  blog: '博客',
  podcast: '播客',
  dynamic: '动态',
  space: '动态',
};

const list = ref<UIDraft[]>([]);
const counts = ref<Record<string, number>>({});
const totalDraftCount = ref(0);
const activeType = ref('all');
const loading = ref(false);
const error = ref(false);

const filtered = computed(() => {
  if (activeType.value === 'all') return list.value;
  return list.value.filter((d) => d.type === activeType.value);
});

function countOf(key: string) {
  if (key === 'all') {
    return totalDraftCount.value || list.value.length;
  }
  if (counts.value[key] !== undefined) {
    return counts.value[key];
  }
  return list.value.filter((d) => d.type === key).length;
}

async function loadData() {
  if (!auth.isLogin) {
    list.value = [];
    return;
  }

  loading.value = true;
  error.value = false;
  try {
    const res = await getDrafts({
      contentType: activeType.value === 'all' ? undefined : activeType.value,
      pageIndex: 1,
      pageSize: 50,
    });
    list.value = (res.items || []).map((x: UserDraftDto) => ({
      id: `${x.contentType}-${x.contentId}`,
      type: x.contentType,
      contentId: x.contentId,
      title: x.title || '无标题草稿',
      summary: x.summary || '暂无摘要',
      cover: x.cover || null,
      status: '草稿',
      updatedAt: x.updatedAt ? x.updatedAt.slice(0, 10) : '最近',
    }));

    try {
      const c = await getDraftCounts();
      counts.value = c?.byType || {};
      totalDraftCount.value = c?.totalCount || 0;
    } catch {
      /* ignore counts error */
    }
  } catch {
    list.value = [];
    error.value = true;
  } finally {
    loading.value = false;
  }
}

function handleTabClick(key: string) {
  activeType.value = key;
  void loadData();
}

function continueEdit(draft: UIDraft) {
  if (draft.type === 'blog') {
    router.push(`/blog/edit/${draft.contentId}`);
  } else if (draft.type === 'video') {
    router.push(`/video/edit/${draft.contentId}`);
  } else if (draft.type === 'podcast') {
    router.push(`/podcast/edit/${draft.contentId}`);
  } else {
    router.push('/dynamic');
  }
}

async function removeDraft(draft: UIDraft) {
  try {
    await ElMessageBox.confirm(`确定删除草稿「${draft.title}」吗？`, '删除草稿', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
    });
  } catch {
    return;
  }

  try {
    if (draft.type === 'blog') {
      await deleteBlog(draft.contentId);
    } else if (draft.type === 'video') {
      await deleteVideo(draft.contentId);
    }
    list.value = list.value.filter((d) => d.id !== draft.id);
    ElMessage.success('草稿已删除');
  } catch {
    ElMessage.error('删除失败');
  }
}

watch(
  () => auth.isLogin,
  () => void loadData(),
);

onMounted(() => void loadData());
</script>

<template>
  <PageContainer>
    <div class="drafts-head">
      <div class="head-left">
        <h1 class="page-title">草稿箱</h1>
        <span class="page-sub">管理未发布的视频、博客与动态内容</span>
      </div>
      <router-link to="/creator" class="creator-link">返回创作中心</router-link>
    </div>

    <StateEmpty v-if="!auth.isLogin" description="请登录后查看草稿箱" />

    <template v-else>
      <div class="type-tabs">
        <button
          v-for="tab in typeTabs"
          :key="tab.key"
          type="button"
          class="tab-btn"
          :class="{ active: activeType === tab.key }"
          @click="handleTabClick(tab.key)"
        >
          <span>{{ tab.label }}</span>
          <span class="tab-count">{{ countOf(tab.key) }}</span>
        </button>
      </div>

      <StateLoading v-if="loading" :rows="3" />
      <StateError v-else-if="error" message="草稿加载失败" @retry="loadData" />
      <StateEmpty v-else-if="!filtered.length" description="草稿箱是空的，快去创作吧" />

      <div v-else class="draft-list">
        <div v-for="draft in filtered" :key="draft.id" class="draft-card">
          <div class="draft-cover-box">
            <img v-if="draft.cover" class="draft-cover" :src="draft.cover" :alt="draft.title" />
            <div v-else class="draft-placeholder">
              <span>{{ draft.type === 'video' ? '🎬' : draft.type === 'blog' ? '📝' : draft.type === 'podcast' ? '🎙️' : '💬' }}</span>
            </div>
          </div>
          <div class="draft-main">
            <div class="draft-head">
              <span class="type-tag">{{ typeLabel[draft.type] || draft.type }}</span>
              <h2 class="draft-title" :title="draft.title">{{ draft.title }}</h2>
            </div>
            <p class="draft-summary">{{ draft.summary }}</p>
            <div class="draft-footer">
              <span class="draft-time">最后保存于 {{ draft.updatedAt }}</span>
              <div class="draft-actions">
                <button type="button" class="act-btn edit" @click="continueEdit(draft)">
                  <el-icon :size="13"><EditPen /></el-icon>
                  <span>继续编辑</span>
                </button>
                <button type="button" class="act-btn danger" @click="removeDraft(draft)">
                  <el-icon :size="13"><Delete /></el-icon>
                  <span>删除</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </PageContainer>
</template>

<style scoped>
.drafts-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.head-left {
  display: flex;
  align-items: baseline;
  gap: 12px;
}

.page-title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
}

.page-sub {
  font-size: 13px;
  color: var(--text-secondary);
}

.creator-link {
  font-size: 13px;
  color: var(--el-color-primary);
  text-decoration: none;
}

.creator-link:hover {
  text-decoration: underline;
}

.type-tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 20px;
  border-bottom: 1px solid var(--el-border-color-lighter);
  padding-bottom: 12px;
}

.tab-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 16px;
  border: 1px solid var(--el-border-color);
  border-radius: 999px;
  background: var(--bg-card);
  color: var(--text-secondary);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
}

.tab-btn:hover {
  color: var(--el-color-primary);
  border-color: var(--el-color-primary);
}

.tab-btn.active {
  background: var(--el-color-primary);
  border-color: var(--el-color-primary);
  color: #fff;
}

.tab-count {
  font-size: 11px;
  opacity: 0.85;
}

.draft-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.draft-card {
  display: flex;
  gap: 18px;
  padding: 16px 20px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
}

.draft-cover-box {
  width: 150px;
  aspect-ratio: 16 / 10;
  border-radius: 8px;
  overflow: hidden;
  flex-shrink: 0;
  background: var(--el-fill-color-light);
}

.draft-cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.draft-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32px;
}

.draft-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.draft-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.type-tag {
  padding: 1px 8px;
  border-radius: 4px;
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-size: 11px;
  font-weight: 600;
  flex-shrink: 0;
}

.draft-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.draft-summary {
  margin: 8px 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.draft-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 6px;
}

.draft-time {
  font-size: 12px;
  color: var(--text-secondary);
}

.draft-actions {
  display: flex;
  gap: 8px;
}

.act-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 5px 14px;
  border: 1px solid var(--el-border-color);
  border-radius: 999px;
  background: transparent;
  font-size: 12px;
  color: var(--text-regular);
  cursor: pointer;
  transition: all 0.15s;
}

.act-btn.edit:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

.act-btn.danger:hover {
  border-color: var(--el-color-danger);
  color: var(--el-color-danger);
}

@media (max-width: 600px) {
  .draft-card {
    flex-direction: column;
  }

  .draft-cover-box {
    width: 100%;
    aspect-ratio: 16 / 9;
  }
}
</style>
