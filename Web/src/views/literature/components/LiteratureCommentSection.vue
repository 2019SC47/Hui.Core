<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import StateEmpty from '@/components/StateEmpty.vue';
import StateLoading from '@/components/StateLoading.vue';
import { useAuthStore } from '@/stores/auth';
import {
  createLiteratureComment,
  deleteLiteratureComment,
  getLiteratureComments,
  likeLiteratureComment,
  unlikeLiteratureComment,
  type LiteratureComment,
} from '@/api/modules/literature';

const props = withDefaults(
  defineProps<{
    workId: string;
    chapterId?: string | null;
    title?: string;
  }>(),
  {
    chapterId: null,
    title: '书友评论',
  }
);

const emit = defineEmits<{
  (e: 'commentAdded'): void;
}>();

const router = useRouter();
const auth = useAuthStore();

const comments = ref<LiteratureComment[]>([]);
const totalCount = ref(0);
const pageIndex = ref(1);
const pageSize = ref(10);
const loading = ref(false);
const submitting = ref(false);
const inputContent = ref('');

async function loadComments() {
  if (!props.workId) return;
  loading.value = true;
  try {
    const res = await getLiteratureComments({
      workId: props.workId,
      chapterId: props.chapterId || undefined,
      pageIndex: pageIndex.value,
      pageSize: pageSize.value,
      sort: 'latest',
    });
    comments.value = res.items || [];
    totalCount.value = res.totalCount || 0;
  } catch {
    comments.value = [];
    totalCount.value = 0;
  } finally {
    loading.value = false;
  }
}

async function handleSubmit() {
  const content = inputContent.value.trim();
  if (!content) {
    ElMessage.warning('请输入评论内容');
    return;
  }
  if (!auth.isLogin) {
    ElMessage.warning('请先登录后再发表评论');
    await router.push({ path: '/login' });
    return;
  }
  if (content.length > 1000) {
    ElMessage.warning('评论字数不能超过 1000 字');
    return;
  }

  submitting.value = true;
  try {
    await createLiteratureComment({
      workId: props.workId,
      chapterId: props.chapterId || undefined,
      content,
    });
    inputContent.value = '';
    ElMessage.success('评论发表成功');
    emit('commentAdded');
    pageIndex.value = 1;
    await loadComments();
  } catch {
    // 错误由 http 拦截器提示
  } finally {
    submitting.value = false;
  }
}

async function handleToggleLike(item: LiteratureComment) {
  if (!auth.isLogin) {
    ElMessage.warning('请先登录');
    await router.push({ path: '/login' });
    return;
  }
  const originalLiked = item.isLiked;
  const originalCount = item.likeCount;

  // 乐观更新
  item.isLiked = !originalLiked;
  item.likeCount = originalLiked ? Math.max(0, originalCount - 1) : originalCount + 1;

  try {
    if (originalLiked) {
      await unlikeLiteratureComment(item.id);
    } else {
      await likeLiteratureComment(item.id);
    }
  } catch {
    // 恢复
    item.isLiked = originalLiked;
    item.likeCount = originalCount;
  }
}

async function handleDelete(item: LiteratureComment) {
  try {
    await ElMessageBox.confirm('确定要删除这条评论吗？', '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消',
    });
    await deleteLiteratureComment(item.id);
    ElMessage.success('评论已删除');
    comments.value = comments.value.filter((c) => c.id !== item.id);
    totalCount.value = Math.max(0, totalCount.value - 1);
  } catch {
    // 取消或异常
  }
}

function handlePageChange(newPage: number) {
  pageIndex.value = newPage;
  void loadComments();
}

function formatDate(iso: string) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

watch(
  () => [props.workId, props.chapterId],
  () => {
    pageIndex.value = 1;
    void loadComments();
  }
);

onMounted(() => {
  void loadComments();
});
</script>

