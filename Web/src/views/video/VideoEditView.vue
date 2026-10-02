<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import {
  ArrowLeft,
  Check,
  Close,
  Film,
  Picture,
  Plus,
  Upload,
  VideoCameraFilled,
} from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateLoading from '@/components/StateLoading.vue';
import { getCategories, getVideo, saveVideo } from '@/api/modules/video';
import { uploadFile, uploadImage } from '@/api/modules/storage';
import { useAuthStore } from '@/stores/auth';
import type { VideoCategoryDto } from '@/types/video';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const videoId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''));
const isEditing = computed(() => Boolean(videoId.value));

const loading = ref(isEditing.value);
const saving = ref(false);
const videoUploading = ref(false);
const coverUploading = ref(false);

const categories = ref<VideoCategoryDto[]>([]);
const tagInput = ref('');

const form = reactive({
  title: '',
  categoryId: '' as string | null,
  videoUrl: '',
  cover: '',
  durationSeconds: 0,
  tags: [] as string[],
  danmakuEnabled: true,
  description: '',
});

async function loadData() {
  try {
    categories.value = await getCategories();
  } catch {
    categories.value = [];
  }

  if (videoId.value) {
    try {
      const video = await getVideo(videoId.value);
      if (auth.userId && video.authorId !== auth.userId) {
        ElMessage.warning('只能编辑自己的投稿作品');
        router.replace(`/video/${videoId.value}`);
        return;
      }
      form.title = video.title;
      form.categoryId = video.categoryId;
      form.videoUrl = video.videoUrl || '';
      form.cover = video.cover || '';
      form.durationSeconds = video.durationSeconds || 0;
      form.tags = video.tags || [];
      form.danmakuEnabled = video.danmakuEnabled ?? true;
      form.description = video.description || '';
    } catch {
      ElMessage.error('获取视频信息失败');
      router.replace('/creator');
    } finally {
      loading.value = false;
    }
  }
}

async function handleUploadVideo(options: { file: File }) {
  videoUploading.value = true;
  try {
    const file = options.file;

    // Detect duration from file if possible
    try {
      const url = URL.createObjectURL(file);
      const tempVideo = document.createElement('video');
      tempVideo.preload = 'metadata';
      tempVideo.src = url;
      tempVideo.onloadedmetadata = () => {
        form.durationSeconds = Math.round(tempVideo.duration) || 0;
        URL.revokeObjectURL(url);
      };
    } catch {
      // Ignored
    }

    const res = await uploadFile(file, true);
    form.videoUrl = res.contentUrl;
    if (!form.title.trim()) {
      form.title = file.name.replace(/\.[^/.]+$/, '');
    }
    ElMessage.success('视频文件上传成功');
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '视频上传失败');
  } finally {
    videoUploading.value = false;
  }
}

async function handleUploadCover(options: { file: File }) {
  coverUploading.value = true;
  try {
    const res = await uploadImage(options.file);
    form.cover = res.contentUrl;
    ElMessage.success('封面上传成功');
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '封面上传失败');
  } finally {
    coverUploading.value = false;
  }
}

