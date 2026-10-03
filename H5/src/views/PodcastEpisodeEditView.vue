<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import { showConfirmDialog, showToast } from 'vant';

import * as podcastApi from '@/api/modules/podcast';
import * as storageApi from '@/api/modules/storage';
import { useNavBack } from '@/composables/useNavBack';
import { formatBytes } from '@/utils/disk';
import { formatDuration } from '@/utils/format';
import {
  DESCRIPTION_MAX_LENGTH,
  PODCAST_STATUS,
  PODCAST_STATUS_OPTIONS,
  TITLE_MAX_LENGTH,
  UNKNOWN_PODCAST_STATUS,
  URL_MAX_LENGTH,
  editableStatus,
  isLikelyAudioFile,
  optionalText,
  toDurationSeconds,
  toSortValue,
  validateEpisodeForm,
} from '@/utils/podcastAdmin';

const route = useRoute();
const goBack = useNavBack();

const podcastId = String(route.params.id ?? '');
const episodeId = typeof route.params.episodeId === 'string' ? route.params.episodeId : '';

/**
 * 更新是整列覆盖且服务端入参默认 Draft，编辑既有单集必须回填 DTO 的真实 status；
 * Hidden(2) 落不进两个选项，置为未知并强制在保存前选一次。新建默认草稿。
 */
const form = reactive({
  title: '',
  description: '',
  audioUrl: '',
  status: episodeId ? (UNKNOWN_PODCAST_STATUS as number) : (PODCAST_STATUS.draft as number),
});

const loading = ref(false);
const saving = ref(false);
const uploading = ref(false);
const audioName = ref('');
const audioSize = ref(0);
/** 只有本地探测成功才写「自动识别」，否则提示手填，不拿 0 冒充真实时长 */
const durationProbed = ref(false);
/** 编辑既有单集时时长来自已保存的记录，提示文案与手填区分开 */
const durationSaved = ref(false);
const durationText = ref('');
const sortText = ref('0');
const titleError = ref('');
const audioError = ref('');
const statusError = ref('');
const fileInput = ref<HTMLInputElement | null>(null);
let previewUrl = '';

/** 对齐 Core 的 Storage:Ftp:MaxFileSizeMb 默认 200MB，超业务上限服务端会拒 */
const MAX_AUDIO_MB = 200;

const statusUnknown = computed(() => form.status === UNKNOWN_PODCAST_STATUS);
const statusHint = computed(
  () => PODCAST_STATUS_OPTIONS.find((option) => option.value === form.status)?.hint ?? '',
);
const durationSeconds = computed(() => toDurationSeconds(durationText.value));
const durationPreview = computed(() => (durationSeconds.value ? formatDuration(durationSeconds.value) : ''));
const durationTip = computed(() => {
  if (durationProbed.value) {
    return '时长由本地音频自动识别，可以手动修正。';
  }
  if (durationSaved.value && durationSeconds.value) {
    return '时长取自已保存的记录，可以直接改。';
  }
  return durationSeconds.value
    ? '手动填写的时长，单位秒。'
    : '没有取到音频时长，留空按 0 保存，播放器仍按实际音频播放。';
});

onMounted(async () => {
  if (!podcastId) {
    showToast('缺少播客 Id');
    return;
  }
  if (!episodeId) {
    return;
  }

  loading.value = true;
  try {
    // 单集详情端点：未发布单集只有专辑作者能读到，其他人 404
    const episode = await podcastApi.getEpisode(podcastId, episodeId);
    form.title = episode.title;
    form.description = episode.description ?? '';
    form.audioUrl = episode.audioUrl;
    form.status = editableStatus(episode.status);
    audioName.value = '已上传的音频';
    durationText.value = episode.durationSeconds ? String(episode.durationSeconds) : '';
    durationSaved.value = episode.durationSeconds > 0;
    sortText.value = String(episode.sort);
  } catch {
    // http 拦截器已弹服务端错误文案（含 404）
  } finally {
    loading.value = false;
  }
});

