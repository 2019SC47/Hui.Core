<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import {
  Delete,
  Edit,
  Headset,
  Plus,
  Star,
  Upload,
  VideoPause,
  VideoPlay,
} from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import {
  addPodcastEpisodePlay,
  deletePodcastEpisode,
  getPodcast,
  getPodcastEpisodes,
  savePodcastEpisode,
  togglePodcastSubscribe,
} from '@/api/modules/podcast';
import { uploadFile } from '@/api/modules/storage';
import { useAuthStore } from '@/stores/auth';
import { formatCount, formatDuration } from '@/utils/format';
import type { PodcastDetailDto, PodcastEpisodeDto } from '@/types/podcast';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const podcast = ref<PodcastDetailDto | null>(null);
const episodes = ref<PodcastEpisodeDto[]>([]);
const loading = ref(true);
const error = ref(false);
const coverFailed = ref(false);
const currentPlaying = ref<string | null>(null);
const currentPlayingTitle = ref('');
const currentPlayingEpisodeId = ref<string | null>(null);
const audioRef = ref<HTMLAudioElement | null>(null);

const isAuthor = computed(() => {
  return Boolean(auth.userId && podcast.value && podcast.value.authorId === auth.userId);
});

// 单集添加弹窗
const episodeDialogVisible = ref(false);
const episodeSaving = ref(false);
const audioUploading = ref(false);
const episodeForm = reactive({
  title: '',
  audioUrl: '',
  durationSeconds: 0,
  description: '',
  sort: 0,
});

async function loadEpisodes() {
  if (!podcast.value) return;
  try {
    const epRes = await getPodcastEpisodes(podcast.value.id, { pageIndex: 1, pageSize: 100 });
    episodes.value = epRes.items || [];
    podcast.value.episodeCount = epRes.totalCount ?? episodes.value.length;
  } catch {
    episodes.value = [];
  }
}

async function loadData() {
  const paramId = String(route.params.id || '');
  if (!paramId) {
    podcast.value = null;
    loading.value = false;
    return;
  }

  loading.value = true;
  error.value = false;
  coverFailed.value = false;
  try {
    const data = await getPodcast(paramId);
    podcast.value = data;
    await loadEpisodes();
  } catch {
    podcast.value = null;
    error.value = true;
  } finally {
    loading.value = false;
  }
}

async function handleSubscribe() {
  if (!auth.isLogin) {
    ElMessage.warning('请先登录后订阅播客');
    router.push({ path: '/login', query: { redirect: route.fullPath } });
    return;
  }
  if (!podcast.value) return;

  try {
    const res = await togglePodcastSubscribe(podcast.value.id);
    podcast.value.subscribed = res.active;
    podcast.value.subscribeCount = res.count;
    ElMessage.success(res.active ? '订阅成功' : '已取消订阅');
  } catch {
    ElMessage.error('操作失败');
  }
}

function play(episode: PodcastEpisodeDto) {
  if (!episode.audioUrl) {
    ElMessage.info(`单集「${episode.title}」暂未配置音频文件`);
    return;
  }
  void addPodcastEpisodePlay(episode.id);
  episode.playCount++;
  currentPlayingEpisodeId.value = episode.id;
  currentPlaying.value = episode.audioUrl;
  currentPlayingTitle.value = episode.title;
  ElMessage.success(`正在播放「${episode.title}」`);
}

function goEditPodcast() {
  if (podcast.value) {
    router.push(`/podcast/edit/${podcast.value.id}`);
  }
}

function openAddEpisode() {
  episodeForm.title = '';
  episodeForm.audioUrl = '';
  episodeForm.durationSeconds = 0;
  episodeForm.description = '';
  episodeForm.sort = episodes.value.length + 1;
  episodeDialogVisible.value = true;
}

function detectAudioDuration(url: string) {
  if (!url) return;
  const audio = new Audio();
  audio.preload = 'metadata';
  audio.src = url;
  audio.onloadedmetadata = () => {
    if (audio.duration && !Number.isNaN(audio.duration)) {
      episodeForm.durationSeconds = Math.round(audio.duration);
    }
  };
}

async function handleUploadAudio(options: { file: File }) {
  audioUploading.value = true;
  try {
    const res = await uploadFile(options.file, true);
    episodeForm.audioUrl = res.contentUrl;
    detectAudioDuration(res.contentUrl);
    ElMessage.success('音频文件上传成功');
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '上传音频失败');
  } finally {
    audioUploading.value = false;
  }
}

