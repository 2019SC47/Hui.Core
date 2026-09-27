import { defineStore } from 'pinia';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  cover: string;
  duration: number; // 秒
  url?: string;
  liked?: boolean;
}

interface PlayerState {
  currentTrack: Track | null;
  isPlaying: boolean;
  currentTime: number;
  volume: number; // 0 - 100
  isMuted: boolean;
  playlist: Track[];
  playMode: 'sequence' | 'loop' | 'random';
  playlistVisible: boolean;
}

/** 模块级音频引擎：只走真实 <audio>，无音频源的单集不允许进入播放态 */
let audio: HTMLAudioElement | null = null;

function ensureAudio(): HTMLAudioElement {
  if (!audio) {
    audio = new Audio();
    audio.preload = 'none';
    audio.addEventListener('timeupdate', () => {
      if (audio) {
        usePlayerStore().currentTime = audio.currentTime;
      }
    });
    // 真实音频元数据优先于接口给的时长，进度条按实际音频长度计算
    audio.addEventListener('loadedmetadata', () => {
      const store = usePlayerStore();
      if (
        audio &&
        store.currentTrack &&
        audio.getAttribute('src') === store.currentTrack.url &&
        Number.isFinite(audio.duration) &&
        audio.duration > 0
      ) {
        store.currentTrack.duration = Math.round(audio.duration);
      }
    });
    audio.addEventListener('ended', () => usePlayerStore().next());
  }
  return audio;
}

function applyVolume(element: HTMLAudioElement, volume: number, muted: boolean) {
  element.volume = (muted ? 0 : volume) / 100;
}

/** 状态变化后统一同步：没有真实音频源时保持暂停，不模拟进度 */
function syncPlayback() {
  const store = usePlayerStore();
  const track = store.currentTrack;
  const element = ensureAudio();

  if (!track?.url || !store.isPlaying) {
    element.pause();
  }
  if (!track?.url) {
    // 无音频源（例如接口未返回 audioUrl）不允许假播放，UI 回到真实状态
    store.isPlaying = false;
    return;
  }
  if (!store.isPlaying) {
    return;
  }

  if (element.getAttribute('src') !== track.url) {
    element.setAttribute('src', track.url);
  }
  applyVolume(element, store.volume, store.isMuted);
  element.play().catch(() => {
    // 自动播放被拒或音频加载失败时，UI 与真实状态保持一致
    store.isPlaying = false;
  });
}

export const usePlayerStore = defineStore('player', {
  state: (): PlayerState => ({
    currentTrack: null,
    isPlaying: false,
    currentTime: 0,
    volume: 75,
    isMuted: false,
    playlist: [],
    playMode: 'sequence',
    playlistVisible: false,
  }),
  getters: {
    progressPercent: (state) => {
      if (!state.currentTrack || state.currentTrack.duration === 0) return 0;
      return Math.round((state.currentTime / state.currentTrack.duration) * 100);
    },
  },
  actions: {
    togglePlay() {
      this.isPlaying = !this.isPlaying;
      syncPlayback();
    },
    playTrack(track: Track) {
      this.currentTrack = track;
      this.isPlaying = true;
      this.currentTime = 0;
      if (!this.playlist.some((t) => t.id === track.id)) {
        this.playlist.push(track);
      }
      if (track.url && audio) {
        if (audio.getAttribute('src') !== track.url) {
          audio.setAttribute('src', track.url);
        }
        audio.currentTime = 0;
      }
      syncPlayback();
    },
    next() {
      if (!this.playlist.length) return;
      const index = this.playlist.findIndex((t) => t.id === this.currentTrack?.id);
      const nextIndex = (index + 1) % this.playlist.length;
      this.playTrack(this.playlist[nextIndex]);
    },
    prev() {
      if (!this.playlist.length) return;
      const index = this.playlist.findIndex((t) => t.id === this.currentTrack?.id);
      const prevIndex = (index - 1 + this.playlist.length) % this.playlist.length;
      this.playTrack(this.playlist[prevIndex]);
    },
    seek(seconds: number) {
      this.currentTime = Math.max(0, Math.min(seconds, this.currentTrack?.duration ?? 0));
      if (audio && this.currentTrack?.url && audio.getAttribute('src') === this.currentTrack.url) {
        audio.currentTime = this.currentTime;
      }
    },
    toggleLike() {
      if (this.currentTrack) {
        this.currentTrack.liked = !this.currentTrack.liked;
      }
    },
    togglePlaylist() {
      this.playlistVisible = !this.playlistVisible;
    },
    setVolume(val: number) {
      this.volume = val;
      if (val > 0) this.isMuted = false;
      if (audio) {
        applyVolume(audio, this.volume, this.isMuted);
      }
    },
    toggleMute() {
      this.isMuted = !this.isMuted;
      if (audio) {
        applyVolume(audio, this.volume, this.isMuted);
      }
    },
  },
});
