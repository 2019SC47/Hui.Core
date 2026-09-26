<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { ChatLineSquare, Delete } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import { getReplies, getReplyCounts } from '@/api/modules/activity';
import { deleteComment as deleteBlogComment } from '@/api/modules/blog';
import { deleteReply as deleteForumReply } from '@/api/modules/forum';
import { deleteComment as deleteSpaceComment } from '@/api/modules/space';
import { deleteComment as deleteVideoComment } from '@/api/modules/video';
import { myReplies as mockReplies } from '@/mock/creator';
import { videos } from '@/mock/portal';
import { useAuthStore } from '@/stores/auth';
import type { UserReplyDto } from '@/types/activity';

const router = useRouter();
const auth = useAuthStore();

interface UIReply {
  id: string;
  targetType: string;
  targetId: string;
  targetTitle: string;
  targetAuthor: string;
  content: string;
  likeCount: number;
  replyCount: number;
  createdAt: string;
}

const typeTabs = [
  { key: 'all', label: '全部' },
  { key: 'video', label: '视频' },
  { key: 'blog', label: '博客' },
  { key: 'forum', label: '论坛' },
  { key: 'dynamic', label: '动态' },
];

const typeLabel: Record<string, string> = {
  video: '视频',
  blog: '博客',
  forum: '论坛',
  dynamic: '动态',
  space: '动态',
};

const list = ref<UIReply[]>([]);
const counts = ref<Record<string, number>>({});
const activeType = ref('all');
const isRealApi = ref(false);
const loading = ref(false);

const filtered = computed(() => {
  if (activeType.value === 'all') return list.value;
  return list.value.filter((r) => r.targetType === activeType.value || (r.targetType === 'space' && activeType.value === 'dynamic'));
});

function countOf(key: string) {
  if (isRealApi.value && counts.value[key] !== undefined) {
    return counts.value[key];
  }
  return key === 'all'
    ? list.value.length
    : list.value.filter((r) => r.targetType === key || (r.targetType === 'space' && key === 'dynamic')).length;
}

function initMock() {
  isRealApi.value = false;
  list.value = mockReplies.map((r) => ({
    id: String(r.id),
    targetType: r.targetType,
    targetId: String(r.id),
    targetTitle: r.targetTitle,
    targetAuthor: r.targetAuthor,
    content: r.content,
    likeCount: r.likeCount,
    replyCount: r.replyCount,
    createdAt: r.createdAt,
  }));
}

async function loadData() {
  if (!auth.isLogin) {
    initMock();
    return;
  }

  loading.value = true;
  try {
    const res = await getReplies({
      contentType: activeType.value === 'all' ? undefined : (activeType.value === 'dynamic' ? 'space' : activeType.value),
      pageIndex: 1,
      pageSize: 50,
    });
    isRealApi.value = true;
    list.value = res.items.map((x: UserReplyDto) => ({
      id: x.id,
      targetType: x.contentType,
      targetId: x.targetId,
      targetTitle: x.targetTitle || '查看详情',
      targetAuthor: x.targetAuthorName || '作者',
      content: x.content,
      likeCount: x.likeCount,
      replyCount: x.replyCount,
      createdAt: x.createdAt ? new Date(x.createdAt).toLocaleDateString() : '最近',
    }));

    try {
      const countRes = await getReplyCounts();
      counts.value = {
        all: countRes.totalCount,
        ...countRes.byType,
      };
      if (counts.value.space !== undefined) {
        counts.value.dynamic = counts.value.space;
      }
    } catch {
      /* ignore count error */
    }
  } catch {
    initMock();
  } finally {
    loading.value = false;
  }
}