/** 浏览器读本地文件元数据拿时长；取不到返回 0，由界面提示手填 */
function readDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const element = document.createElement('audio');
    previewUrl = URL.createObjectURL(file);
    element.preload = 'metadata';
    element.onloadedmetadata = () => {
      const seconds = Number.isFinite(element.duration) ? Math.round(element.duration) : 0;
      URL.revokeObjectURL(previewUrl);
      previewUrl = '';
      resolve(seconds);
    };
    element.onerror = () => {
      URL.revokeObjectURL(previewUrl);
      previewUrl = '';
      resolve(0);
    };
    element.src = previewUrl;
  });
}

async function onFileChange(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) {
    return;
  }
  (event.target as HTMLInputElement).value = '';

  if (file.size > MAX_AUDIO_MB * 1024 * 1024) {
    showToast(`音频超过 ${MAX_AUDIO_MB}MB，请压缩后再上传`);
    return;
  }

  if (!isLikelyAudioFile(file.name)) {
    const keep = await showConfirmDialog({
      title: '确认文件类型',
      message: `《${file.name}》不是常见音频格式，确定要作为单集音频上传吗？`,
    }).catch(() => false);
    if (!keep) {
      return;
    }
  }

  uploading.value = true;
  audioName.value = file.name;
  try {
    const seconds = await readDuration(file);
    // 音频走公开文件：站内播放器带不了 Authorization，私有条目的 contentUrl 会被 Storage 内容接口 401
    const uploaded = await storageApi.uploadMedia(file);
    form.audioUrl = uploaded.contentUrl;
    audioName.value = uploaded.originalName || file.name;
    audioSize.value = uploaded.fileSize || file.size;
    durationProbed.value = seconds > 0;
    durationSaved.value = false;
    durationText.value = seconds ? String(seconds) : '';
    audioError.value = '';
    showToast(seconds ? '音频已上传，时长已识别' : '音频已上传，请确认时长');
  } catch {
    audioName.value = episodeId ? '已上传的音频' : '';
  } finally {
    uploading.value = false;
  }
}

function clearAudio() {
  form.audioUrl = '';
  audioName.value = '';
  audioSize.value = 0;
  durationProbed.value = false;
  durationSaved.value = false;
  durationText.value = '';
}

