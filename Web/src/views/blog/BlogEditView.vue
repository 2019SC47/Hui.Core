<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';

import PageContainer from '@/components/PageContainer.vue';
import { getPost, getTags, savePost } from '@/api/modules/blog';
import { uploadImage } from '@/api/modules/storage';
import { useAuthStore } from '@/stores/auth';
import type { BlogTagDto } from '@/types/blog';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const postId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''));

const loading = ref(postId.value !== '');
const saving = ref(false);
const coverUploading = ref(false);
const tags = ref<BlogTagDto[]>([]);

const form = reactive({
  title: '',
  summary: '',
  cover: '',
  content: '',
  tagIds: [] as string[],
});

onMounted(async () => {
  try {
    tags.value = await getTags();
  } catch {
    tags.value = [];
  }
  if (postId.value) {
    try {
      const post = await getPost(postId.value);
      if (auth.userId !== post.authorId) {
        ElMessage.warning('只能编辑自己的博客');
        router.replace(`/blog/${postId.value}`);
        return;
      }
      form.title = post.title;
      form.summary = post.summary ?? '';
      form.cover = post.cover ?? '';
      form.content = post.content;
      form.tagIds = post.tags.map((tag) => tag.id);
    } catch {
      router.replace('/blog');
      return;
    } finally {
      loading.value = false;
    }
  }
});

async function submit(status: number) {
  if (saving.value) return;
  if (!form.title.trim()) {
    ElMessage.warning('请输入标题');
    return;
  }
  if (!form.content.trim()) {
    ElMessage.warning('请输入正文');
    return;
  }
  saving.value = true;
  try {
    const id = await savePost({
      id: postId.value || null,
      title: form.title.trim(),
      summary: form.summary.trim() || null,
      content: form.content,
      cover: form.cover.trim() || null,
      status,
      tagIds: form.tagIds,
    });
    ElMessage.success(status === 1 ? '已发布' : '草稿已保存');
    router.replace(`/blog/${id}`);
  } finally {
    saving.value = false;
  }
}

async function uploadCover(options: { file: File }) {
  coverUploading.value = true;
  try {
    const file = await uploadImage(options.file);
    form.cover = file.contentUrl;
    ElMessage.success('封面上传成功');
  } finally {
    coverUploading.value = false;
  }
}
</script>

<template>
  <PageContainer>
    <div v-loading="loading" class="editor-card">
      <el-input v-model="form.title" class="title-input" maxlength="100" placeholder="标题" />
      <el-input v-model="form.summary" class="summary-input" maxlength="200" placeholder="摘要（可选）" />
      <div class="cover-row">
        <img v-if="form.cover" class="cover-preview" :src="form.cover" alt="" />
        <el-upload
          :show-file-list="false"
          accept="image/*"
          :http-request="uploadCover"
          :disabled="coverUploading"
        >
          <el-button :loading="coverUploading">上传封面</el-button>
        </el-upload>
        <el-input v-model="form.cover" class="cover-input" placeholder="或填写封面图片链接" />
        <el-button v-if="form.cover" @click="form.cover = ''">清除</el-button>
      </div>
      <el-select v-model="form.tagIds" class="tag-select" multiple placeholder="标签（可选）">
        <el-option v-for="tag in tags" :key="tag.id" :label="tag.name" :value="tag.id" />
      </el-select>
      <el-input
        v-model="form.content"
        type="textarea"
        :rows="16"
        maxlength="50000"
        show-word-limit
        placeholder="正文"
      />
      <div class="editor-actions">
        <el-button :loading="saving" @click="submit(0)">存草稿</el-button>
        <el-button type="primary" :loading="saving" @click="submit(1)">发布</el-button>
      </div>
    </div>
  </PageContainer>
</template>

<style scoped>
.editor-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 860px;
  padding: 24px 28px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  min-height: 480px;
}

.title-input :deep(.el-input__inner) {
  font-size: 18px;
  font-weight: 600;
}

.tag-select {
  width: 320px;
}

.cover-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.cover-input {
  flex: 1;
}

.cover-preview {
  width: 88px;
  height: 56px;
  border-radius: 6px;
  object-fit: cover;
  border: 1px solid var(--el-border-color-lighter);
}

.editor-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
</style>