<template>
  <div class="literature-comment-section">
    <div class="section-header">
      <h3 class="section-title">
        {{ title }} <span class="count-badge">({{ totalCount }})</span>
      </h3>
    </div>

    <!-- 发表评论区 -->
    <div class="comment-editor">
      <el-input
        v-model="inputContent"
        type="textarea"
        :rows="3"
        maxlength="1000"
        show-word-limit
        placeholder="写下你的想法与书友交流探讨..."
        :disabled="submitting"
      />
      <div class="editor-actions">
        <el-button
          type="primary"
          :loading="submitting"
          @click="handleSubmit"
        >
          发表评论
        </el-button>
      </div>
    </div>

    <!-- 评论列表 -->
    <div class="comment-list-container">
      <StateLoading v-if="loading" :rows="3" />
      <StateEmpty v-else-if="!comments.length" description="暂无书友评论，来发第一条吧！" />
      <div v-else class="comment-items">
        <div v-for="item in comments" :key="item.id" class="comment-item">
          <div class="avatar-col">
            <el-avatar :size="36" :src="item.userAvatar || undefined">
              {{ item.userName ? item.userName.slice(0, 1) : '友' }}
            </el-avatar>
          </div>
          <div class="content-col">
            <div class="meta-row">
              <span class="user-name">{{ item.userName || '书友' }}</span>
              <el-tag v-if="item.isTop" size="small" type="danger" effect="plain" class="top-tag">置顶</el-tag>
              <span v-if="item.chapterTitle" class="chapter-tag">
                《{{ item.chapterTitle }}》
              </span>
              <span class="time">{{ formatDate(item.createdAt) }}</span>
            </div>
            <div class="comment-text">{{ item.content }}</div>
            <div class="action-row">
              <button
                type="button"
                class="like-btn"
                :class="{ active: item.isLiked }"
                @click="handleToggleLike(item)"
              >
                <span class="like-icon">{{ item.isLiked ? '♥' : '♡' }}</span>
                <span>{{ item.likeCount > 0 ? item.likeCount : '点赞' }}</span>
              </button>
              <button
                v-if="auth.isLogin && auth.userId === item.userId"
                type="button"
                class="delete-btn"
                @click="handleDelete(item)"
              >
                删除
              </button>
            </div>
          </div>
        </div>

        <div v-if="totalCount > pageSize" class="pagination-row">
          <el-pagination
            background
            layout="prev, pager, next"
            :current-page="pageIndex"
            :page-size="pageSize"
            :total="totalCount"
            @current-change="handlePageChange"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.literature-comment-section {
  padding: 28px 0;
  border-top: 1px solid var(--border-line);
  margin-top: 24px;
}
.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 18px;
}
.section-title {
  font-size: 18px;
  font-weight: 600;
  margin: 0;
  color: var(--text-primary);
}
.count-badge {
  font-size: 14px;
  color: var(--text-secondary);
  font-weight: normal;
}
.comment-editor {
  margin-bottom: 24px;
}
.editor-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 10px;
}
.comment-list-container {
  min-height: 120px;
}
.comment-items {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.comment-item {
  display: flex;
  gap: 14px;
  padding: 14px 0;
  border-bottom: 1px solid var(--border-line);
}
.avatar-col {
  flex-shrink: 0;
}
.content-col {
  flex: 1;
  min-width: 0;
}
.meta-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  flex-wrap: wrap;
}
.user-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}
.top-tag {
  height: 20px;
  padding: 0 6px;
}
.chapter-tag {
  font-size: 12px;
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
  padding: 2px 6px;
  border-radius: 4px;
}
.time {
  font-size: 12px;
  color: var(--text-secondary);
  margin-left: auto;
}
.comment-text {
  font-size: 14px;
  line-height: 1.6;
  color: var(--text-primary);
  word-break: break-word;
  white-space: pre-wrap;
  margin-bottom: 8px;
}
.action-row {
  display: flex;
  align-items: center;
  gap: 16px;
}
.like-btn,
.delete-btn {
  border: 0;
  background: transparent;
  cursor: pointer;
  font-size: 13px;
  color: var(--text-secondary);
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 4px;
  transition: color 0.2s;
}
.like-btn:hover {
  color: var(--el-color-primary);
}
.like-btn.active {
  color: var(--el-color-danger);
}
.like-icon {
  font-size: 15px;
}
.delete-btn:hover {
  color: var(--el-color-danger);
}
.pagination-row {
  display: flex;
  justify-content: center;
  margin-top: 20px;
}
</style>
