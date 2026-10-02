import { defineStore } from 'pinia';
import { ref } from 'vue';
import { addPodcastEpisodePlay } from '@/api/modules/podcast';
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

  function ensureAudio() {
    if (audioElement) return audioElement;
    audioElement = new Audio();
    audioElement.volume = volume.value;

    audioElement.addEventListener('play', () => {
      isPlaying.value = true;
    });

    audioElement.addEventListener('pause', () => {
      isPlaying.value = false;
    });

    audioElement.addEventListener('ended', () => {
      isPlaying.value = false;
      currentTime.value = 0;
    });

    audioElement.addEventListener('timeupdate', () => {
      if (audioElement) {
        currentTime.value = audioElement.currentTime;
      }
    });

    audioElement.addEventListener('loadedmetadata', () => {
      if (audioElement && audioElement.duration && !Number.isNaN(audioElement.duration)) {
        duration.value = audioElement.duration;
      }
    });

    audioElement.addEventListener('error', () => {
      isPlaying.value = false;
    });

    return audioElement;
  }

  async function playEpisode(
    episode: PodcastEpisodeDto,
    meta?: { id?: string; title?: string; cover?: string },
  ) {
    if (!episode.audioUrl) return;
    const audio = ensureAudio();

    if (currentEpisode.value?.id === episode.id) {
      if (isPlaying.value) {
        audio.pause();
      } else {
        await audio.play().catch(() => {});
      }
      return;
    }

    currentEpisode.value = episode;
    if (meta?.id) podcastId.value = meta.id;
    if (meta?.title) podcastTitle.value = meta.title;
    if (meta?.cover) podcastCover.value = meta.cover;

    duration.value = episode.durationSeconds || 0;
    currentTime.value = 0;
    visible.value = true;

    audio.src = episode.audioUrl;
    audio.currentTime = 0;

    try {
      await audio.play();
      isPlaying.value = true;
      void addPodcastEpisodePlay(episode.id);
    } catch {
      isPlaying.value = false;
    }
  }

  function togglePlay() {
    const audio = ensureAudio();
    if (!currentEpisode.value) return;
    if (isPlaying.value) {
      audio.pause();
    } else {
      void audio.play().catch(() => {});
    }
  }

  function seek(targetSeconds: number) {
    const audio = ensureAudio();
    audio.currentTime = targetSeconds;
    currentTime.value = targetSeconds;
  }

  function setVolume(val: number) {
    const audio = ensureAudio();
    const clamped = Math.max(0, Math.min(1, val));
    volume.value = clamped;
    audio.volume = clamped;
  }

  function close() {
    if (audioElement) {
      audioElement.pause();
    }
    isPlaying.value = false;
    visible.value = false;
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
    playEpisode,
    togglePlay,
    seek,
    setVolume,
    close,
  };
});
