<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { ChatLineSquare, Delete } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { getReplies, getReplyCounts } from '@/api/modules/activity';
import { deleteComment as deleteBlogComment } from '@/api/modules/blog';
import { deleteReply as deleteForumReply } from '@/api/modules/forum';
import { deleteComment as deleteSpaceComment } from '@/api/modules/space';
import { deleteComment as deleteVideoComment } from '@/api/modules/video';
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
  { key: 'podcast', label: '播客' },
  { key: 'forum', label: '论坛' },
  { key: 'dynamic', label: '动态' },
];

const typeLabel: Record<string, string> = {
  video: '视频',
  blog: '博客',
  podcast: '播客',
  forum: '论坛',
  dynamic: '动态',
  space: '动态',
};

const list = ref<UIReply[]>([]);
const counts = ref<Record<string, number>>({});
const totalReplyCount = ref(0);
const activeType = ref('all');
const loading = ref(false);
const error = ref(false);

const filtered = computed(() => {
  if (activeType.value === 'all') return list.value;
  return list.value.filter(
    (r) => r.targetType === activeType.value || (r.targetType === 'space' && activeType.value === 'dynamic'),
  );
});

function countOf(key: string) {
  if (key === 'all') {
    return totalReplyCount.value || list.value.length;
  }
  if (counts.value[key] !== undefined) {
    return counts.value[key];
  }
  return list.value.filter((r) => r.targetType === key || (r.targetType === 'space' && key === 'dynamic')).length;
}

async function loadData() {
  if (!auth.isLogin) {
    list.value = [];
    return;
  }

  loading.value = true;
  error.value = false;
  try {
    const res = await getReplies({
      contentType:
        activeType.value === 'all' ? undefined : activeType.value === 'dynamic' ? 'space' : activeType.value,
      pageIndex: 1,
      pageSize: 50,
    });
    list.value = (res.items || []).map((x: UserReplyDto) => ({
      id: x.id,
      targetType: x.contentType,
      targetId: x.targetId,
      targetTitle: x.targetTitle || '主题内容',
      targetAuthor: x.targetAuthorName || '作者',
      content: x.content,
      likeCount: x.likeCount || 0,
      replyCount: x.replyCount || 0,
      createdAt: x.createdAt ? x.createdAt.slice(0, 10) : '最近',
    }));

    try {
      const c = await getReplyCounts();
      counts.value = c?.byType || {};
      totalReplyCount.value = c?.totalCount || 0;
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

function openTarget(reply: UIReply) {
  if (reply.targetType === 'video') {
    router.push(`/video/${reply.targetId}`);
  } else if (reply.targetType === 'blog') {
    router.push(`/blog/${reply.targetId}`);
  } else if (reply.targetType === 'forum') {
    router.push(`/forum/topic/${reply.targetId}`);
  } else if (reply.targetType === 'podcast') {
    router.push(`/podcast/${reply.targetId}`);
  } else if (reply.targetType === 'space' || reply.targetType === 'dynamic') {
    router.push('/dynamic');
  }
}

async function removeReply(reply: UIReply) {
  try {
    await ElMessageBox.confirm('确定删除该回复吗？', '删除回复', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
    });
  } catch {
    return;
  }

  try {
    if (reply.targetType === 'blog') {
      await deleteBlogComment(reply.id);
    } else if (reply.targetType === 'forum') {
      await deleteForumReply(reply.id);
    } else if (reply.targetType === 'space' || reply.targetType === 'dynamic') {
      await deleteSpaceComment(reply.id);
    } else if (reply.targetType === 'video') {
      await deleteVideoComment(reply.id);
    }
    list.value = list.value.filter((r) => r.id !== reply.id);
    ElMessage.success('已删除');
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
    <div class="replies-head">
      <div class="head-left">
        <h1 class="page-title">我的回复</h1>
        <span class="page-sub">查看与管理你在全站发表的所有评论与回复</span>
      </div>
      <router-link to="/creator" class="creator-link">返回创作中心</router-link>
    </div>

    <StateEmpty v-if="!auth.isLogin" description="请登录后查看你的发表回复" />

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
      <StateError v-else-if="error" message="回复记录加载失败" @retry="loadData" />
      <StateEmpty v-else-if="!filtered.length" description="暂无发表的回复记录" />

      <div v-else class="reply-list">
        <div v-for="reply in filtered" :key="reply.id" class="reply-card">
          <div class="reply-body">
            <div class="target-row">
              <span class="target-type">{{ typeLabel[reply.targetType] || reply.targetType }}</span>
              <span class="target-title" @click="openTarget(reply)">{{ reply.targetTitle }}</span>
              <span class="target-author">作者：{{ reply.targetAuthor }}</span>
            </div>
            <p class="reply-content">{{ reply.content }}</p>
            <div class="reply-footer">
              <span class="reply-time">{{ reply.createdAt }}</span>
              <div class="reply-actions">
                <button type="button" class="act-btn" @click="openTarget(reply)">
                  <el-icon :size="13"><ChatLineSquare /></el-icon>
                  <span>查看原内容</span>
                </button>
                <button type="button" class="act-btn danger" @click="removeReply(reply)">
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
.replies-head {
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

.reply-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.reply-card {
  padding: 16px 20px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
}

.target-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
}

.target-type {
  padding: 1px 8px;
  border-radius: 4px;
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-size: 11px;
  font-weight: 600;
  flex-shrink: 0;
}

.target-title {
  font-weight: 600;
  color: var(--text-primary);
  cursor: pointer;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  flex: 1;
}

.target-title:hover {
  color: var(--el-color-primary);
}

.target-author {
  font-size: 12px;
  color: var(--text-secondary);
  flex-shrink: 0;
}

.reply-content {
  margin: 10px 0 12px;
  font-size: 14px;
  line-height: 1.6;
  color: var(--text-regular);
  word-break: break-all;
}

.reply-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 10px;
  border-top: 1px solid var(--el-border-color-lighter);
}

.reply-time {
  font-size: 12px;
  color: var(--text-secondary);
}

.reply-actions {
  display: flex;
  gap: 8px;
}

.act-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 12px;
  border: 1px solid var(--el-border-color);
  border-radius: 999px;
  background: transparent;
  font-size: 12px;
  color: var(--text-regular);
  cursor: pointer;
  transition: all 0.15s;
}

.act-btn:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

.act-btn.danger:hover {
  border-color: var(--el-color-danger);
  color: var(--el-color-danger);
}
</style>
