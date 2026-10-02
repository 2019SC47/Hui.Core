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

/**
 * 播放队列与进度的本地续播缓存：只服务展示恢复，不承担业务数据。
 * 队列上限 100 条，写入失败静默忽略（隐私模式等场景续播失效即可）。
 */
const RESUME_KEY = 'hui.player.resume.v1';
const RESUME_MAX_TRACKS = 100;
const RESUME_SAVE_INTERVAL_MS = 3000;
let lastResumeSaveAt = 0;
/** 应用启动恢复出的待 seek 位置，首个真实音频加载后消费一次 */
let pendingSeekSeconds: number | null = null;

function saveResume(state: PlayerState) {
  try {
    localStorage.setItem(
      RESUME_KEY,
      JSON.stringify({
        playlist: state.playlist.slice(0, RESUME_MAX_TRACKS),
        currentTrack: state.currentTrack,
        currentTime: state.currentTime,
        volume: state.volume,
        isMuted: state.isMuted,
        playMode: state.playMode,
      })
    );
  } catch {
    // localStorage 不可用时续播失效，不影响播放本身
  }
}

function loadResume(): PlayerState | null {
  try {
    const raw = localStorage.getItem(RESUME_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<PlayerState>;
    if (!Array.isArray(saved.playlist)) return null;
    return {
      playlist: saved.playlist.slice(0, RESUME_MAX_TRACKS),
      currentTrack: saved.currentTrack ?? null,
      currentTime: Number(saved.currentTime) > 0 ? Number(saved.currentTime) : 0,
      volume: Number.isFinite(Number(saved.volume)) ? Number(saved.volume) : 75,
      isMuted: saved.isMuted === true,
      playMode: saved.playMode ?? 'sequence',
      playlistVisible: false,
      isPlaying: false,
    };
  } catch {
    return null;
  }
}

/** 模块级音频引擎：只走真实 <audio>，无音频源的单集不允许进入播放态 */
let audio: HTMLAudioElement | null = null;

function ensureAudio(): HTMLAudioElement {
  if (!audio) {
    audio = new Audio();
    audio.preload = 'none';
    audio.addEventListener('timeupdate', () => {
      if (audio) {
        const store = usePlayerStore();
        store.currentTime = audio.currentTime;
        const now = Date.now();
        if (now - lastResumeSaveAt > RESUME_SAVE_INTERVAL_MS) {
          lastResumeSaveAt = now;
          saveResume(store.$state);
        }
      }
    });
    // 真实音频元数据优先于接口给的时长，进度条按实际音频长度计算；
    // 恢复会话后的首个音频在此回到上次进度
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
      if (audio && pendingSeekSeconds != null) {
        const target = pendingSeekSeconds;
        pendingSeekSeconds = null;
        if (target > 0 && (!Number.isFinite(audio.duration) || target < audio.duration - 1)) {
          audio.currentTime = target;
        }
      }
    });
    audio.addEventListener('ended', () => {
      const store = usePlayerStore();
      if (store.playMode === 'loop') {
        store.seek(0);
        store.isPlaying = true;
        syncPlayback();
        return;
      }
      store.next();
    });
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
  state: (): PlayerState => {
    // 启动时恢复上次队列与进度；isPlaying 恒为 false，续播由用户手动触发
    const restored = loadResume();
    if (restored && restored.currentTrack?.url && restored.currentTime > 1) {
      pendingSeekSeconds = restored.currentTime;
    }
    return (
      restored ?? {
        currentTrack: null,
        isPlaying: false,
        currentTime: 0,
        volume: 75,
        isMuted: false,
        playlist: [],
        playMode: 'sequence' as const,
        playlistVisible: false,
      }
    );
  },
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
      saveResume(this.$state);
    },
    playTrack(track: Track) {
      this.currentTrack = track;
      this.isPlaying = true;
      this.currentTime = 0;
      pendingSeekSeconds = null;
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
      saveResume(this.$state);
    },
    next() {
      if (!this.playlist.length) return;
      const index = this.playlist.findIndex((t) => t.id === this.currentTrack?.id);
      let nextIndex: number;
      if (this.playMode === 'random' && this.playlist.length > 1) {
        do {
          nextIndex = Math.floor(Math.random() * this.playlist.length);
        } while (nextIndex === index);
      } else {
        nextIndex = (index + 1) % this.playlist.length;
      }
      this.playTrack(this.playlist[nextIndex]);
    },
    prev() {
      if (!this.playlist.length) return;
      const index = this.playlist.findIndex((t) => t.id === this.currentTrack?.id);
      let prevIndex: number;
      if (this.playMode === 'random' && this.playlist.length > 1) {
        do {
          prevIndex = Math.floor(Math.random() * this.playlist.length);
        } while (prevIndex === index);
      } else {
        prevIndex = (index - 1 + this.playlist.length) % this.playlist.length;
      }
      this.playTrack(this.playlist[prevIndex]);
    },
    seek(seconds: number) {
      this.currentTime = Math.max(0, Math.min(seconds, this.currentTrack?.duration ?? 0));
      if (audio && this.currentTrack?.url && audio.getAttribute('src') === this.currentTrack.url) {
        audio.currentTime = this.currentTime;
      }
      saveResume(this.$state);
    },
    setPlayMode(mode: PlayerState['playMode']) {
      this.playMode = mode;
      saveResume(this.$state);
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
      saveResume(this.$state);
    },
    toggleMute() {
      this.isMuted = !this.isMuted;
      if (audio) {
        applyVolume(audio, this.volume, this.isMuted);
      }
      saveResume(this.$state);
    },
  },
});