function handleAddTag() {
  const val = tagInput.value.trim().replace(/^#+/, '');
  if (!val) return;
  if (form.tags.includes(val)) {
    ElMessage.info('标签已添加');
    tagInput.value = '';
    return;
  }
  if (form.tags.length >= 10) {
    ElMessage.warning('最多添加 10 个标签');
    return;
  }
  form.tags.push(val);
  tagInput.value = '';
}

function handleRemoveTag(index: number) {
  form.tags.splice(index, 1);
}

function formatDuration(seconds: number): string {
  if (!seconds) return '00:00';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

async function handleSubmit(status: number) {
  if (saving.value) return;
  if (!form.title.trim()) {
    ElMessage.warning('请输入视频标题');
    return;
  }
  if (!form.videoUrl.trim()) {
    ElMessage.warning('请上传视频文件或填写视频播放地址');
    return;
  }

  saving.value = true;
  try {
    const id = await saveVideo({
      id: videoId.value || undefined,
      title: form.title.trim(),
      categoryId: form.categoryId || null,
      videoUrl: form.videoUrl.trim(),
      cover: form.cover.trim() || null,
      durationSeconds: Number(form.durationSeconds) || 0,
      tags: form.tags,
      danmakuEnabled: form.danmakuEnabled,
      description: form.description.trim() || null,
      status,
    });

    ElMessage.success(status === 1 ? '视频投稿成功！' : '草稿保存成功');
    if (status === 1) {
      router.replace(`/video/${id}`);
    } else {
      router.replace('/creator');
    }
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '提交失败');
  } finally {
    saving.value = false;
  }
}

function goBack() {
  router.push('/creator');
}

onMounted(() => {
  void loadData();
});
</script>

<template>
  <PageContainer>
    <div class="video-edit-page">
      <!-- 顶部返回 -->
      <nav class="edit-nav" aria-label="页面导航">
        <button type="button" class="back-btn" @click="goBack">
          <el-icon><ArrowLeft /></el-icon>
          <span>返回创作中心</span>
        </button>
        <span class="nav-divider">/</span>
        <span class="nav-current">{{ isEditing ? '编辑视频稿件' : '投稿新视频' }}</span>
      </nav>

      <StateLoading v-if="loading" :rows="8" />

      <div v-else class="edit-layout">
        <!-- 主编辑表单 -->
        <div class="edit-main-card">
          <h1 class="form-page-title">{{ isEditing ? '编辑视频作品' : '投稿视频作品' }}</h1>

          <!-- 1. 视频文件上传 / 输入 -->
          <div class="form-group">
            <label class="group-label required">视频资源</label>
            <div class="video-uploader-area">
              <el-upload
                drag
                action="#"
                :http-request="handleUploadVideo"
                :show-file-list="false"
                accept="video/*"
                class="video-uploader"
              >
                <el-icon :size="48" class="upload-icon"><VideoCameraFilled /></el-icon>
                <div class="upload-text">
                  <span class="main-text">点击或将视频文件拖拽到此处上传</span>
                  <span class="sub-text">支持 MP4, WebM 等主流视频格式</span>
                </div>
              </el-upload>

              <div class="url-fallback-row">
                <span class="fallback-label">或输入视频网络直链：</span>
                <el-input
                  v-model="form.videoUrl"
                  placeholder="https://... 视频播放直链地址"
                  clearable
                />
              </div>

              <div v-if="form.videoUrl" class="video-preview-row">
                <el-icon class="preview-icon"><Film /></el-icon>
                <span class="preview-url" :title="form.videoUrl">资源已就绪：{{ form.videoUrl }}</span>
                <div class="duration-input-box">
                  <span class="dur-label">时长 (秒)：</span>
                  <el-input-number
                    v-model="form.durationSeconds"
                    :min="0"
                    size="small"
                  />
                  <span class="dur-tip">({{ formatDuration(form.durationSeconds) }})</span>
                </div>
              </div>
            </div>
          </div>

          <!-- 2. 视频基本信息 -->
          <div class="form-group">
            <label class="group-label required">视频标题</label>
            <el-input
              v-model="form.title"
              placeholder="清晰恰当的标题能让更多人发现你的作品"
              maxlength="80"
              show-word-limit
            />
          </div>

          <!-- 3. 分区分类选择 -->
          <div class="form-group">
            <label class="group-label">所属分区</label>
            <el-select
              v-model="form.categoryId"
              placeholder="请选择分区分类"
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

          <!-- 4. 封面图设置 -->
          <div class="form-group">
            <label class="group-label">视频封面</label>
            <div class="cover-setting-row">
              <div class="cover-preview-box">
                <img v-if="form.cover" :src="form.cover" alt="封面预览" class="cover-img" />
                <div v-else class="cover-placeholder">
                  <el-icon :size="32"><Picture /></el-icon>
                  <span>未设置封面</span>
                </div>
              </div>

              <div class="cover-upload-actions">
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
                  class="cover-url-input"
                />
                <span class="cover-tip">建议尺寸 16:9，不低于 1280x720 像素</span>
              </div>
            </div>
          </div>

          <!-- 5. 标签设置 -->
          <div class="form-group">
            <label class="group-label">标签 Tags</label>
            <div class="tags-container">
              <div class="tag-chips">
                <span
                  v-for="(tag, index) in form.tags"
                  :key="index"
                  class="tag-chip"
                >
                  #{{ tag }}
                  <el-icon class="close-icon" @click="handleRemoveTag(index)"><Close /></el-icon>
                </span>
              </div>
              <div class="tag-input-row">
                <el-input
                  v-model="tagInput"
                  placeholder="输入标签名称，按回车添加"
                  maxlength="20"
                  class="tag-input"
                  @keyup.enter="handleAddTag"
                >
                  <template #append>
                    <el-button @click="handleAddTag">添加</el-button>
                  </template>
                </el-input>
                <span class="tags-limit">还可以添加 {{ Math.max(0, 10 - form.tags.length) }} 个标签</span>
              </div>
            </div>
          </div>

          <!-- 6. 弹幕开关 -->
          <div class="form-group inline-group">
            <label class="group-label">弹幕功能</label>
            <div class="switch-row">
              <el-switch v-model="form.danmakuEnabled" />
              <span class="switch-tip">开启后允许观众在视频播放时发送实时弹幕</span>
            </div>
          </div>

          <!-- 7. 视频简介 -->
          <div class="form-group">
            <label class="group-label">视频简介</label>
            <el-input
              v-model="form.description"
              type="textarea"
              :rows="4"
              placeholder="介绍一下视频的内容背景、制作灵感或相关致谢吧..."
              maxlength="500"
              show-word-limit
            />
          </div>

          <!-- 底部操作按钮 -->
          <div class="form-actions">
            <el-button
              type="primary"
              size="large"
              :loading="saving"
              class="btn-publish"
              @click="handleSubmit(1)"
            >
              {{ isEditing ? '保存修改并发布' : '立即投稿' }}
            </el-button>

            <el-button
              size="large"
              :loading="saving"
              class="btn-draft"
              @click="handleSubmit(0)"
            >
              存为草稿
            </el-button>

            <el-button size="large" @click="goBack">取消</el-button>
          </div>
        </div>
      </div>
    </div>
  </PageContainer>
</template>

<style scoped>
.video-edit-page {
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

.edit-main-card {
  max-width: 900px;
  margin: 0 auto;
  width: 100%;
  padding: 32px 40px;
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.form-page-title {
  margin: 0 0 8px;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary, #1f2329);
  border-bottom: 1px solid var(--border-line, #f0f2f5);
  padding-bottom: 16px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.inline-group {
  flex-direction: row;
  align-items: center;
  gap: 20px;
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

.video-uploader-area {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.video-uploader :deep(.el-upload-dragger) {
  padding: 32px 20px;
  background: var(--bg-secondary, #fafafa);
  border: 1.5px dashed var(--border-line, #dcdfe6);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.upload-icon {
  color: var(--primary-color, #2f54eb);
}

.upload-text {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.main-text {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.sub-text {
  font-size: 12px;
  color: var(--text-secondary, #86909c);
}

.url-fallback-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.fallback-label {
  font-size: 13px;
  color: var(--text-secondary, #86909c);
  white-space: nowrap;
}

.video-preview-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  background: #f6ffed;
  border: 1px solid #b7eb8f;
  border-radius: 6px;
  font-size: 13px;
}

.preview-icon {
  color: #52c41a;
  font-size: 16px;
}

.preview-url {
  flex: 1;
  color: #389e0d;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.duration-input-box {
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}

.dur-label {
  color: var(--text-secondary, #86909c);
  font-size: 12px;
}

.dur-tip {
  color: #389e0d;
  font-size: 12px;
  font-weight: 600;
}

.category-select {
  width: 280px;
}

.cover-setting-row {
  display: flex;
  align-items: flex-start;
  gap: 20px;
}

.cover-preview-box {
  width: 200px;
  aspect-ratio: 16 / 9;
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

.cover-upload-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex: 1;
}

.cover-url-input {
  max-width: 400px;
}

.cover-tip {
  font-size: 12px;
  color: var(--text-secondary, #86909c);
}

.tags-container {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tag-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.tag-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: 4px;
  background: rgba(47, 84, 235, 0.08);
  color: var(--primary-color, #2f54eb);
  font-size: 12px;
  font-weight: 500;
}

.close-icon {
  cursor: pointer;
  font-size: 12px;
}

.close-icon:hover {
  color: #f5222d;
}

.tag-input-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.tag-input {
  width: 280px;
}

.tags-limit {
  font-size: 12px;
  color: var(--text-secondary, #86909c);
}

.switch-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.switch-tip {
  font-size: 13px;
  color: var(--text-secondary, #86909c);
}

.form-actions {
  display: flex;
  align-items: center;
  gap: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--border-line, #f0f2f5);
  margin-top: 12px;
}

.btn-publish {
  padding: 0 32px;
  font-weight: 600;
}

.btn-draft {
  padding: 0 24px;
}

@media (max-width: 768px) {
  .edit-main-card {
    padding: 20px;
  }
  .cover-setting-row {
    flex-direction: column;
  }
  .cover-preview-box {
    width: 100%;
  }
}
</style>
