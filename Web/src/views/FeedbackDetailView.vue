<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import PageContainer from '@/components/PageContainer.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import {
  getFeedback,
  getProductLabel,
  getStatusLabel,
  publishFeedback,
  supplementFeedback,
  unpublishFeedback,
  type FeedbackDetail,
} from '@/api/modules/feedback';

const route = useRoute();
const router = useRouter();
const feedback = ref<FeedbackDetail | null>(null);
const loading = ref(true);
const failed = ref(false);
const submitting = ref(false);
const publishing = ref(false);
const message = ref('');

const isFeature = computed(() => feedback.value?.type === 'feature');
const canPublish = computed(() => {
  if (!feedback.value) return false;
  return isFeature.value && feedback.value.status !== 'rejected' && feedback.value.status !== 'closed';
});

/** 连续切换反馈详情时，先发出的请求可能后到，用票号丢弃旧详情 */
let loadTicket = 0;

async function load(options: { silent?: boolean } = {}) {
  const ticket = ++loadTicket;
  if (!options.silent) {
    loading.value = true;
    failed.value = false;
  }
  try {
    const detail = await getFeedback(String(route.params.id));
    if (ticket !== loadTicket) return;
    feedback.value = detail;
    failed.value = false;
  } catch {
    if (ticket === loadTicket && !options.silent) failed.value = true;
  } finally {
    if (ticket === loadTicket && !options.silent) loading.value = false;
  }
}

async function submit() {
  if (submitting.value) return;
  if (message.value.trim().length < 2) {
    ElMessage.warning('补充内容至少 2 个字');
    return;
  }
  submitting.value = true;
  try {
    await supplementFeedback(String(route.params.id), message.value);
    message.value = '';
    ElMessage.success('补充说明已提交');
    await load({ silent: true });
  } catch {
    /* 请求层已统一提示 */
  } finally {
    submitting.value = false;
  }
}

async function handleTogglePublish(toPublic: boolean) {
  if (!feedback.value) return;
  if (publishing.value) return;

  if (!toPublic) {
    try {
      await ElMessageBox.confirm(
        '从建议榜撤回后，该建议将不再展示在公开榜单中，也不再接受其他用户投票。确认撤回吗？',
        '撤回公开提示',
        { confirmButtonText: '确认撤回', cancelButtonText: '取消', type: 'warning' }
      );
    } catch {
      return;
    }
  }

  publishing.value = true;
  try {
    if (toPublic) {
      await publishFeedback(feedback.value.id);
      ElMessage.success('建议已公开到产品建议榜！');
    } else {
      await unpublishFeedback(feedback.value.id);
      ElMessage.success('已从产品建议榜撤回');
    }
    await load({ silent: true });
  } catch (err: any) {
    ElMessage.error(err?.response?.data?.message || '操作失败');
  } finally {
    publishing.value = false;
  }
}

onMounted(() => load());
watch(() => route.params.id, () => load());
</script>