function openTarget(item: UIReply) {
  if (item.targetType === 'video') {
    if (isRealApi.value) {
      router.push(`/video/${item.targetId}`);
    } else {
      const video = videos.find((v) => v.title === item.targetTitle);
      if (video) router.push(`/video/${video.id}`);
      else ElMessage.info('未找到对应视频');
    }
  } else if (item.targetType === 'blog') {
    router.push(`/blog/${item.targetId}`);
  } else if (item.targetType === 'forum') {
    router.push(`/forum/topic/${item.targetId}`);
  } else if (item.targetType === 'space' || item.targetType === 'dynamic') {
    router.push(`/space/${item.targetId}`);
  } else {
    ElMessage.info('该来源暂无详情入口');
  }
}

async function removeReply(item: UIReply) {
  try {
    await ElMessageBox.confirm('删除后不可恢复，确定删除这条回复吗？', '提示', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
    });
  } catch {
    return;
  }

  if (isRealApi.value) {
    try {
      if (item.targetType === 'video') {
        await deleteVideoComment(item.id);
      } else if (item.targetType === 'blog') {
        await deleteBlogComment(item.id);
      } else if (item.targetType === 'forum') {
        await deleteForumReply(item.id);
      } else if (item.targetType === 'space') {
        await deleteSpaceComment(item.id);
      }
      ElMessage.success('已删除');
      await loadData();
    } catch {
      ElMessage.error('删除失败');
    }
    return;
  }

  list.value = list.value.filter((r) => r.id !== item.id);
  ElMessage.success('已删除');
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
      <h1 class="page-title">我的回复</h1>
      <span class="head-sub">共 {{ list.length }} 条</span>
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

    <div class="reply-card">
      <div v-for="item in filtered" :key="item.id" class="reply-row">
        <span class="type-tag" :class="item.targetType">{{ typeLabel[item.targetType] }}</span>
        <div class="reply-body">
          <div class="reply-target" @click="openTarget(item)">{{ item.targetTitle }}</div>
          <div class="reply-from">来自 {{ item.targetAuthor }}</div>
          <div class="reply-content">{{ item.content }}</div>
          <div class="reply-meta">
            <span class="meta-item">
              <el-icon :size="13"><ChatLineSquare /></el-icon>
              {{ item.replyCount }} 条回复
            </span>
            <span class="meta-item">{{ item.likeCount }} 赞</span>
            <span class="meta-item">{{ item.createdAt }}</span>
          </div>
        </div>
        <button type="button" class="del-btn" title="删除" @click="removeReply(item)">
          <el-icon :size="14"><Delete /></el-icon>
        </button>
      </div>
      <div v-if="!filtered.length" class="reply-empty">暂无回复</div>
    </div>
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

.reply-card {
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  overflow: hidden;
}

.reply-row {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 16px 20px;
}

.reply-row + .reply-row {
  border-top: 1px solid var(--el-border-color-lighter);
}

.type-tag {
  flex-shrink: 0;
  padding: 3px 10px;
  border-radius: 4px;
  font-size: 12px;
}

.type-tag.video {
  background: rgba(251, 114, 153, 0.12);
  color: #fb7299;
}

.type-tag.blog {
  background: rgba(35, 173, 229, 0.12);
  color: #23ade5;
}

.type-tag.forum {
  background: rgba(35, 197, 160, 0.12);
  color: #23c5a0;
}

.type-tag.dynamic {
  background: rgba(160, 109, 242, 0.12);
  color: #a06df2;
}

.reply-body {
  flex: 1;
  min-width: 0;
}

.reply-target {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  cursor: pointer;
}

.reply-target:hover {
  color: var(--el-color-primary);
}

.reply-from {
  margin-top: 3px;
  font-size: 12px;
  color: var(--text-secondary);
}

.reply-content {
  margin-top: 8px;
  padding: 8px 12px;
  border-radius: 6px;
  background: var(--el-fill-color-lighter);
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-regular);
}

.reply-meta {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--text-secondary);
}

.meta-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.del-btn {
  flex-shrink: 0;
  padding: 6px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
}

.del-btn:hover {
  background: var(--el-color-danger-light-9);
  color: var(--el-color-danger);
}

.reply-empty {
  padding: 80px 0;
  text-align: center;
  font-size: 14px;
  color: var(--text-secondary);
}
</style>
