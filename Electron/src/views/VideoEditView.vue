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