async function handleSaveEpisode() {
  if (!episodeForm.title.trim()) {
    ElMessage.warning('请输入单集标题');
    return;
  }
  if (!episodeForm.audioUrl.trim()) {
    ElMessage.warning('请上传音频文件或输入音频链接');
    return;
  }
  if (!podcast.value) return;

  episodeSaving.value = true;
  try {
    await savePodcastEpisode(podcast.value.id, {
      title: episodeForm.title.trim(),
      audioUrl: episodeForm.audioUrl.trim(),
      durationSeconds: episodeForm.durationSeconds || 0,
      description: episodeForm.description.trim() || null,
      sort: episodeForm.sort || 0,
      status: 1,
    });
    ElMessage.success('单集发布成功！');
    episodeDialogVisible.value = false;
    await loadEpisodes();
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '发布单集失败');
  } finally {
    episodeSaving.value = false;
  }
}

async function handleDeleteEpisode(episode: PodcastEpisodeDto) {
  if (!podcast.value) return;
  try {
    await ElMessageBox.confirm(`确定要删除单集「${episode.title}」吗？删除后无法恢复。`, '删除单集', {
      confirmButtonText: '确定删除',
      cancelButtonText: '取消',
      type: 'warning',
    });
    await deletePodcastEpisode(podcast.value.id, episode.id);
    ElMessage.success('单集已删除');
    if (currentPlayingEpisodeId.value === episode.id) {
      if (audioRef.value) {
        audioRef.value.pause();
        audioRef.value.src = '';
      }
      currentPlaying.value = null;
      currentPlayingTitle.value = '';
      currentPlayingEpisodeId.value = null;
    }
    await loadEpisodes();
  } catch {
    // cancelled
  }
}

onBeforeUnmount(() => {
  if (audioRef.value) {
    audioRef.value.pause();
    audioRef.value.src = '';
  }
  currentPlaying.value = null;
  currentPlayingTitle.value = '';
  currentPlayingEpisodeId.value = null;
});

watch(() => route.params.id, () => void loadData());
onMounted(() => void loadData());
</script>