<template>
  <PageContainer>
    <div class="top-nav">
      <el-button text @click="router.push('/feedback')">← 返回我的反馈</el-button>
    </div>

    <StateLoading v-if="loading" :rows="4" />
    <StateError v-else-if="failed" message="无法读取该反馈，或无权访问" @retry="load" />
    <section v-else-if="feedback" class="detail">
      <header class="detail-header">
        <div class="title-row">
          <h1>{{ feedback.title }}</h1>
          <div class="tags-group">
            <el-tag effect="light">{{ getProductLabel(feedback.productCode) }}</el-tag>
            <el-tag :type="feedback.status === 'resolved' ? 'success' : 'info'">
              {{ getStatusLabel(feedback.status) }}
            </el-tag>
            <el-tag v-if="feedback.isPublic" type="success" effect="dark">
              建议榜公开中 · 赞同 {{ feedback.voteCount ?? 0 }}
            </el-tag>
          </div>
        </div>
        <p class="meta">
          类型：{{ feedback.type === 'feature' ? '功能建议' : feedback.type === 'bug' ? '问题反馈' : '体验改进' }} ·
          提交时间：{{ new Date(feedback.createdAt).toLocaleString() }}
        </p>
      </header>

      <section class="description-box">
        <h2>详细说明</h2>
        <p class="description-text">{{ feedback.description }}</p>
      </section>

      <!-- Suggestion Board Integration for Feature Feedbacks -->
      <section v-if="isFeature" class="board-integration-card">
        <div class="card-header">
          <h3>产品建议榜公开设置</h3>
          <el-tag v-if="feedback.isPublic" type="success" size="small">已在建议榜公开</el-tag>
          <el-tag v-else type="info" size="small">当前私有</el-tag>
        </div>

        <div v-if="feedback.isPublic" class="board-status-published">
          <p class="status-desc">
            此建议目前正在建议榜公开展示中，已收到 <strong>{{ feedback.voteCount ?? 0 }}</strong> 位用户的赞同投票。
          </p>
          <div class="action-buttons">
            <el-button type="primary" plain @click="router.push(`/feedback/board/${feedback.id}`)">
              前往建议榜查看展示页 →
            </el-button>
            <el-button type="warning" plain :loading="publishing" @click="handleTogglePublish(false)">
              从建议榜撤回公开
            </el-button>
          </div>
        </div>

        <div v-else-if="canPublish" class="board-status-unreleased">
          <p class="status-desc">
            功能建议支持公开至社区建议榜。公开后其他用户可浏览并为你投票，平台团队将优先评估高票建议！
          </p>
          <div class="action-buttons">
            <el-button type="success" :loading="publishing" @click="handleTogglePublish(true)">
              公开到产品建议榜
            </el-button>
          </div>
        </div>

        <div v-else class="board-status-closed">
          <p class="status-desc status-hint">
            该建议当前已处于「{{ getStatusLabel(feedback.status) }}」终态，无法再公开发布至建议榜。
          </p>
        </div>
      </section>

      <section class="progress-section">
        <h2>处理进展</h2>
        <div v-if="!feedback.events || feedback.events.length === 0" class="empty-events">
          暂无处理进展记录
        </div>
        <el-timeline v-else>
          <el-timeline-item
            v-for="event in feedback.events"
            :key="event.id"
            :timestamp="new Date(event.createdAt).toLocaleString()"
          >
            <strong>{{ event.actorName || '平台处理人员' }}</strong>
            <p v-if="event.publicMessage" class="event-msg">{{ event.publicMessage }}</p>
          </el-timeline-item>
        </el-timeline>
      </section>

      <section v-if="feedback.status !== 'closed'" class="supplement-section">
        <h2>补充说明</h2>
        <el-input
          v-model="message"
          type="textarea"
          :rows="4"
          maxlength="2000"
          show-word-limit
          placeholder="补充复现步骤、场景或对处理进展的回复"
        />
        <div class="supplement-btn">
          <el-button type="primary" :loading="submitting" @click="submit">提交补充</el-button>
        </div>
      </section>
    </section>
  </PageContainer>
</template>

<style scoped>
.top-nav {
  margin-bottom: 20px;
}

.detail {
  max-width: 900px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
  padding: 32px 36px;
}

.detail-header {
  padding-bottom: 20px;
  border-bottom: 1px solid var(--el-border-color-lighter);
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

.tags-group {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}

.meta {
  color: var(--el-text-color-secondary);
  font-size: 13px;
  margin: 10px 0 0;
}

.description-box {
  padding: 24px 0;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.description-box h2 {
  font-size: 16px;
  font-weight: 600;
  margin: 0 0 12px;
  color: var(--el-text-color-primary);
}

.description-text {
  white-space: pre-wrap;
  line-height: 1.8;
  color: var(--el-text-color-regular);
  font-size: 15px;
  margin: 0;
}

.board-integration-card {
  margin: 24px 0;
  padding: 20px 24px;
  background: var(--el-fill-color-light);
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.card-header h3 {
  font-size: 15px;
  font-weight: 600;
  margin: 0;
  color: var(--el-text-color-primary);
}

.status-desc {
  margin: 0 0 16px;
  font-size: 14px;
  color: var(--el-text-color-regular);
  line-height: 1.6;
}

.status-hint {
  color: var(--el-text-color-secondary);
  margin-bottom: 0;
}

.action-buttons {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.progress-section {
  padding: 24px 0;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.progress-section h2 {
  font-size: 16px;
  font-weight: 600;
  margin: 0 0 16px;
  color: var(--el-text-color-primary);
}

.empty-events {
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.event-msg {
  margin: 6px 0 0;
  color: var(--el-text-color-regular);
  font-size: 14px;
  line-height: 1.6;
}

.supplement-section {
  padding-top: 24px;
}

.supplement-section h2 {
  font-size: 16px;
  font-weight: 600;
  margin: 0 0 14px;
  color: var(--el-text-color-primary);
}

.supplement-btn {
  margin-top: 14px;
}
</style>
