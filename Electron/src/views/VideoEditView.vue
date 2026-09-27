<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Upload } from '@element-plus/icons-vue';

import { deleteVideo, getCategories, getVideo, saveVideo } from '@/api/modules/video';
import { uploadImage, uploadMedia } from '@/api/modules/storage';
import { useAuthStore } from '@/stores/auth';
import type { VideoCategoryDto } from '@/types/video';
import { formatBytes, formatDuration } from '@/utils/format';

/** 视频投稿 / 编辑：视频与封面走 Storage，保存走 Core /v1/videos/save */

/** 与 Core Storage:Ftp:MaxFileSizeMb 一致，仅作前端提示 */
const MAX_VIDEO_MB = 200;

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const videoId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''));
const isEdit = computed(() => videoId.value !== '');

const loading = ref(isEdit.value);
const saving = ref(false);
const uploading = ref(false);
const coverUploading = ref(false);
const categories = ref<VideoCategoryDto[]>([]);

const form = reactive({
  title: '',
  description: '',
  videoUrl: '',
  durationSeconds: 0,
  cover: '',
  categoryId: '',
  tags: [] as string[],
  danmakuEnabled: true,
});

/** 待上传的本地视频：提交时才传，避免放弃编辑后留下孤儿文件 */
const pendingVideo = ref<File | null>(null);
const pendingDuration = ref(0);
let objectUrl = '';

const durationText = computed(() =>
  form.durationSeconds > 0 ? formatDuration(form.durationSeconds) : '',
);

onMounted(async () => {
  void loadCategories();
  if (!isEdit.value) {
    return;
  }
  try {
    const detail = await getVideo(videoId.value);
    if (auth.userId !== detail.authorId) {
      ElMessage.warning('只能编辑自己的视频');
      void router.replace({ name: 'video-detail', params: { id: videoId.value } });
      return;
    }
    form.title = detail.title;
    form.description = detail.description ?? '';
    form.videoUrl = detail.videoUrl;
    form.durationSeconds = detail.durationSeconds;
    form.cover = detail.cover ?? '';
    form.categoryId = detail.categoryId ?? '';
    form.tags = [...detail.tags];
    form.danmakuEnabled = detail.danmakuEnabled;
  } catch {
    void router.replace({ name: 'videos' });
    return;
  } finally {
    loading.value = false;
  }
});

onBeforeUnmount(() => {
  if (objectUrl) {
    URL.revokeObjectURL(objectUrl);
  }
});

async function loadCategories() {
  try {
    categories.value = await getCategories();
  } catch {
    categories.value = [];
  }
}

function onFileChange(file: { raw?: File }) {
  const raw = file.raw;
  if (!raw) {
    return;
  }
  if (raw.size > MAX_VIDEO_MB * 1024 * 1024) {
    ElMessage.warning(`单个视频文件不能超过 ${MAX_VIDEO_MB}MB`);
    return;
  }
  pendingVideo.value = raw;
  void readDuration(raw).then((seconds) => {
    pendingDuration.value = seconds;
  });
}

/** 用渲染进程解码元数据取时长，省掉一个服务端探测接口 */
function readDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
    objectUrl = URL.createObjectURL(file);
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => {
      resolve(Number.isFinite(probe.duration) ? Math.round(probe.duration) : 0);
    };
    probe.onerror = () => resolve(0);
    probe.src = objectUrl;
  });
}

