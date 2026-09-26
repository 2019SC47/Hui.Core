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

/** 模块级音频引擎：track 带 url 时走真实 <audio> 播放，否则用 ticker 推进进度（mock 单集无音频源） */
let audio: HTMLAudioElement | null = null;
let ticker: ReturnType<typeof setInterval> | null = null;

function stopTicker() {
  if (ticker) {
    clearInterval(ticker);
    ticker = null;
  }
}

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

/** 状态变化后统一同步：播放 / 暂停 / 真实音频 / 模拟进度保持一致 */
function syncPlayback() {
  const store = usePlayerStore();
  stopTicker();
  const track = store.currentTrack;
  const element = ensureAudio();

  if (!track?.url || !store.isPlaying) {
    element.pause();
  }
  if (!track || !store.isPlaying) {
    return;
  }

  if (track.url) {
    if (element.getAttribute('src') !== track.url) {
      element.setAttribute('src', track.url);
    }
    applyVolume(element, store.volume, store.isMuted);
    element.play().catch(() => {
      // 自动播放被拒或音频加载失败时，UI 与真实状态保持一致
      store.isPlaying = false;
    });
    return;
  }

  ticker = setInterval(() => {
    const state = usePlayerStore();
    const current = state.currentTrack;
    if (!current) {
      stopTicker();
      return;
    }
    if (state.currentTime + 1 >= current.duration) {
      state.currentTime = current.duration;
      stopTicker();
      state.next();
      return;
    }
    state.currentTime += 1;
  }, 1000);
}

export const usePlayerStore = defineStore('player', {
  state: (): PlayerState => ({
    currentTrack: {
      id: 'demo-1',
      title: 'Asteria Symphony',
      artist: 'PEMS Audio Studio',
      album: 'Modern Desktop Sounds Vol.1',
      cover: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=120&auto=format&fit=crop&q=80',
      duration: 218,
      liked: true,
    },
    isPlaying: false,
    currentTime: 42,
    volume: 75,
    isMuted: false,
    playlist: [
      {
        id: 'demo-1',
        title: 'Asteria Symphony',
        artist: 'PEMS Audio Studio',
        album: 'Modern Desktop Sounds Vol.1',
        cover: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=120&auto=format&fit=crop&q=80',
        duration: 218,
        liked: true,
      },
      {
        id: 'demo-2',
        title: 'Neon Skyline (Chillout Mix)',
        artist: 'Cyber Voyager',
        album: 'Night Shift Echoes',
        cover: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=120&auto=format&fit=crop&q=80',
        duration: 185,
        liked: false,
      },
      {
        id: 'demo-3',
        title: 'Deep Ocean Mind Flow',
        artist: 'Lunar Ambient',
        album: 'Mindfulness & Waves',
        cover: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=120&auto=format&fit=crop&q=80',
        duration: 312,
        liked: false,
      },
    ],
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
