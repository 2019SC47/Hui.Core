<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import PageContainer from '@/components/PageContainer.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { getFeedback, supplementFeedback, type FeedbackDetail } from '@/api/modules/feedback';

const route = useRoute();
const router = useRouter();
const feedback = ref<FeedbackDetail | null>(null);
const loading = ref(true);
const failed = ref(false);
const submitting = ref(false);
const message = ref('');

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    feedback.value = await getFeedback(String(route.params.id));
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function submit() {
  if (submitting.value || message.value.trim().length < 2) {
    ElMessage.warning('补充内容至少 2 个字');
    return;
  }
  submitting.value = true;
  try {
    await supplementFeedback(String(route.params.id), message.value);
    message.value = '';
    ElMessage.success('补充说明已提交');
    await load();
  } finally {
    submitting.value = false;
  }
}

onMounted(load);
watch(() => route.params.id, load);
</script>

<template>
  <PageContainer>
    <el-button text @click="router.push('/feedback')">返回我的反馈</el-button>
    <StateLoading v-if="loading" :rows="4" />
    <StateError v-else-if="failed" message="无法读取该反馈，或无权访问" @retry="load" />
    <section v-else-if="feedback" class="detail">
      <header>
        <h1>{{ feedback.title }}</h1>
        <el-tag>{{ feedback.status }}</el-tag>
      </header>
      <p class="meta">{{ feedback.type }} · {{ new Date(feedback.createdAt).toLocaleString() }}</p>
      <p class="description">{{ feedback.description }}</p>

      <h2>处理进展</h2>
      <el-timeline>
        <el-timeline-item v-for="event in feedback.events" :key="event.id" :timestamp="new Date(event.createdAt).toLocaleString()">
          <strong>{{ event.actorName }}</strong>
          <p>{{ event.publicMessage }}</p>
        </el-timeline-item>
      </el-timeline>

      <div v-if="feedback.status !== 'closed'" class="supplement">
        <h2>补充说明</h2>
        <el-input v-model="message" type="textarea" :rows="4" maxlength="2000" show-word-limit placeholder="补充复现步骤或处理反馈" />
        <el-button type="primary" :loading="submitting" @click="submit">提交补充</el-button>
      </div>
    </section>
  </PageContainer>
</template>

<style scoped>
.detail { max-width: 900px; padding: 20px 0; }
header { display: flex; align-items: center; gap: 16px; }
h1 { font-size: 24px; margin: 0; }
h2 { margin: 28px 0 18px; font-size: 18px; }
.meta { color: var(--el-text-color-secondary); }
.description { white-space: pre-wrap; line-height: 1.8; margin: 24px 0; }
.supplement { display: grid; gap: 14px; }
.supplement .el-button { justify-self: start; }
</style>