async function submit(status: number) {
  if (saving.value) {
    return;
  }
  if (!form.title.trim()) {
    ElMessage.warning('请输入视频标题');
    return;
  }
  if (!pendingVideo.value && !form.videoUrl.trim()) {
    ElMessage.warning('请选择视频文件');
    return;
  }
  saving.value = true;
  try {
    let videoUrl = form.videoUrl.trim();
    let duration = form.durationSeconds;
    if (pendingVideo.value) {
      uploading.value = true;
      const uploaded = await uploadMedia(pendingVideo.value);
      videoUrl = uploaded.contentUrl;
      duration = pendingDuration.value || duration;
      uploading.value = false;
    }
    const id = await saveVideo({
      id: isEdit.value ? videoId.value : null,
      title: form.title.trim(),
      description: form.description.trim() || null,
      cover: form.cover.trim() || null,
      videoUrl,
      durationSeconds: duration,
      categoryId: form.categoryId || null,
      tags: form.tags,
      status,
      danmakuEnabled: form.danmakuEnabled,
    });
    ElMessage.success(status === 1 ? '视频已发布' : '草稿已保存');
    void router.replace({ name: 'video-detail', params: { id } });
  } finally {
    uploading.value = false;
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

async function removeVideo() {
  if (!isEdit.value) {
    return;
  }
  try {
    await ElMessageBox.confirm('视频、弹幕与评论会一并删除，确认删除？', '删除视频', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  await deleteVideo(videoId.value);
  ElMessage.success('已删除');
  void router.replace({ name: 'videos' });
}
</script>

<template>
  <div class="video-edit-page">
    <div class="inner">
      <nav class="breadcrumb">
        <a @click="router.push({ name: 'videos' })">视频</a>
        <span class="sep">/</span>
        <span class="current">{{ isEdit ? '编辑稿件' : '投稿' }}</span>
      </nav>

      <div v-loading="loading" class="editor-card">
        <section class="block">
          <h3 class="block-title">视频文件</h3>
          <el-upload
            class="video-upload"
            drag
            accept="video/*"
            :auto-upload="false"
            :show-file-list="false"
            :on-change="onFileChange"
          >
            <div class="upload-inner">
              <el-icon class="upload-icon"><Upload /></el-icon>
              <p class="upload-text">拖拽或点击选择视频文件</p>
              <p class="upload-hint">单个文件不超过 {{ MAX_VIDEO_MB }}MB，保存时才上传</p>
            </div>
          </el-upload>
          <div v-if="pendingVideo" class="file-row">
            <span class="file-name ellipsis-1">{{ pendingVideo.name }}</span>
            <span class="file-meta">{{ formatBytes(pendingVideo.size) }}</span>
            <span v-if="pendingDuration" class="file-meta">
              {{ formatDuration(pendingDuration) }}
            </span>
          </div>
          <div v-else-if="form.videoUrl" class="file-row">
            <span class="file-name ellipsis-1">{{ form.videoUrl }}</span>
            <span v-if="durationText" class="file-meta">{{ durationText }}</span>
          </div>
        </section>

        <section class="block">
          <h3 class="block-title">封面</h3>
          <div class="cover-row">
            <div class="cover-preview">
              <img v-if="form.cover" :src="form.cover" alt="" />
              <i v-else class="iconfont icon-shipin" />
            </div>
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
        </section>

        <section class="block">
          <h3 class="block-title">稿件信息</h3>
          <el-input
            v-model="form.title"
            class="title-input"
            maxlength="100"
            placeholder="请输入视频标题..."
          />
          <el-input
            v-model="form.description"
            type="textarea"
            :rows="5"
            maxlength="2000"
            show-word-limit
            placeholder="简介（可选）"
          />
          <div class="field-row">
            <el-select
              v-model="form.categoryId"
              class="category-select"
              size="small"
              clearable
              placeholder="选择分类"
            >
              <el-option
                v-for="category in categories"
                :key="category.id"
                :label="category.name"
                :value="category.id"
              />
            </el-select>
            <el-select
              v-model="form.tags"
              class="tag-select"
              size="small"
              multiple
              filterable
              allow-create
              default-first-option
              placeholder="输入标签后回车（可选）"
            />
            <div class="switch-row">
              <span>开启弹幕</span>
              <el-switch v-model="form.danmakuEnabled" size="small" />
            </div>
          </div>
        </section>

        <div class="actions">
          <el-button v-if="isEdit" type="danger" plain @click="removeVideo">删除稿件</el-button>
          <span class="spacer" />
          <el-button :loading="saving" @click="submit(0)">存为草稿</el-button>
          <el-button type="primary" :loading="saving || uploading" @click="submit(1)">
            {{ uploading ? '上传中...' : isEdit ? '保存并发布' : '发布视频' }}
          </el-button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.video-edit-page {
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
  gap: 20px;
  padding: 24px 28px;
  border: 1px solid var(--border-line);
  border-radius: 10px;
  background: var(--bg-panel);
}

.block {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.block-title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
}

.upload-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 0;
}

.upload-icon {
  font-size: 34px;
  color: var(--text-placeholder);
}

.upload-text {
  margin: 0;
  font-size: 13px;
  color: var(--text-regular);
}

.upload-hint {
  margin: 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.file-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--text-secondary);
}

.file-name {
  max-width: 60%;
}

.file-meta {
  flex: none;
  font-variant-numeric: tabular-nums;
}

.cover-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.cover-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 128px;
  height: 72px;
  flex: none;
  overflow: hidden;
  border: 1px solid var(--border-line);
  border-radius: 8px;
  background: var(--bg-panel-subtle);
  color: var(--text-placeholder);
  font-size: 24px;
}

.cover-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-input {
  flex: 1;
}

.title-input :deep(.el-input__inner) {
  font-size: 16px;
  font-weight: 600;
}

.field-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.category-select {
  width: 160px;
  flex: none;
}

.tag-select {
  flex: 1;
  min-width: 220px;
}

.switch-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
  font-size: 12px;
  color: var(--text-secondary);
}

.actions {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--border-subtle);
}

.spacer {
  flex: 1;
}
</style>
