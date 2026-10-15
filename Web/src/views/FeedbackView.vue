<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { createFeedback, getFeedbacks, type FeedbackInput, type FeedbackSummary } from '@/api/modules/feedback';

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

onMounted(load);
</script>

<template>
  <PageContainer>
    <div class="feedback-header">
      <div>
        <h1>意见反馈</h1>
        <p>提交产品问题或改进建议，你的反馈仅对本人和平台管理人员可见。</p>
      </div>
    </div>

    <section class="feedback-panel">
      <h2>提交反馈</h2>
      <el-form label-position="top" @submit.prevent="submit">
        <el-form-item label="反馈类型">
          <el-radio-group v-model="form.type">
            <el-radio value="bug">问题反馈</el-radio>
            <el-radio value="feature">功能建议</el-radio>
            <el-radio value="experience">体验改进</el-radio>
          </el-radio-group>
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
        <button v-for="item in feedbacks" :key="item.id" class="feedback-item" type="button" @click="router.push(`/feedback/${item.id}`)">
          <span class="feedback-item-title">{{ item.title }}</span>
          <span>{{ item.status }} · {{ new Date(item.createdAt).toLocaleDateString() }}</span>
        </button>
        <el-pagination v-if="totalCount > 20" v-model:current-page="pageIndex" :page-size="20" :total="totalCount" layout="prev, pager, next" @current-change="load" />
      </div>
    </section>
  </PageContainer>
</template>

<style scoped>
.feedback-header { margin-bottom: 24px; }
.feedback-header h1 { font-size: 24px; margin: 0 0 8px; }
.feedback-header p { color: var(--el-text-color-secondary); margin: 0; }
.feedback-panel { border: 1px solid var(--el-border-color-light); border-radius: 8px; padding: 24px; margin-bottom: 20px; }
.feedback-panel h2 { font-size: 18px; margin: 0 0 20px; }
.feedback-list { display: flex; flex-direction: column; gap: 8px; }
.feedback-item { background: transparent; width: 100%; border: 1px solid var(--el-border-color-light); padding: 14px; text-align: left; border-radius: 6px; display: flex; justify-content: space-between; gap: 16px; cursor: pointer; color: var(--el-text-color-regular); }
.feedback-item:hover { border-color: var(--el-color-primary); }
.feedback-item-title { font-weight: 600; color: var(--el-text-color-primary); }
</style>
