<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Delete, EditPen } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import { getDraftCounts, getDrafts } from '@/api/modules/activity';
import { deletePost as deleteBlog } from '@/api/modules/blog';
import { deleteVideo } from '@/api/modules/video';
import { drafts as mockDrafts } from '@/mock/creator';
import { makeCover } from '@/mock/portal';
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
  cover: string;
  status: string;
  reason?: string;
  updatedAt: string;
}

const typeTabs = [
  { key: 'all', label: '全部' },
  { key: 'video', label: '视频' },
  { key: 'blog', label: '博客' },
  { key: 'dynamic', label: '动态' },
];

const typeLabel: Record<string, string> = {
  video: '视频',
  blog: '博客',
  dynamic: '动态',
  space: '动态',
};

const list = ref<UIDraft[]>([]);
const counts = ref<Record<string, number>>({});
const activeType = ref('all');
const isRealApi = ref(false);
const loading = ref(false);

const filtered = computed(() => {
  if (activeType.value === 'all') return list.value;
  return list.value.filter((d) => d.type === activeType.value);
});

function countOf(key: string) {
  if (isRealApi.value && counts.value[key] !== undefined) {
    return counts.value[key];
  }
  return key === 'all' ? list.value.length : list.value.filter((d) => d.type === key).length;
}

function initMock() {
  isRealApi.value = false;
  list.value = mockDrafts.map((d) => ({
    id: String(d.id),
    type: d.type,
    contentId: String(d.id),
    title: d.title,
    summary: d.summary,
    cover: d.cover,
    status: d.status,
    reason: d.reason,
    updatedAt: d.updatedAt,
  }));
}

async function loadData() {
  if (!auth.isLogin) {
    initMock();
    return;
  }

  loading.value = true;
  try {
    const res = await getDrafts({
      contentType: activeType.value === 'all' ? undefined : activeType.value,
      pageIndex: 1,
      pageSize: 50,
    });
    isRealApi.value = true;
    list.value = res.items.map((x: UserDraftDto) => ({
      id: `${x.contentType}-${x.contentId}`,
      type: x.contentType,
      contentId: x.contentId,
      title: x.title,
      summary: x.summary || '暂无摘要',
      cover: x.cover || makeCover(50),
      status: '未提交',
      updatedAt: x.updatedAt ? new Date(x.updatedAt).toLocaleDateString() : '最近',
    }));

    try {
      const countRes = await getDraftCounts();
      counts.value = {
        all: countRes.totalCount,
        ...countRes.byType,
      };
    } catch {
      /* ignore counts error */
    }
  } catch {
    initMock();
  } finally {
    loading.value = false;
  }
}

function continueEdit(item: UIDraft) {
  if (item.type === 'blog') {
    router.push(`/blog/edit/${item.contentId}`);
    return;
  }
  ElMessage.info(`${typeLabel[item.type] || item.type}草稿编辑器待接入`);
}

async function removeDraft(item: UIDraft) {
  try {
    await ElMessageBox.confirm(`删除「${item.title}」后不可恢复，确定删除吗？`, '提示', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
    });
  } catch {
    return;
  }

  if (isRealApi.value) {
    try {
      if (item.type === 'blog') {
        await deleteBlog(item.contentId);
      } else if (item.type === 'video') {
        await deleteVideo(item.contentId);
      }
      ElMessage.success('草稿已删除');
      await loadData();
    } catch {
      ElMessage.error('删除失败');
    }
    return;
  }

  list.value = list.value.filter((d) => d.id !== item.id);
  ElMessage.success('草稿已删除');
}

watch(activeType, () => {
  if (isRealApi.value) {
    void loadData();
  }
});

onMounted(() => {
  void loadData();
});
</script>

<template>
  <PageContainer>
    <div class="head-row">
      <h1 class="page-title">草稿箱</h1>
      <span class="head-sub">共 {{ list.length }} 份草稿（当前为演示数据）</span>
    </div>

    <div class="type-bar">
      <button
        v-for="tab in typeTabs"
        :key="tab.key"
        type="button"
        class="type-chip"
        :class="{ active: activeType === tab.key }"
        @click="activeType = tab.key"
      >
        {{ tab.label }}
        <em class="chip-count">{{ countOf(tab.key) }}</em>
      </button>
    </div>

    <div v-if="filtered.length" class="draft-grid">
      <div v-for="item in filtered" :key="item.id" class="draft-card">
        <div class="cover-wrap">
          <img class="draft-cover" :src="item.cover" :alt="item.title" />
          <span class="type-tag" :class="item.type">{{ typeLabel[item.type] }}</span>
        </div>
        <div class="draft-body">
          <div class="draft-title">{{ item.title }}</div>
          <div class="draft-summary">{{ item.summary }}</div>
          <div class="draft-status">
            <span class="status-pill" :class="item.status === '已退回' ? 'rejected' : 'pending'">{{ item.status }}</span>
            <span v-if="item.reason" class="draft-reason">原因：{{ item.reason }}</span>
          </div>
          <div class="draft-foot">
            <span class="draft-time">编辑于 {{ item.updatedAt }}</span>
            <div class="draft-actions">
              <button type="button" class="act-btn" @click="continueEdit(item)">
                <el-icon :size="13"><EditPen /></el-icon>
                <span>继续编辑</span>
              </button>
              <button type="button" class="act-btn danger" @click="removeDraft(item)">
                <el-icon :size="13"><Delete /></el-icon>
                <span>删除</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div v-else class="draft-empty">暂无草稿</div>
  </PageContainer>
</template>

<style scoped>
.head-row {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 14px;
}

.page-title {
  margin: 0;
  font-size: 22px;
  color: var(--text-primary);
}

.head-sub {
  font-size: 13px;
  color: var(--text-secondary);
}

.type-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}

.type-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 14px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 999px;
  background: var(--bg-card);
  color: var(--text-regular);
  font-size: 13px;
  cursor: pointer;
}

.type-chip:hover {
  border-color: var(--el-color-primary-light-3);
  color: var(--el-color-primary);
}

.type-chip.active {
  border-color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-weight: 600;
}

.chip-count {
  font-size: 12px;
  font-style: normal;
  color: var(--text-secondary);
}

.type-chip.active .chip-count {
  color: var(--el-color-primary);
}

.draft-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
}

.draft-card {
  display: flex;
  flex-direction: column;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  overflow: hidden;
}

.cover-wrap {
  position: relative;
}

.draft-cover {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 7;
  object-fit: cover;
}

.type-tag {
  position: absolute;
  left: 10px;
  top: 10px;
  padding: 2px 9px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  font-size: 12px;
}

.type-tag.blog {
  background: rgba(35, 173, 229, 0.85);
}

.type-tag.dynamic {
  background: rgba(160, 109, 242, 0.85);
}

.draft-body {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: 14px 16px 16px;
}

.draft-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.draft-summary {
  margin-top: 6px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.draft-status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
}

.status-pill {
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 12px;
}

.status-pill.pending {
  background: var(--el-fill-color);
  color: var(--text-secondary);
}

.status-pill.rejected {
  background: rgba(245, 108, 108, 0.14);
  color: #f56c6c;
}

.draft-reason {
  font-size: 12px;
  color: var(--el-color-danger);
}

.draft-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: auto;
  padding-top: 12px;
}

.draft-time {
  font-size: 12px;
  color: var(--text-secondary);
}

.draft-actions {
  display: flex;
  gap: 6px;
}

.act-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 5px 10px;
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

.draft-empty {
  padding: 80px 0;
  text-align: center;
  font-size: 14px;
  color: var(--text-secondary);
}
</style>
