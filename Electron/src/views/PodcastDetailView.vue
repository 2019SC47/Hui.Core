<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { VideoPause, VideoPlay } from '@element-plus/icons-vue';

import * as podcastApi from '@/api/modules/podcast';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { usePlayerStore, type Track } from '@/stores/player';
import type { PodcastDetailDto, PodcastEpisodeDto } from '@/types/media';
import { formatClock, formatDateTime } from '@/utils/format';

/** 播客详情与单集列表：真实接口，单集带 audioUrl 进入底部播放坞真实播放 */

const EPISODE_PAGE_SIZE = 20;

const route = useRoute();
const router = useRouter();
const player = usePlayerStore();

const detail = ref<PodcastDetailDto | null>(null);
const episodes = ref<PodcastEpisodeDto[]>([]);
const total = ref(0);
const pageIndex = ref(1);
const detailLoading = ref(false);
const episodesLoading = ref(false);
const error = ref('');
const subscribing = ref(false);

const podcastId = computed(() => String(route.params.id ?? ''));
const hasMore = computed(() => episodes.value.length < total.value);
const playingEpisodeId = computed(() => {
  const id = player.currentTrack?.id ?? '';
  return id.startsWith(`podcast-${podcastId.value}-`) ? id : '';
});

async function loadDetail() {
  detailLoading.value = true;
  error.value = '';
  try {
    detail.value = await podcastApi.getPodcast(podcastId.value);
  } catch {
    error.value = '播客不存在或加载失败';
  } finally {
    detailLoading.value = false;
  }
}

async function loadEpisodes(reset = false) {
  if (reset) {
    pageIndex.value = 1;
    episodesLoading.value = true;
  }
  try {
    const page = await podcastApi.getEpisodes(podcastId.value, pageIndex.value, EPISODE_PAGE_SIZE);
    episodes.value = pageIndex.value === 1 ? page.items : [...episodes.value, ...page.items];
    total.value = page.totalCount;
  } catch {
    error.value = '单集加载失败，请稍后重试';
  } finally {
    episodesLoading.value = false;
  }
}

function loadMoreEpisodes() {
  pageIndex.value += 1;
  void loadEpisodes();
}

async function toggleSubscribe() {
  if (!detail.value || subscribing.value) return;
  subscribing.value = true;
  try {
    const result = await podcastApi.toggleSubscribe(detail.value.id);
    detail.value.subscribed = result.active;
    detail.value.subscribeCount = result.count;
  } finally {
    subscribing.value = false;
  }
}

function episodeTrack(episode: PodcastEpisodeDto): Track {
  return {
    id: `podcast-${episode.podcastId}-${episode.id}`,
    title: episode.title,
    artist: detail.value?.author ?? '播客',
    album: detail.value?.title ?? '播客',
    cover: detail.value?.cover ?? '',
    duration: episode.durationSeconds,
    url: episode.audioUrl,
  };
}

function isEpisodePlaying(episode: PodcastEpisodeDto): boolean {
  return playingEpisodeId.value === `podcast-${episode.podcastId}-${episode.id}` && player.isPlaying;
}

function playEpisode(episode: PodcastEpisodeDto) {
  if (!episode.audioUrl) {
    ElMessage.warning('该单集暂无音频资源');
    return;
  }
  const track = episodeTrack(episode);
  if (player.currentTrack?.id === track.id) {
    player.togglePlay();
    return;
  }
  player.playTrack(track);
  episode.playCount += 1;
  // 播放计数上报失败不影响收听
  podcastApi.addEpisodePlay(episode.id).catch(() => {});
}

function formatCount(value: number): string {
  return value >= 10000 ? `${(value / 10000).toFixed(1)}万` : String(value);
}

onMounted(() => {
  void loadDetail();
  void loadEpisodes(true);
});
</script>
