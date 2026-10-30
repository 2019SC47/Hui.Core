<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { CaretTop } from '@element-plus/icons-vue';
import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import {
  feedbackProductOptions,
  getFeedbackBoard,
  getProductLabel,
  getStatusLabel,
  unvoteFeedback,
  voteFeedback,
  type FeedbackBoardItem,
} from '@/api/modules/feedback';
import { useAuthStore } from '@/stores/auth';

const router = useRouter();
const auth = useAuthStore();

const loading = ref(true);
const failed = ref(false);
const items = ref<FeedbackBoardItem[]>([]);
const totalCount = ref(0);
const pageIndex = ref(1);
const selectedProduct = ref<string>('');
const votingId = ref<string | null>(null);

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    const result = await getFeedbackBoard({
      pageIndex: pageIndex.value,
      pageSize: 15,
      productCode: selectedProduct.value || undefined,
    });
    items.value = result.items;
    totalCount.value = result.totalCount;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

function handleProductChange(code: string) {
  selectedProduct.value = code;
  pageIndex.value = 1;
  load();
}

async function handleVote(item: FeedbackBoardItem, event: Event) {
  event.stopPropagation();
  if (!auth.isLogin) {
    ElMessage.info('请先登录后再投票支持建议');
    router.push({ name: 'login', query: { redirect: router.currentRoute.value.fullPath } });
    return;
  }

  if (votingId.value === item.id) return;
  votingId.value = item.id;

  const previousVoted = item.votedByMe;
  const previousCount = item.voteCount;

  try {
    if (previousVoted) {
      await unvoteFeedback(item.id);
      item.votedByMe = false;
      item.voteCount = Math.max(0, previousCount - 1);
      ElMessage.success('已取消投票');
    } else {
      await voteFeedback(item.id);
      item.votedByMe = true;
      item.voteCount = previousCount + 1;
      ElMessage.success('感谢支持！投票成功');
    }
  } catch (err: any) {
    item.votedByMe = previousVoted;
    item.voteCount = previousCount;
    ElMessage.error(err?.response?.data?.message || '投票操作失败');
  } finally {
    votingId.value = null;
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

onMounted(load);
</script>

<template>
  <PageContainer>
    <div class="board-header">
      <div class="header-main">
        <div class="header-title-row">
          <h1>产品建议榜</h1>
          <el-tag type="success" effect="plain" round class="public-badge">公开投票</el-tag>
        </div>
        <p class="header-desc">
          汇集大家提出的功能建议与灵感。为你支持的建议投上一票，助力 PEMS 持续迭代！
        </p>
      </div>
      <div class="header-actions">
        <el-button @click="router.push('/feedback')">我的私有反馈</el-button>
        <el-button type="primary" @click="router.push('/feedback')">提交新建议</el-button>
      </div>
    </div>

    <!-- Product Filter Tabs -->
    <div class="filter-bar">
      <div class="filter-pills">
        <button
          type="button"
          class="pill-btn"
          :class="{ active: selectedProduct === '' }"
          @click="handleProductChange('')"
        >
          全部产品
        </button>
        <button
          v-for="prod in feedbackProductOptions"
          :key="prod.value"
          type="button"
          class="pill-btn"
          :class="{ active: selectedProduct === prod.value }"
          @click="handleProductChange(prod.value)"
        >
          {{ prod.label }}
        </button>
      </div>
    </div>

    <!-- Suggestion List -->
    <StateLoading v-if="loading" :rows="5" />
    <StateError v-else-if="failed" message="建议榜数据加载失败" @retry="load" />
    <StateEmpty
      v-else-if="items.length === 0"
      description="该产品分类下暂无已公开建议，欢迎前往「提交反馈」分享你的想法！"
    />
    <div v-else class="board-list">
      <div
        v-for="item in items"
        :key="item.id"
        class="suggestion-card"
        @click="router.push(`/feedback/board/${item.id}`)"
      >
        <!-- Vote Box -->
        <button
          type="button"
          class="vote-box"
          :class="{ voted: item.votedByMe, loading: votingId === item.id }"
          :title="item.votedByMe ? '点击取消投票' : '点击投票支持'"
          @click="handleVote(item, $event)"
        >
          <el-icon class="vote-icon"><CaretTop /></el-icon>
          <span class="vote-count">{{ item.voteCount }}</span>
          <span class="vote-text">{{ item.votedByMe ? '已赞同' : '赞同' }}</span>
        </button>

        <!-- Content Box -->
        <div class="suggestion-main">
          <div class="suggestion-title-row">
            <h2 class="suggestion-title">{{ item.title }}</h2>
            <div class="suggestion-tags">
              <el-tag size="small" effect="light">{{ getProductLabel(item.productCode) }}</el-tag>
              <el-tag size="small" :type="statusTagType(item.status)">
                {{ getStatusLabel(item.status) }}
              </el-tag>
            </div>
          </div>
          <div class="suggestion-meta">
            <span class="submitter">{{ item.submitterName || '热心用户' }}</span>
            <span class="meta-dot">·</span>
            <span class="published-time">
              {{ item.publishedAt ? new Date(item.publishedAt).toLocaleDateString() : '近期公开' }}
            </span>
          </div>
        </div>
      </div>

      <div class="pagination-wrapper">
        <el-pagination
          v-if="totalCount > 15"
          v-model:current-page="pageIndex"
          :page-size="15"
          :total="totalCount"
          layout="prev, pager, next"
          @current-change="load"
        />
      </div>
    </div>
  </PageContainer>
</template>

<style scoped>
.board-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 24px;
  gap: 16px;
  flex-wrap: wrap;
}

.header-title-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.board-header h1 {
  font-size: 24px;
  font-weight: 700;
  margin: 0;
  color: var(--el-text-color-primary);
}

.public-badge {
  font-weight: 500;
}

.header-desc {
  color: var(--el-text-color-secondary);
  margin: 8px 0 0;
  font-size: 14px;
}

.header-actions {
  display: flex;
  gap: 10px;
}

.filter-bar {
  margin-bottom: 20px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.filter-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.pill-btn {
  background: var(--el-fill-color-light);
  border: 1px solid transparent;
  color: var(--el-text-color-regular);
  padding: 6px 14px;
  border-radius: 18px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.pill-btn:hover {
  color: var(--el-color-primary);
  border-color: var(--el-color-primary-light-5);
}

.pill-btn.active {
  background: var(--el-color-primary);
  color: #fff;
  border-color: var(--el-color-primary);
  font-weight: 600;
}

.board-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.suggestion-card {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 18px 20px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
  cursor: pointer;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.suggestion-card:hover {
  border-color: var(--el-color-primary-light-3);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.04);
}

.vote-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 58px;
  padding: 8px 4px;
  background: var(--el-fill-color-light);
  border: 1px solid var(--el-border-color);
  border-radius: 6px;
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
  font-size: 16px;
  line-height: 1;
}

.vote-count {
  font-size: 15px;
  font-weight: 700;
  margin: 2px 0;
}

.vote-text {
  font-size: 11px;
}

.suggestion-main {
  flex: 1;
  min-width: 0;
}

.suggestion-title-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.suggestion-title {
  font-size: 16px;
  font-weight: 600;
  margin: 0;
  color: var(--el-text-color-primary);
  line-height: 1.4;
}

.suggestion-tags {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}

.suggestion-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.meta-dot {
  opacity: 0.6;
}

.pagination-wrapper {
  margin-top: 20px;
  display: flex;
  justify-content: center;
}
</style>
