<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { CaretTop } from '@element-plus/icons-vue';
import PageContainer from '@/components/PageContainer.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import {
  getFeedbackBoardDetail,
  getProductLabel,
  getStatusLabel,
  unvoteFeedback,
  voteFeedback,
  type FeedbackBoardDetail,
} from '@/api/modules/feedback';
import { useAuthStore } from '@/stores/auth';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const detail = ref<FeedbackBoardDetail | null>(null);
const loading = ref(true);
const failed = ref(false);
const voting = ref(false);

/** 连续切换建议详情时，先发出的请求可能后到，用票号丢弃旧详情 */
let loadTicket = 0;

async function load() {
  const ticket = ++loadTicket;
  loading.value = true;
  failed.value = false;
  try {
    const data = await getFeedbackBoardDetail(String(route.params.id));
    if (ticket !== loadTicket) return;
    detail.value = data;
  } catch {
    if (ticket === loadTicket) failed.value = true;
  } finally {
    if (ticket === loadTicket) loading.value = false;
  }
}

async function handleVote() {
  if (!detail.value) return;
  if (!auth.isLogin) {
    ElMessage.info('请先登录后再投票支持建议');
    router.push({ name: 'login', query: { redirect: router.currentRoute.value.fullPath } });
    return;
  }

  if (voting.value) return;
  voting.value = true;

  const previousVoted = detail.value.votedByMe;
  const previousCount = detail.value.voteCount;

  try {
    if (previousVoted) {
      await unvoteFeedback(detail.value.id);
      detail.value.votedByMe = false;
      detail.value.voteCount = Math.max(0, previousCount - 1);
      ElMessage.success('已取消投票');
    } else {
      await voteFeedback(detail.value.id);
      detail.value.votedByMe = true;
      detail.value.voteCount = previousCount + 1;
      ElMessage.success('感谢支持！投票成功');
    }
  } catch (err: any) {
    detail.value.votedByMe = previousVoted;
    detail.value.voteCount = previousCount;
    ElMessage.error(err?.response?.data?.message || '投票操作失败');
  } finally {
    voting.value = false;
  }
}

function statusTagType(status: string): 'success' | 'warning' | 'info' | 'primary' | 'danger' {
  switch (status) {
    case 'resolved':
      return 'success';
    case 'processing':
      return 'primary';
    case 'pending':
      return 'warning';
    case 'rejected':
      return 'danger';
    default:
      return 'info';
  }
}

onMounted(() => load());
watch(() => route.params.id, () => load());
</script>

<template>
  <PageContainer>
    <div class="nav-bar">
      <el-button text @click="router.push('/feedback/board')">← 返回产品建议榜</el-button>
    </div>

    <StateLoading v-if="loading" :rows="4" />
    <StateError
      v-else-if="failed"
      message="无法读取该建议，或该建议未公开/已移出建议榜"
      @retry="load"
    />

    <article v-else-if="detail" class="detail-card">
      <header class="detail-header">
        <button
          type="button"
          class="vote-box"
          :class="{ voted: detail.votedByMe, loading: voting }"
          :title="detail.votedByMe ? '点击取消投票' : '点击投票支持'"
          @click="handleVote"
        >
          <el-icon class="vote-icon"><CaretTop /></el-icon>
          <span class="vote-count">{{ detail.voteCount }}</span>
          <span class="vote-text">{{ detail.votedByMe ? '已赞同' : '赞同' }}</span>
        </button>

        <div class="header-content">
          <div class="title-row">
            <h1>{{ detail.title }}</h1>
            <div class="header-tags">
              <el-tag effect="light">{{ getProductLabel(detail.productCode) }}</el-tag>
              <el-tag :type="statusTagType(detail.status)">
                {{ getStatusLabel(detail.status) }}
              </el-tag>
            </div>
          </div>
          <div class="meta-row">
            <span class="submitter">由 {{ detail.submitterName || '热心用户' }} 提出</span>
            <span class="meta-dot">·</span>
            <span class="published-time">
              公开于 {{ detail.publishedAt ? new Date(detail.publishedAt).toLocaleString() : '近期' }}
            </span>
          </div>
        </div>
      </header>

      <section class="description-section">
        <h2>建议描述</h2>
        <div class="description-body">{{ detail.description }}</div>
      </section>

      <footer class="detail-footer-note">
        <p class="note-text">
          💡 本建议由提交人主动公开并同步至社区建议榜。建议处于评估与流转阶段时保持公开；当进入终态关闭后将自动下榜。
        </p>
      </footer>
    </article>
  </PageContainer>
</template>

<style scoped>
.nav-bar {
  margin-bottom: 20px;
}

.detail-card {
  max-width: 900px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
  padding: 32px 36px;
}

.detail-header {
  display: flex;
  align-items: flex-start;
  gap: 20px;
  padding-bottom: 24px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.vote-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 64px;
  padding: 10px 4px;
  background: var(--el-fill-color-light);
  border: 1px solid var(--el-border-color);
  border-radius: 8px;
  color: var(--el-text-color-regular);
  cursor: pointer;
  transition: all 0.2s ease;
  flex-shrink: 0;
}

.vote-box:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}

.vote-box.voted {
  background: var(--el-color-primary-light-9);
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

.vote-box.voted .vote-icon {
  transform: scale(1.15);
}

.vote-icon {
  font-size: 18px;
  line-height: 1;
}

.vote-count {
  font-size: 16px;
  font-weight: 700;
  margin: 3px 0;
}

.vote-text {
  font-size: 12px;
}

.header-content {
  flex: 1;
  min-width: 0;
}

.title-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  flex-wrap: wrap;
}

.title-row h1 {
  font-size: 22px;
  font-weight: 700;
  margin: 0;
  color: var(--el-text-color-primary);
  line-height: 1.4;
}

.header-tags {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}

.meta-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  font-size: 14px;
  color: var(--el-text-color-secondary);
}

.meta-dot {
  opacity: 0.6;
}

.description-section {
  padding: 28px 0;
}

.description-section h2 {
  font-size: 16px;
  font-weight: 600;
  margin: 0 0 16px;
  color: var(--el-text-color-primary);
}

.description-body {
  white-space: pre-wrap;
  line-height: 1.8;
  font-size: 15px;
  color: var(--el-text-color-regular);
}

.detail-footer-note {
  margin-top: 12px;
  padding-top: 20px;
  border-top: 1px dashed var(--el-border-color-lighter);
}

.note-text {
  margin: 0;
  font-size: 13px;
  color: var(--el-text-color-secondary);
  line-height: 1.6;
}
</style>
