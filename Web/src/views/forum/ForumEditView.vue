<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import type { FormInstance, FormRules } from 'element-plus';

import PageContainer from '@/components/PageContainer.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { getBoards, saveTopic } from '@/api/modules/forum';
import type { ForumBoardDto } from '@/types/forum';

const router = useRouter();

const boards = ref<ForumBoardDto[]>([]);
const boardsLoading = ref(true);
const boardsFailed = ref(false);
const submitting = ref(false);
const formRef = ref<FormInstance>();

const form = reactive({
  boardId: '',
  title: '',
  content: '',
});

const rules: FormRules = {
  boardId: [{ required: true, message: '请选择版块', trigger: 'change' }],
  title: [
    { required: true, message: '请输入标题', trigger: 'blur' },
    { max: 100, message: '标题最长 100 字', trigger: 'blur' },
  ],
  content: [{ required: true, message: '请输入正文', trigger: 'blur' }],
};

async function loadBoards() {
  boardsLoading.value = true;
  boardsFailed.value = false;
  try {
    boards.value = await getBoards();
  } catch {
    boardsFailed.value = true;
  } finally {
    boardsLoading.value = false;
  }
}

onMounted(loadBoards);

async function submit() {
  if (submitting.value) return;
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;
  submitting.value = true;
  try {
    const id = await saveTopic({
      boardId: form.boardId,
      title: form.title.trim(),
      content: form.content,
    });
    ElMessage.success('发布成功');
    router.replace(`/forum/topic/${id}`);
  } finally {
    submitting.value = false;
  }
}

function cancel() {
  router.back();
}
</script>

<template>
  <PageContainer>
    <div class="edit-card">
      <h1 class="page-title">发帖</h1>

      <StateLoading v-if="boardsLoading" :rows="5" />
      <StateError v-else-if="boardsFailed" description="版块加载失败" @retry="loadBoards" />
      <el-form v-else ref="formRef" :model="form" :rules="rules" label-position="top">
        <el-form-item label="版块" prop="boardId">
          <el-select v-model="form.boardId" placeholder="选择版块" style="width: 100%">
            <el-option
              v-for="board in boards"
              :key="board.id"
              :label="board.name"
              :value="board.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="标题" prop="title">
          <el-input v-model="form.title" maxlength="100" show-word-limit placeholder="标题" />
        </el-form-item>
        <el-form-item label="正文" prop="content">
          <el-input
            v-model="form.content"
            type="textarea"
            :rows="12"
            maxlength="20000"
            show-word-limit
            placeholder="正文内容"
          />
        </el-form-item>
        <div class="form-actions">
          <el-button @click="cancel">取消</el-button>
          <el-button type="primary" :loading="submitting" @click="submit">发布</el-button>
        </div>
      </el-form>
    </div>
  </PageContainer>
</template>

<style scoped>
.edit-card {
  max-width: 760px;
  margin: 0 auto;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  padding: 24px 28px;
}

.page-title {
  margin: 0 0 20px;
  font-size: 22px;
  color: var(--text-primary);
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