async function submit() {
  if (saving.value || uploading.value) {
    if (uploading.value) {
      showToast('音频还在上传');
    }
    return;
  }

  titleError.value = '';
  audioError.value = '';
  statusError.value = '';
  const issue = validateEpisodeForm({
    title: form.title,
    audioUrl: form.audioUrl,
    status: form.status,
  });
  if (issue) {
    if (issue.field === 'title') {
      titleError.value = issue.message;
    } else if (issue.field === 'audioUrl') {
      audioError.value = issue.message;
    } else {
      statusError.value = issue.message;
    }
    return;
  }

  if (
    form.status === PODCAST_STATUS.published &&
    !(await showConfirmDialog({
      title: '确认发布',
      message: '发布后所有人都能在这张专辑里听到这一集。',
    }).catch(() => false))
  ) {
    return;
  }

  saving.value = true;
  try {
    // save 端点是 Task<Guid> → 200 + 裸 GUID；新建时服务端累加专辑 EpisodeCount，返回列表由其 onMounted 重拉
    await podcastApi.savePodcastEpisode(podcastId, {
      id: episodeId || undefined,
      title: form.title.trim(),
      description: optionalText(form.description),
      audioUrl: form.audioUrl.trim(),
      durationSeconds: durationSeconds.value,
      sort: toSortValue(sortText.value),
      status: form.status,
    });
    showToast('保存成功');
    goBack();
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="write-page">
    <van-nav-bar :title="episodeId ? '编辑单集' : '添加单集'" left-arrow fixed placeholder @click-left="goBack" />

    <div class="write-body">
      <van-field
        v-model="form.title"
        label="标题"
        placeholder="这一集的标题"
        :maxlength="TITLE_MAX_LENGTH"
        show-word-limit
        :error-message="titleError"
      />
      <van-field
        v-model="form.description"
        label="简介"
        type="textarea"
        rows="3"
        autosize
        :maxlength="DESCRIPTION_MAX_LENGTH"
        placeholder="本集内容简介（选填）"
      />

      <div class="write-block">
        <p class="write-label">音频</p>
        <p v-if="loading" class="write-hint">单集信息读取中…</p>
        <div v-if="form.audioUrl" class="audio-row">
          <div class="audio-main">
            <p class="audio-name">{{ audioName || '已选择音频' }}</p>
            <p class="write-hint">
              {{ audioSize ? formatBytes(audioSize) : '' }}
              <span v-if="audioSize"> · </span>
              {{ durationPreview ? `时长 ${durationPreview}` : '时长未识别' }}
            </p>
          </div>
          <van-button size="mini" round @click="clearAudio">移除</van-button>
        </div>
        <button type="button" class="write-file" :disabled="uploading" @click="fileInput?.click()">
          <van-icon name="upgrade" />
          <span>{{ uploading ? '上传中…' : '选择并上传音频' }}</span>
        </button>
        <!-- 播放走公开直链，隐藏域只负责取文件 -->
        <input ref="fileInput" class="write-file-input" type="file" accept="audio/*" @change="onFileChange" />
        <van-field
          v-model="form.audioUrl"
          class="audio-url-field"
          label="地址"
          :maxlength="URL_MAX_LENGTH"
          placeholder="也可直接填写音频地址"
          :error-message="audioError"
        />
        <p v-if="!audioError" class="write-hint">
          播放器取音频地址时带不了登录凭证，所以站内音频会存成公开文件；单个文件不超过 {{ MAX_AUDIO_MB }}MB。
        </p>
      </div>

      <div class="write-block">
        <p class="write-label">时长</p>
        <div class="num-row">
          <van-field v-model="durationText" class="num-field" type="number" placeholder="秒" />
          <span class="num-preview">{{ durationPreview }}</span>
        </div>
        <p class="write-hint">{{ durationTip }}</p>
      </div>

      <div class="write-block">
        <p class="write-label">排序</p>
        <van-field v-model="sortText" type="number" placeholder="0" />
        <p class="write-hint">列表按排序值从大到小展示，相等时按发布时间倒序；服务端排序，客户端不重排。</p>
      </div>

      <div class="write-block">
        <p class="write-label">状态</p>
        <van-radio-group v-model="form.status" direction="horizontal">
          <van-radio v-for="option in PODCAST_STATUS_OPTIONS" :key="option.value" :name="option.value">
            {{ option.label }}
          </van-radio>
        </van-radio-group>
        <p v-if="statusError" class="write-error">{{ statusError }}</p>
        <p v-else-if="statusHint" class="write-hint">{{ statusHint }}</p>
        <p v-if="statusUnknown" class="write-hint">
          这一集当前不是草稿或已发布（被管理端下线，或详情没读回来），保存前必须选择存草稿还是发布。
        </p>
      </div>

      <div class="write-actions">
        <van-button round type="primary" block :loading="saving" @click="submit">保存</van-button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.write-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

.write-body {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  overflow: hidden;
  background: var(--h5-card);
  border-radius: var(--h5-radius-card);
}

.write-block {
  padding: var(--h5-gap-md);
  border-top: 1px solid var(--h5-hairline);
}

.write-label {
  margin: 0 0 var(--h5-gap-sm);
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.write-file {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--h5-gap-sm);
  width: 100%;
  height: 44px;
  border: 1px dashed var(--h5-border);
  border-radius: var(--h5-radius-card);
  background: var(--h5-fill);
  color: var(--h5-text-secondary);
  font-size: 14px;
}

.write-file:disabled {
  color: var(--h5-text-tertiary);
}

.write-file-input {
  display: none;
}

.write-hint {
  margin: var(--h5-gap-sm) 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.write-error {
  margin: var(--h5-gap-sm) 0 0;
  color: var(--h5-danger);
  font-size: 13px;
}

.audio-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  margin-bottom: var(--h5-gap-sm);
  padding: var(--h5-gap-sm) var(--h5-gap-md);
  border-radius: var(--h5-radius-card);
  background: var(--h5-fill);
}

.audio-main {
  flex: 1;
  min-width: 0;
}

.audio-name {
  margin: 0;
  overflow: hidden;
  color: var(--h5-text);
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.audio-url-field {
  margin-top: var(--h5-gap-sm);
  padding: 0;
}

.num-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
}

.num-field {
  flex: 1;
  min-width: 0;
  padding: 0;
}

.num-preview {
  flex: none;
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.write-actions {
  display: flex;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-md);
  border-top: 1px solid var(--h5-hairline);
}

.write-actions .van-button {
  flex: 1;
  height: 40px;
}
</style>
