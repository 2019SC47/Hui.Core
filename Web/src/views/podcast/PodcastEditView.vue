<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import {
  ArrowLeft,
  Headset,
  Picture,
  Upload,
} from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateLoading from '@/components/StateLoading.vue';
import {
  getPodcast,
  getPodcastCategories,
  savePodcast,
} from '@/api/modules/podcast';
import { uploadImage } from '@/api/modules/storage';
import { useAuthStore } from '@/stores/auth';
import type { PodcastCategoryDto } from '@/types/podcast';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const podcastId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''));
const isEditing = computed(() => Boolean(podcastId.value));

const loading = ref(isEditing.value);
const saving = ref(false);
const coverUploading = ref(false);
const categories = ref<PodcastCategoryDto[]>([]);

const form = reactive({
  title: '',
  categoryId: '' as string | null,
  cover: '',
  description: '',
});

async function loadData() {
  try {
    categories.value = await getPodcastCategories();
  } catch {
    categories.value = [];
  }

  if (podcastId.value) {
    try {
      const data = await getPodcast(podcastId.value);
      if (auth.userId && data.authorId !== auth.userId) {
        ElMessage.warning('只能编辑自己的播客专栏');
        router.replace(`/podcast/${podcastId.value}`);
        return;
      }
      form.title = data.title;
      form.categoryId = data.categoryId;
      form.cover = data.cover || '';
      form.description = data.description || '';
    } catch {
      ElMessage.error('获取播客专栏失败');
      router.replace('/podcast');
    } finally {
      loading.value = false;
    }
  }
}

async function handleUploadCover(options: { file: File }) {
  coverUploading.value = true;
  try {
    const res = await uploadImage(options.file);
    form.cover = res.contentUrl;
    ElMessage.success('封面图片上传成功');
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '上传封面失败');
  } finally {
    coverUploading.value = false;
  }
}

async function handleSubmit(status: number) {
  if (saving.value) return;
  if (!form.title.trim()) {
    ElMessage.warning('请输入播客专栏名称');
    return;
  }

  saving.value = true;
  try {
    const id = await savePodcast({
      id: podcastId.value || undefined,
      title: form.title.trim(),
      categoryId: form.categoryId || null,
      cover: form.cover.trim() || null,
      description: form.description.trim() || null,
      status,
    });

    ElMessage.success(isEditing.value ? '播客信息修改成功' : '播客专栏创建成功！');
    router.replace(`/podcast/${id}`);
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '保存失败');
  } finally {
    saving.value = false;
  }
}

function goBack() {
  if (isEditing.value) {
    router.push(`/podcast/${podcastId.value}`);
  } else {
    router.push('/podcast');
  }
}

onMounted(() => {
  void loadData();
});
</script>