<template>
  <PageContainer>
    <StateLoading v-if="loading" :rows="4" />
    <StateError v-else-if="error" message="播客加载失败或内容不存在" @retry="loadData" />
    <StateEmpty v-else-if="!podcast" description="播客不存在" />

    <template v-else>
      <nav class="breadcrumb">
        <router-link to="/podcast">播客声音</router-link>
        <span class="sep">/</span>
        <span class="current ellipsis-1">{{ podcast.title }}</span>
      </nav>

      <!-- 播客基本信息 -->
      <section class="info-card">
        <div class="cover-box">
          <img
            v-if="podcast.cover && !coverFailed"
            class="info-cover"
            :src="podcast.cover"
            :alt="podcast.title"
            @error="coverFailed = true"
          />
          <div v-else class="info-cover-placeholder">🎙️</div>
        </div>
        <div class="info-main">
          <h1 class="info-title">{{ podcast.title }}</h1>
          <p class="info-author">
            <el-icon :size="14"><Headset /></el-icon>
            <span>主播：{{ podcast.author || 'PEMS 声音创作者' }}</span>
          </p>
          <p class="info-desc">{{ podcast.description || '暂无详细节目简介' }}</p>
          <p class="info-meta">
            <span>{{ podcast.episodeCount }} 期节目</span>
            <span>{{ formatCount(podcast.subscribeCount) }} 位听友订阅</span>
            <span v-if="podcast.updatedAt">更新于 {{ podcast.updatedAt.slice(0, 10) }}</span>
          </p>
          <div class="info-actions">
            <button
              type="button"
              class="sub-btn"
              :class="{ active: podcast.subscribed }"
              @click="handleSubscribe"
            >
              <el-icon :size="14"><Star /></el-icon>
              <span>{{ podcast.subscribed ? '已订阅' : '订阅播客' }}</span>
            </button>

            <!-- 创作者专属操作 -->
            <template v-if="isAuthor">
              <button
                type="button"
                class="author-btn add-btn"
                @click="openAddEpisode"
              >
                <el-icon :size="14"><Plus /></el-icon>
                <span>添加单集</span>
              </button>
              <button
                type="button"
                class="author-btn edit-btn"
                @click="goEditPodcast"
              >
                <el-icon :size="14"><Edit /></el-icon>
                <span>编辑专栏</span>
              </button>
            </template>
          </div>
        </div>
      </section>

      <!-- 播放控制条 -->
      <section v-if="currentPlaying" class="player-bar">
        <div class="player-title">正在播放：{{ currentPlayingTitle }}</div>
        <audio ref="audioRef" :src="currentPlaying" controls autoplay class="audio-player" />
      </section>

      <!-- 单集列表 -->
      <section class="episode-card">
        <div class="card-head-row">
          <h2 class="card-title">全部单集（{{ episodes.length }}）</h2>
          <button
            v-if="isAuthor"
            type="button"
            class="head-add-btn"
            @click="openAddEpisode"
          >
            <el-icon :size="13"><Plus /></el-icon>
            <span>发布单集</span>
          </button>
        </div>

        <StateEmpty v-if="!episodes.length" description="该播客暂未发布音频单集" />
        <ul v-else class="episode-list">
          <li
            v-for="episode in episodes"
            :key="episode.id"
            class="episode-item"
            :class="{ 'is-playing': currentPlayingEpisodeId === episode.id }"
          >
            <div class="episode-main">
              <span class="episode-title" :title="episode.title">{{ episode.title }}</span>
              <span class="episode-meta">
                <span>{{ formatDuration(episode.durationSeconds) }}</span>
                <span v-if="episode.publishDate">发布于 {{ episode.publishDate.slice(0, 10) }}</span>
                <span>{{ formatCount(episode.playCount) }} 次播放</span>
                <span v-if="episode.description" class="ep-desc ellipsis-1">{{ episode.description }}</span>
              </span>
            </div>
            <div class="episode-actions">
              <button
                type="button"
                class="play-btn"
                :class="{ 'is-playing': currentPlayingEpisodeId === episode.id }"
                @click="play(episode)"
              >
                <el-icon :size="14">
                  <component :is="currentPlayingEpisodeId === episode.id ? VideoPause : VideoPlay" />
                </el-icon>
                <span>{{ currentPlayingEpisodeId === episode.id ? '播放中' : '播放' }}</span>
              </button>
              <button
                v-if="isAuthor"
                type="button"
                class="ep-del-btn"
                title="删除此单集"
                @click.stop="handleDeleteEpisode(episode)"
              >
                <el-icon :size="13"><Delete /></el-icon>
              </button>
            </div>
          </li>
        </ul>
      </section>

      <!-- 发布新单集弹窗 -->
      <el-dialog
        v-model="episodeDialogVisible"
        title="发布新单集"
        width="560px"
        :close-on-click-modal="false"
      >
        <div class="episode-dialog-body">
          <div class="dialog-form-group">
            <label class="group-label required">单集标题</label>
            <el-input
              v-model="episodeForm.title"
              placeholder="例如：Vol.1 聊聊数字生活与独立开发"
              maxlength="100"
              show-word-limit
            />
          </div>

          <div class="dialog-form-group">
            <label class="group-label required">音频文件</label>
            <div class="audio-upload-box">
              <el-upload
                action="#"
                :http-request="handleUploadAudio"
                :show-file-list="false"
                accept="audio/*"
              >
                <el-button :loading="audioUploading" :icon="Upload">
                  上传本地音频
                </el-button>
              </el-upload>
              <el-input
                v-model="episodeForm.audioUrl"
                placeholder="或输入外部音频直链（.mp3 / .m4a / .wav 等）"
                clearable
                @change="detectAudioDuration"
              />
            </div>
            <div v-if="episodeForm.durationSeconds > 0" class="duration-hint">
              时长已识别：<strong>{{ formatDuration(episodeForm.durationSeconds) }}</strong> ({{ episodeForm.durationSeconds }} 秒)
            </div>
          </div>

          <div class="dialog-form-group">
            <label class="group-label">单集简介</label>
            <el-input
              v-model="episodeForm.description"
              type="textarea"
              :rows="3"
              placeholder="介绍本期节目的核心看点、提及内容或时间轴（Show Notes）..."
              maxlength="300"
              show-word-limit
            />
          </div>

          <div class="dialog-form-group">
            <label class="group-label">排序权重</label>
            <div class="sort-row">
              <el-input-number
                v-model="episodeForm.sort"
                :min="0"
                :max="9999"
                controls-position="right"
              />
              <span class="tip-muted">数值越大排序越靠前</span>
            </div>
          </div>
        </div>

        <template #footer>
          <div class="dialog-footer">
            <el-button @click="episodeDialogVisible = false">取消</el-button>
            <el-button
              type="primary"
              :loading="episodeSaving"
              @click="handleSaveEpisode"
            >
              立即发布
            </el-button>
          </div>
        </template>
      </el-dialog>
    </template>
  </PageContainer>
