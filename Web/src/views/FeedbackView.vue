<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import {
  createFeedback,
  getFeedbacks,
  getProductLabel,
  getStatusLabel,
  type FeedbackInput,
  type FeedbackSummary,
} from '@/api/modules/feedback';

const router = useRouter();
const loading = ref(true);
const failed = ref(false);
const submitting = ref(false);
const feedbacks = ref<FeedbackSummary[]>([]);
const totalCount = ref(0);
const pageIndex = ref(1);
const form = ref<FeedbackInput>({
  productCode: 'web',
  type: 'bug',
  title: '',
  description: '',
  attachmentFileIds: [],
});

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    const result = await getFeedbacks(pageIndex.value);
    feedbacks.value = result.items;
    totalCount.value = result.totalCount;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function submit() {
  if (submitting.value) return;
  if (form.value.title.trim().length < 2 || form.value.description.trim().length < 5) {
    ElMessage.warning('标题至少 2 个字，描述至少 5 个字');
    return;
  }
  submitting.value = true;
  try {
    const result = await createFeedback(form.value);
    ElMessage.success('反馈提交成功');
    form.value.title = '';
    form.value.description = '';
    await router.push(`/feedback/${result.id}`);
  } finally {
    submitting.value = false;
  }
}

function typeLabel(type: string): string {
  switch (type) {
    case 'bug':
      return '问题反馈';
    case 'feature':
      return '功能建议';
    case 'experience':
      return '体验改进';
    default:
      return type;
  }
}

onMounted(load);
</script>

<template>
  <PageContainer>
    <div class="feedback-header">
      <div class="header-info">
        <h1>意见反馈</h1>
        <p>提交产品问题或改进建议。你的私有反馈仅对本人与平台管理人员可见；功能建议可自主决定是否公开至建议榜。</p>
      </div>
      <div class="header-action">
        <el-button type="primary" plain @click="router.push('/feedback/board')">
          浏览产品建议榜 →
        </el-button>
      </div>
    </div>

    <section class="feedback-panel">
      <h2>提交反馈</h2>
      <el-form label-position="top" @submit.prevent="submit">
        <el-form-item label="反馈类型">
          <el-radio-group v-model="form.type">
            <el-radio value="bug">问题反馈</el-radio>
            <el-radio value="feature">功能建议（支持公开至建议榜投票）</el-radio>
            <el-radio value="experience">体验改进</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="所属产品">
          <el-select v-model="form.productCode" style="width: 220px">
            <el-option label="互联网 Web" value="web" />
            <el-option label="移动应用 App" value="app" />
            <el-option label="游戏 ProjectEve" value="game" />
            <el-option label="桌面客户端" value="desktop" />
            <el-option label="管理后台" value="adminweb" />
            <el-option label="平台核心接口" value="core_api" />
          </el-select>
        </el-form-item>
        <el-form-item label="标题" required>
          <el-input v-model="form.title" maxlength="200" show-word-limit placeholder="简要描述问题或建议" />
        </el-form-item>
        <el-form-item label="详细说明" required>
          <el-input v-model="form.description" type="textarea" :rows="5" maxlength="4000" show-word-limit placeholder="问题出现的位置、操作过程或期望的改进" />
        </el-form-item>
        <el-button type="primary" :loading="submitting" @click="submit">提交反馈</el-button>
      </el-form>
    </section>

    <section class="feedback-panel">
      <h2>我的反馈</h2>
      <StateLoading v-if="loading" :rows="3" />
      <StateError v-else-if="failed" message="反馈列表加载失败" @retry="load" />
      <StateEmpty v-else-if="feedbacks.length === 0" description="暂无反馈记录" />
      <div v-else class="feedback-list">
        <button
          v-for="item in feedbacks"
          :key="item.id"
          class="feedback-item"
          type="button"
          @click="router.push(`/feedback/${item.id}`)"
        >
          <div class="feedback-item-main">
            <div class="item-title-row">
              <span class="feedback-item-title">{{ item.title }}</span>
              <el-tag size="small" effect="plain">{{ typeLabel(item.type) }}</el-tag>
              <el-tag v-if="item.isPublic" size="small" type="success" effect="plain">
                建议榜 · 赞同 {{ item.voteCount ?? 0 }}
              </el-tag>
            </div>
            <div class="item-sub">
              <span>{{ getProductLabel(item.productCode) }}</span>
            </div>
          </div>
          <div class="feedback-item-status">
            <span class="status-text">{{ getStatusLabel(item.status) }}</span>
            <span class="date-text">{{ new Date(item.createdAt).toLocaleDateString() }}</span>
          </div>
        </button>
        <el-pagination
          v-if="totalCount > 20"
          v-model:current-page="pageIndex"
          :page-size="20"
          :total="totalCount"
          layout="prev, pager, next"
          @current-change="load"
        />
      </div>
    </section>
  </PageContainer>
</template>

<style scoped>
.feedback-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 24px;
  flex-wrap: wrap;
}

.feedback-header h1 {
  font-size: 24px;
  margin: 0 0 8px;
  color: var(--el-text-color-primary);
}

.feedback-header p {
  color: var(--el-text-color-secondary);
  margin: 0;
  font-size: 14px;
}

.feedback-panel {
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
  padding: 24px;
  margin-bottom: 20px;
  background: var(--el-bg-color);
}

.feedback-panel h2 {
  font-size: 18px;
  margin: 0 0 20px;
  color: var(--el-text-color-primary);
}

.feedback-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.feedback-item {
  background: transparent;
  width: 100%;
  border: 1px solid var(--el-border-color-light);
  padding: 14px 18px;
  text-align: left;
  border-radius: 6px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  cursor: pointer;
  color: var(--el-text-color-regular);
  transition: all 0.2s ease;
}

.feedback-item:hover {
  border-color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}

.feedback-item-main {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.item-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.feedback-item-title {
  font-weight: 600;
  color: var(--el-text-color-primary);
  font-size: 15px;
}

.item-sub {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.feedback-item-status {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  font-size: 13px;
  flex-shrink: 0;
}

.status-text {
  font-weight: 500;
  color: var(--el-text-color-primary);
}

.date-text {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
</style>
