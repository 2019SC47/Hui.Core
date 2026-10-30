import { defineStore } from 'pinia';
import { ref } from 'vue';
import { addPodcastEpisodePlay } from '@/api/modules/podcast';
import {
  MEDIA_AUTO_RETRY_DELAY_MS,
  clampSeekSeconds,
  shouldAutoRetryPlayback,
} from '@/utils/mediaPlayback';
import type { PodcastEpisodeDto } from '@/types/podcast';

let audioElement: HTMLAudioElement | null = null;

export const useAudioStore = defineStore('audio', () => {
  const currentEpisode = ref<PodcastEpisodeDto | null>(null);
  const podcastId = ref('');
  const podcastTitle = ref('');
  const podcastCover = ref('');
  const isPlaying = ref(false);
  const currentTime = ref(0);
  const duration = ref(0);
  const volume = ref(0.8);
  const visible = ref(false);
  const playbackError = ref('');

  let retryTimer: number | null = null;
  let playbackAttempt = 0;
  let playbackPosition = 0;

  function rememberPlaybackPosition() {
    if (audioElement && Number.isFinite(audioElement.currentTime) && audioElement.currentTime > 0) {
      playbackPosition = audioElement.currentTime;
    }
  }

  function handlePlaybackFailure() {
    if (retryTimer !== null) return;
    isPlaying.value = false;
    rememberPlaybackPosition();
    if (shouldAutoRetryPlayback(playbackAttempt, playbackPosition)) {
      playbackAttempt += 1;
      retryTimer = window.setTimeout(() => {
        retryTimer = null;
        startCurrentEpisode(false);
      }, MEDIA_AUTO_RETRY_DELAY_MS);
      return;
    }
    playbackError.value = '音频加载失败，请检查网络后重试';
  }

  function startCurrentEpisode(reportPlay: boolean) {
    const audio = ensureAudio();
    const episode = currentEpisode.value;
    if (!episode?.audioUrl) return;

    const resumePosition = playbackPosition;
    const episodeId = episode.id;
    audio.src = episode.audioUrl;
    currentTime.value = resumePosition;
    if (resumePosition > 0) {
      audio.addEventListener(
        'loadedmetadata',
        () => {
          if (currentEpisode.value?.id === episodeId) {
            audio.currentTime = resumePosition;
          }
        },
        { once: true },
      );
    }

    void audio
      .play()
      .then(() => {
        if (reportPlay) void addPodcastEpisodePlay(episode.id);
      })
      .catch(() => {
        if (currentEpisode.value?.id === episodeId) handlePlaybackFailure();
      });
  }

  function ensureAudio() {
    if (audioElement) return audioElement;
    audioElement = new Audio();
    audioElement.volume = volume.value;

    audioElement.addEventListener('play', () => {
      isPlaying.value = true;
      playbackAttempt = 0;
      playbackError.value = '';
    });

    audioElement.addEventListener('pause', () => {
      isPlaying.value = false;
    });

    audioElement.addEventListener('ended', () => {
      isPlaying.value = false;
      currentTime.value = 0;
      playbackPosition = 0;
    });

    audioElement.addEventListener('timeupdate', () => {
      if (audioElement) {
        currentTime.value = audioElement.currentTime;
        if (Number.isFinite(audioElement.currentTime)) {
          playbackPosition = audioElement.currentTime;
        }
      }
    });

    audioElement.addEventListener('loadedmetadata', () => {
      if (audioElement && audioElement.duration && !Number.isNaN(audioElement.duration)) {
        duration.value = audioElement.duration;
      }
    });

    audioElement.addEventListener('error', () => {
      isPlaying.value = false;
      handlePlaybackFailure();
    });

    return audioElement;
  }

  function playEpisode(
    episode: PodcastEpisodeDto,
    meta?: { id?: string; title?: string; cover?: string },
  ) {
    if (!episode.audioUrl) return;
    const audio = ensureAudio();

    if (currentEpisode.value?.id === episode.id) {
      if (playbackError.value) {
        retry();
        return;
      }
      if (isPlaying.value) {
        audio.pause();
      } else {
        void audio.play().catch(() => handlePlaybackFailure());
      }
      return;
    }

    if (retryTimer !== null) {
      window.clearTimeout(retryTimer);
      retryTimer = null;
    }
    playbackAttempt = 0;
    playbackPosition = 0;
    playbackError.value = '';

    currentEpisode.value = episode;
    if (meta?.id) podcastId.value = meta.id;
    if (meta?.title) podcastTitle.value = meta.title;
    if (meta?.cover) podcastCover.value = meta.cover;

    duration.value = episode.durationSeconds || 0;
    currentTime.value = 0;
    visible.value = true;

    startCurrentEpisode(true);
  }

  function retry() {
    if (!currentEpisode.value?.audioUrl) return;
    if (retryTimer !== null) {
      window.clearTimeout(retryTimer);
      retryTimer = null;
    }
    playbackAttempt = 1;
    playbackError.value = '';
    startCurrentEpisode(false);
  }

  function togglePlay() {
    const audio = ensureAudio();
    if (!currentEpisode.value) return;
    if (playbackError.value) {
      retry();
      return;
    }
    if (isPlaying.value) {
      audio.pause();
    } else {
      void audio.play().catch(() => handlePlaybackFailure());
    }
  }

  function seek(targetSeconds: number) {
    const audio = ensureAudio();
    const knownDuration = duration.value > 0 ? duration.value : audio.duration;
    const target = clampSeekSeconds(targetSeconds, knownDuration);
    audio.currentTime = target;
    currentTime.value = target;
    playbackPosition = target;
  }

  function setVolume(val: number) {
    const audio = ensureAudio();
    const clamped = Math.max(0, Math.min(1, val));
    volume.value = clamped;
    audio.volume = clamped;
  }

  function close() {
    if (retryTimer !== null) {
      window.clearTimeout(retryTimer);
      retryTimer = null;
    }
    if (audioElement) {
      audioElement.pause();
    }
    isPlaying.value = false;
    visible.value = false;
    playbackError.value = '';
  }

  return {
    currentEpisode,
    podcastId,
    podcastTitle,
    podcastCover,
    isPlaying,
    currentTime,
    duration,
    volume,
    visible,
    playbackError,
    playEpisode,
    retry,
    togglePlay,
    seek,
    setVolume,
    close,
  };
});
