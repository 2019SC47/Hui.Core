<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import type { FormInstance, FormRules } from 'element-plus';

import { getBoards, saveTopic } from '@/api/modules/forum';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import type { ForumBoardDto } from '@/types/forum';

/** 论坛发帖页：对齐 Core /v1/forum/topics/save */

const route = useRoute();
const router = useRouter();

const boards = ref<ForumBoardDto[]>([]);
const boardsLoading = ref(true);
const boardsFailed = ref(false);
const submitting = ref(false);
const formRef = ref<FormInstance>();

const initialBoardId = typeof route.query.boardId === 'string' ? route.query.boardId : '';

const form = reactive({
  boardId: initialBoardId,
  title: '',
  content: '',
});

const rules: FormRules = {
  boardId: [{ required: true, message: '请选择板块', trigger: 'change' }],
  title: [
    { required: true, message: '请输入标题', trigger: 'blur' },
    { max: 100, message: '标题最多 100 字', trigger: 'blur' },
  ],
  content: [{ required: true, message: '请输入正文', trigger: 'blur' }],
};

async function loadBoards() {
  boardsLoading.value = true;
  boardsFailed.value = false;
  try {
    boards.value = await getBoards();
    if (!form.boardId && boards.value.length > 0) {
      form.boardId = boards.value[0].id;
    }
  } catch {
    boardsFailed.value = true;
  } finally {
    boardsLoading.value = false;
  }
}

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
    void router.replace({ name: 'forum-topic', params: { id } });
  } finally {
    submitting.value = false;
  }
}

function cancel() {
  router.back();
}

onMounted(() => {
  void loadBoards();
});
</script>

<template>
  <div class="forum-edit-page">
    <div class="inner">
      <nav class="breadcrumb">
        <a @click="router.push({ name: 'forum' })">论坛</a>
        <span class="sep">/</span>
        <span class="current">发帖</span>
      </nav>

      <div class="edit-card glass-effect">
        <h2 class="form-title">发布新主题</h2>

        <StateLoading v-if="boardsLoading" :rows="5" />
        <StateError v-else-if="boardsFailed" description="板块加载失败" @retry="loadBoards" />
        <el-form v-else ref="formRef" :model="form" :rules="rules" label-position="top">
          <el-form-item label="所属板块" prop="boardId">
            <el-select v-model="form.boardId" placeholder="选择板块" style="width: 100%">
              <el-option
                v-for="board in boards"
                :key="board.id"
                :label="board.name"
                :value="board.id"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="主题标题" prop="title">
            <el-input
              v-model="form.title"
              maxlength="100"
              show-word-limit
              placeholder="请输入标题..."
            />
          </el-form-item>

          <el-form-item label="详细内容" prop="content">
            <el-input
              v-model="form.content"
              type="textarea"
              :rows="12"
              maxlength="20000"
              show-word-limit
              placeholder="请输入正文..."
            />
          </el-form-item>

          <div class="form-actions">
            <el-button @click="cancel">取消</el-button>
            <el-button type="primary" :loading="submitting" @click="submit">立即发布</el-button>
          </div>
        </el-form>
      </div>
    </div>
  </div>
</template>

<style scoped>
.forum-edit-page {
  height: 100%;
  overflow: auto;
  background: var(--bg-app);
}

.inner {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 860px;
  margin: 0 auto;
  padding: 20px 24px 32px;
}

.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-secondary);
}

.breadcrumb a {
  cursor: pointer;
  color: var(--text-secondary);
  transition: color 0.15s ease;
}

.breadcrumb a:hover {
  color: var(--el-color-primary);
}

.breadcrumb .sep {
  opacity: 0.5;
}

.breadcrumb .current {
  color: var(--text-primary);
  font-weight: 500;
}

.edit-card {
  padding: 24px 28px;
  border: 1px solid var(--border-line);
  border-radius: 10px;
}

.form-title {
  margin: 0 0 20px;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 24px;
}
</style>

