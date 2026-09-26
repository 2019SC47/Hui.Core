import { defineStore } from 'pinia';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  cover: string;
  duration: number; // 秒数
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
    },
    playTrack(track: Track) {
      this.currentTrack = track;
      this.isPlaying = true;
      this.currentTime = 0;
      if (!this.playlist.some((t) => t.id === track.id)) {
        this.playlist.push(track);
      }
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
    },
    toggleMute() {
      this.isMuted = !this.isMuted;
    },
  },
});