</template>

<style scoped>
.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
  font-size: 13px;
  color: var(--text-secondary);
}

.breadcrumb a {
  color: var(--text-regular);
  text-decoration: none;
}

.breadcrumb a:hover {
  color: var(--el-color-primary);
}

.breadcrumb .sep {
  color: var(--el-border-color);
}

.info-card {
  display: flex;
  gap: 24px;
  padding: 24px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
}

.cover-box {
  width: 160px;
  height: 160px;
  border-radius: 12px;
  overflow: hidden;
  flex-shrink: 0;
  background: var(--el-fill-color-light);
}

.info-cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.info-cover-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 52px;
}

.info-main {
  flex: 1;
  min-width: 0;
}

.info-title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
}

.info-author {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 10px 0 0;
  font-size: 13px;
  color: var(--el-color-primary);
}

.info-desc {
  margin: 10px 0 0;
  font-size: 14px;
  line-height: 1.7;
  color: var(--text-regular);
}

.info-meta {
  display: flex;
  gap: 16px;
  margin: 12px 0 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.info-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 16px;
}

.sub-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 18px;
  border: 1px solid var(--el-border-color);
  border-radius: 999px;
  background: var(--bg-card);
  color: var(--text-primary);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.sub-btn:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

.sub-btn.active {
  background: var(--el-color-primary);
  border-color: var(--el-color-primary);
  color: #fff;
}

.author-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 7px 16px;
  border-radius: 999px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.author-btn.add-btn {
  background: var(--el-color-primary);
  border: 1px solid var(--el-color-primary);
  color: #fff;
}

.author-btn.add-btn:hover {
  background: var(--el-color-primary-light-3);
  border-color: var(--el-color-primary-light-3);
}

.author-btn.edit-btn {
  background: var(--bg-card);
  border: 1px solid var(--el-border-color);
  color: var(--text-regular);
}

.author-btn.edit-btn:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

.player-bar {
  margin-top: 16px;
  padding: 14px 20px;
  background: var(--bg-card);
  border: 1px solid var(--el-color-primary-light-7);
  border-radius: 10px;
}

.player-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--el-color-primary);
  margin-bottom: 8px;
}

.audio-player {
  width: 100%;
  height: 36px;
}

.episode-card {
  margin-top: 16px;
  padding: 20px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
}

.card-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.card-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.head-add-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 12px;
  border-radius: 6px;
  background: var(--el-color-primary-light-9);
  border: 1px solid var(--el-color-primary-light-7);
  color: var(--el-color-primary);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.head-add-btn:hover {
  background: var(--el-color-primary);
  color: #fff;
}

.episode-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.episode-item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 10px;
  border-radius: 8px;
  transition: background-color 0.15s;
}

.episode-item:hover {
  background: var(--bg-card-hover);
}

.episode-main {
  flex: 1;
  min-width: 0;
}

.episode-title {
  display: block;
  font-size: 14px;
  color: var(--text-primary);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.episode-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-secondary);
}

.ep-desc {
  color: var(--text-muted, #909399);
  max-width: 320px;
}

.episode-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.play-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 14px;
  border: 1px solid var(--el-border-color);
  border-radius: 999px;
  background: var(--bg-card);
  font-size: 13px;
  color: var(--text-regular);
  cursor: pointer;
  transition: all 0.15s;
}

.play-btn:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

.play-btn.is-playing {
  background: var(--el-color-primary-light-9);
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

.ep-del-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.15s ease;
}

.ep-del-btn:hover {
  color: #f5222d;
  background: #fff1f0;
  border-color: #ffa39e;
}

.episode-dialog-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.dialog-form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.group-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.group-label.required::after {
  content: ' *';
  color: #f5222d;
}

.audio-upload-box {
  display: flex;
  gap: 10px;
}

.duration-hint {
  font-size: 12px;
  color: var(--el-color-success, #52c41a);
  margin-top: 2px;
}

.sort-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.tip-muted {
  font-size: 12px;
  color: var(--text-secondary);
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

@media (max-width: 700px) {
  .info-card {
    flex-direction: column;
    padding: 16px;
  }

  .cover-box {
    width: 120px;
    height: 120px;
  }
}
</style>
