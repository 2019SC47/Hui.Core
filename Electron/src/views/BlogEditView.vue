<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';

import { getPost, getTags, savePost } from '@/api/modules/blog';
import { uploadImage } from '@/api/modules/storage';
import { useAuthStore } from '@/stores/auth';
import type { BlogTagDto } from '@/types/blog';

/** 博客编辑/发布页：对齐 Core /v1/blog/posts/save，封面走 Storage */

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
        void router.replace({ name: 'blog-detail', params: { id: postId.value } });
        return;
      }
      form.title = post.title;
      form.summary = post.summary ?? '';
      form.cover = post.cover ?? '';
      form.content = post.content;
      form.tagIds = post.tags.map((tag) => tag.id);
    } catch {
      void router.replace({ name: 'blog' });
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
    void router.replace({ name: 'blog-detail', params: { id } });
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
  <div class="blog-edit-page">
    <div class="inner">
      <nav class="breadcrumb">
        <a @click="router.push({ name: 'blog' })">博客</a>
        <span class="sep">/</span>
        <span class="current">{{ postId ? '编辑博客' : '写博客' }}</span>
      </nav>

      <div v-loading="loading" class="editor-card glass-effect">
        <el-input
          v-model="form.title"
          class="title-input"
          maxlength="100"
          placeholder="请输入标题..."
        />
        <el-input
          v-model="form.summary"
          class="summary-input"
          maxlength="200"
          placeholder="摘要（可选）"
        />

        <div class="cover-row">
          <img v-if="form.cover" class="cover-preview" :src="form.cover" alt="" />
          <el-upload
            :show-file-list="false"
            accept="image/*"
            :http-request="uploadCover"
            :disabled="coverUploading"
          >
            <el-button size="small" :loading="coverUploading">上传封面</el-button>
          </el-upload>
          <el-input
            v-model="form.cover"
            size="small"
            class="cover-input"
            placeholder="或填写封面图片链接"
          />
          <el-button v-if="form.cover" size="small" @click="form.cover = ''">清除</el-button>
        </div>

        <el-select
          v-model="form.tagIds"
          class="tag-select"
          multiple
          filterable
          placeholder="选择标签（可选）"
        >
          <el-option v-for="tag in tags" :key="tag.id" :label="tag.name" :value="tag.id" />
        </el-select>

        <el-input
          v-model="form.content"
          type="textarea"
          :rows="14"
          placeholder="博客正文（支持纯文本与 Markdown）..."
        />

        <div class="actions">
          <el-button :loading="saving" @click="submit(0)">存为草稿</el-button>
          <el-button type="primary" :loading="saving" @click="submit(1)">发布博客</el-button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.blog-edit-page {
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

.editor-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 24px 28px;
  border: 1px solid var(--border-line);
  border-radius: 10px;
}

.title-input :deep(.el-input__inner) {
  font-size: 18px;
  font-weight: 600;
}

.cover-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.cover-preview {
  width: 64px;
  height: 44px;
  object-fit: cover;
  border-radius: 6px;
  border: 1px solid var(--border-line);
}

.cover-input {
  flex: 1;
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 10px;
}
</style>