<template>
  <PageContainer>
    <div class="podcast-edit-page">
      <!-- 顶部返回导航 -->
      <nav class="edit-nav" aria-label="页面导航">
        <button type="button" class="back-btn" @click="goBack">
          <el-icon><ArrowLeft /></el-icon>
          <span>{{ isEditing ? '返回播客详情' : '返回播客频道' }}</span>
        </button>
        <span class="nav-divider">/</span>
        <span class="nav-current">{{ isEditing ? '编辑播客专栏' : '创建播客专栏' }}</span>
      </nav>

      <StateLoading v-if="loading" :rows="6" />

      <div v-else class="edit-card">
        <div class="form-title-row">
          <el-icon class="title-icon"><Headset /></el-icon>
          <h1 class="form-title">{{ isEditing ? '编辑播客专栏' : '创建新播客专栏' }}</h1>
        </div>
        <p class="form-sub">搭建专属于你的音频节目频道，发布声音故事与知识分享</p>

        <!-- 1. 专栏名称 -->
        <div class="form-group">
          <label class="group-label required">专栏名称</label>
          <el-input
            v-model="form.title"
            placeholder="为你的播客频道起一个响亮的名字"
            maxlength="100"
            show-word-limit
          />
        </div>

        <!-- 2. 分类选择 -->
        <div class="form-group">
          <label class="group-label">所属分类</label>
          <el-select
            v-model="form.categoryId"
            placeholder="请选择音频节目分类"
            clearable
            class="category-select"
          >
            <el-option
              v-for="cat in categories"
              :key="cat.id"
              :label="cat.name"
              :value="cat.id"
            />
          </el-select>
        </div>

        <!-- 3. 专栏封面 -->
        <div class="form-group">
          <label class="group-label">专栏封面</label>
          <div class="cover-row">
            <div class="cover-box">
              <img v-if="form.cover" :src="form.cover" alt="封面预览" class="cover-img" />
              <div v-else class="cover-placeholder">
                <el-icon :size="32"><Picture /></el-icon>
                <span>未设置封面</span>
              </div>
            </div>

            <div class="cover-actions">
              <el-upload
                action="#"
                :http-request="handleUploadCover"
                :show-file-list="false"
                accept="image/*"
              >
                <el-button :loading="coverUploading" :icon="Upload">
                  上传封面图片
                </el-button>
              </el-upload>
              <el-input
                v-model="form.cover"
                placeholder="或输入外部封面图片链接"
                clearable
              />
              <span class="tip-text">建议尺寸 1:1 正方形（如 600x600 像素）</span>
            </div>
          </div>
        </div>

        <!-- 4. 专栏简介 -->
        <div class="form-group">
          <label class="group-label">专栏简介</label>
          <el-input
            v-model="form.description"
            type="textarea"
            :rows="4"
            placeholder="介绍一下这个播客频道的主题、常驻主播或更新计划..."
            maxlength="500"
            show-word-limit
          />
        </div>

        <!-- 提交动作栏 -->
        <div class="form-actions">
          <el-button
            type="primary"
            size="large"
            :loading="saving"
            class="btn-submit"
            @click="handleSubmit(1)"
          >
            {{ isEditing ? '保存修改' : '立即创建' }}
          </el-button>
          <el-button
            size="large"
            :loading="saving"
            @click="handleSubmit(0)"
          >
            存为草稿
          </el-button>
          <el-button size="large" @click="goBack">取消</el-button>
        </div>
      </div>
    </div>
  </PageContainer>
</template>

<style scoped>
.podcast-edit-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.edit-nav {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: var(--text-secondary, #86909c);
}

.back-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: transparent;
  border: none;
  color: var(--text-regular, #4e5969);
  font-size: 13px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
  transition: all 0.2s ease;
}

.back-btn:hover {
  background: var(--bg-secondary, #f2f3f5);
  color: var(--primary-color, #2f54eb);
}

.nav-divider {
  color: var(--border-line, #c9cdd4);
}

.nav-current {
  color: var(--text-primary, #1f2329);
  font-weight: 500;
}

.edit-card {
  max-width: 800px;
  margin: 0 auto;
  width: 100%;
  padding: 32px 40px;
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.title-icon {
  font-size: 24px;
  color: #722ed1;
}

.form-title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary, #1f2329);
}

.form-sub {
  margin: -10px 0 10px;
  font-size: 13px;
  color: var(--text-secondary, #86909c);
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.group-label {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.group-label.required::after {
  content: ' *';
  color: #f5222d;
}

.category-select {
  width: 260px;
}

.cover-row {
  display: flex;
  align-items: flex-start;
  gap: 20px;
}

.cover-box {
  width: 140px;
  height: 140px;
  border-radius: 8px;
  overflow: hidden;
  background: var(--bg-secondary, #f2f3f5);
  border: 1px solid var(--border-line, #ebeef5);
  flex-shrink: 0;
}

.cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--text-secondary, #c0c4cc);
  font-size: 12px;
}

.cover-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex: 1;
}

.tip-text {
  font-size: 12px;
  color: var(--text-secondary, #86909c);
}

.form-actions {
  display: flex;
  align-items: center;
  gap: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--border-line, #f0f2f5);
  margin-top: 8px;
}

.btn-submit {
  padding: 0 32px;
  font-weight: 600;
}

@media (max-width: 640px) {
  .edit-card {
    padding: 20px;
  }
  .cover-row {
    flex-direction: column;
  }
}
</style>
