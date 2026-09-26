<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { ChatLineSquare, Delete } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import { myReplies } from '@/mock/creator';
import { videos } from '@/mock/portal';
import type { MyReply } from '@/types/portal';

const router = useRouter();

const typeTabs = [
  { key: 'all', label: '全部' },
  { key: 'video', label: '视频' },
  { key: 'blog', label: '博客' },
  { key: 'forum', label: '论坛' },
  { key: 'dynamic', label: '动态' },
];

const typeLabel: Record<MyReply['targetType'], string> = {
  video: '视频',
  blog: '博客',
  forum: '论坛',
  dynamic: '动态',
};

const list = ref<MyReply[]>(myReplies.map((r) => ({ ...r })));
const activeType = ref('all');

const filtered = computed(() =>
  activeType.value === 'all' ? list.value : list.value.filter((r) => r.targetType === activeType.value),
);

function countOf(key: string) {
  return key === 'all' ? list.value.length : list.value.filter((r) => r.targetType === key).length;
}

function openTarget(item: MyReply) {
  if (item.targetType !== 'video') {
    ElMessage.info('该来源暂无详情入口');
    return;
  }
  const video = videos.find((v) => v.title === item.targetTitle);
  if (!video) {
    ElMessage.info('该来源暂无详情入口');
    return;
  }
  router.push(`/video/${video.id}`);
}

async function removeReply(item: MyReply) {
  try {
    await ElMessageBox.confirm('删除后不可恢复，确定删除这条回复吗？', '提示', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
    });
  } catch {
    return;
  }
  list.value = list.value.filter((r) => r.id !== item.id);
  ElMessage.success('已删除');
}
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
