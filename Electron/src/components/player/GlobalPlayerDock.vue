<script setup lang="ts">
import { computed } from 'vue';
import {
  CaretRight,
  FolderOpened,
  Mute,
  VideoPause,
  VideoPlay,
} from '@element-plus/icons-vue';

import { usePlayerStore } from '@/stores/player';

const player = usePlayerStore();

const PLAY_MODES = ['sequence', 'loop', 'random'] as const;

const playModeLabel = computed(() => {
  switch (player.playMode) {
    case 'loop': return '单曲循环';
    case 'random': return '随机播放';
    default: return '顺序播放';
  }
});

function cyclePlayMode(): void {
  const index = PLAY_MODES.indexOf(player.playMode);
  const next = PLAY_MODES[(index + 1) % PLAY_MODES.length];
  player.setPlayMode(next);
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

const currentDuration = computed(() => player.currentTrack?.duration ?? 0);

function handleProgressChange(val: number) {
  const target = (val / 100) * currentDuration.value;
  player.seek(target);
}

function handleVolumeChange(val: number) {
  player.setVolume(val);
}
</script>

<template>
  <footer class="player-dock glass-effect">
    <!-- 左侧：封面与歌曲信息 -->
    <div class="dock-left">
      <div class="cover-wrapper" :class="{ rotating: player.isPlaying }">
        <img
          v-if="player.currentTrack?.cover"
          :src="player.currentTrack.cover"
          :alt="player.currentTrack.title"
          class="cover-img"
        />
        <div v-else class="cover-placeholder">
          <el-icon :size="16"><VideoPlay /></el-icon>
        </div>
      </div>

      <div class="meta-info">
        <div class="track-title ellipsis-1" :title="player.currentTrack?.title">
          {{ player.currentTrack?.title || '未选择音频' }}
        </div>
        <div class="track-artist ellipsis-1">
          {{ player.currentTrack?.artist || '—' }}
        </div>
      </div>

      <button
        v-if="player.currentTrack"
        class="icon-btn like-btn"
        :class="{ active: player.currentTrack.liked }"
        type="button"
        title="喜欢"
        @click="player.toggleLike()"
      >
        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
          <path
            d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
          />
        </svg>
      </button>
    </div>

    <!-- 中间：核心播放控制条 -->
    <div class="dock-center">
      <div class="controls-row">
        <button class="icon-btn control-btn" type="button" title="上一首" @click="player.prev()">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor">
            <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/>
          </svg>
        </button>

        <button
          class="play-toggle-btn"
          type="button"
          :title="player.isPlaying ? '暂停' : '播放'"
          @click="player.togglePlay()"
        >
          <el-icon :size="18">
            <component :is="player.isPlaying ? VideoPause : CaretRight" />
          </el-icon>
        </button>

        <button class="icon-btn control-btn" type="button" title="下一首" @click="player.next()">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor">
            <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/>
          </svg>
        </button>
      </div>

      <div class="timeline-row">
        <span class="time-label">{{ formatTime(player.currentTime) }}</span>
        <div class="slider-wrapper">
          <el-slider
            :model-value="player.progressPercent"
            :show-tooltip="false"
            size="small"
            @input="handleProgressChange"
          />
        </div>
        <span class="time-label">{{ formatTime(currentDuration) }}</span>
      </div>
    </div>

    <!-- 右侧：播放模式、音量与播放列表 -->
    <div class="dock-right">
      <button
        class="icon-btn play-mode-toggle"
        :class="{ active: player.playMode !== 'sequence' }"
        type="button"
        :title="`播放模式：${playModeLabel}`"
        @click="cyclePlayMode"
      >
        <span class="play-mode-text">{{ playModeLabel }}</span>
      </button>

      <div class="volume-group">
        <button class="icon-btn" type="button" :title="player.isMuted ? '取消静音' : '静音'" @click="player.toggleMute()">
          <el-icon :size="16">
            <component :is="player.isMuted || player.volume === 0 ? Mute : VideoPlay" />
          </el-icon>
        </button>
        <div class="volume-slider">
          <el-slider
            :model-value="player.isMuted ? 0 : player.volume"
            :show-tooltip="false"
            size="small"
            @input="handleVolumeChange"
          />
        </div>
      </div>

      <button
        class="icon-btn playlist-toggle"
        :class="{ active: player.playlistVisible }"
        type="button"
        title="当前播放列表"
        @click="player.togglePlaylist()"
      >
        <el-icon :size="16"><FolderOpened /></el-icon>
        <span class="playlist-badge">{{ player.playlist.length }}</span>
      </button>
    </div>

    <!-- 播放队列悬浮小抽屉 (网易云音乐风格) -->
    <transition name="drawer-slide">
      <div v-if="player.playlistVisible" class="playlist-popover glass-effect">
        <div class="playlist-header">
          <span class="title">播放队列</span>
          <span class="count">{{ player.playlist.length }} 首歌曲</span>
        </div>
        <ul class="playlist-items">


          <li
            v-for="item in player.playlist"
            :key="item.id"
            class="playlist-item"
            :class="{ playing: player.currentTrack?.id === item.id }"
            @click="player.playTrack(item)"
          >
            <div class="item-icon">
              <el-icon v-if="player.currentTrack?.id === item.id && player.isPlaying" :size="14">
                <VideoPause />
              </el-icon>
              <el-icon v-else :size="14"><VideoPlay /></el-icon>
            </div>
            <div class="item-meta">
              <span class="name ellipsis-1">{{ item.title }}</span>
              <span class="artist ellipsis-1">{{ item.artist }}</span>
            </div>
            <span class="duration">{{ formatTime(item.duration) }}</span>
          </li>
        </ul>
      </div>
    </transition>
  </footer>
</template>

<style scoped>
.player-dock {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: var(--player-dock-height);
  padding: 0 16px;
  border-top: 1px solid var(--border-line);
  box-shadow: var(--shadow-dock);
  z-index: 100;
  user-select: none;
}

.dock-left {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 250px;
  flex: none;
}

.cover-wrapper {
  position: relative;
  width: 42px;
  height: 42px;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: var(--shadow-sm);
  background: var(--bg-panel-subtle);
  border: 1px solid var(--border-line);
  flex: none;
}

.cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  color: var(--text-placeholder);
}

.meta-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.track-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
}

.track-artist {
  font-size: 11px;
  color: var(--text-secondary);
}

.icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: none;
  background: transparent;
  border-radius: 6px;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.2s var(--ease-smooth);
}

.icon-btn:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.like-btn.active {
  color: #ff4d4f;
}

.dock-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  max-width: 540px;
  flex: 1;
  padding: 0 16px;
}

.controls-row {
  display: flex;
  align-items: center;
  gap: 14px;
}

.control-btn {
  width: 28px;
  height: 28px;
  border-radius: 50%;
}

.play-toggle-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: none;
  border-radius: 50%;
  background: var(--el-color-primary);
  color: #ffffff;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(251, 114, 153, 0.35);
  transition: transform 0.15s var(--ease-spring), filter 0.2s;
}

.play-toggle-btn:hover {
  transform: scale(1.06);
}

.play-toggle-btn:active {
  transform: scale(0.96);
}

.timeline-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.time-label {
  font-size: 11px;
  color: var(--text-placeholder);
  font-variant-numeric: tabular-nums;
  width: 34px;
  text-align: center;
}

.slider-wrapper {
  flex: 1;
}

.slider-wrapper :deep(.el-slider__runway) {
  height: 4px;
  margin: 6px 0;
  background-color: var(--bg-hover-strong);
  border-radius: 2px;
}

.slider-wrapper :deep(.el-slider__bar) {
  height: 4px;
  background-color: var(--el-color-primary);
  border-radius: 2px;
}

.slider-wrapper :deep(.el-slider__button) {
  width: 10px;
  height: 10px;
  border: 2px solid var(--el-color-primary);
  background-color: #fff;
}

.dock-right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 14px;
  width: 250px;
  flex: none;
}

.play-mode-toggle {
  font-size: 12px;
  color: var(--text-secondary, #909399);
  padding: 0 8px;
  height: 26px;
  border-radius: 13px;
  border: 1px solid var(--border-line, #dcdfe6);
  background: transparent;
  cursor: pointer;
}

.play-mode-toggle.active {
  color: var(--primary-color, #409eff);
  border-color: var(--primary-color, #409eff);
}

.volume-group {
  display: flex;
  align-items: center;
  gap: 6px;
}

.volume-slider {
  width: 76px;
}

.volume-slider :deep(.el-slider__runway) {
  height: 3px;
  margin: 6px 0;
  background-color: var(--bg-hover-strong);
}

.volume-slider :deep(.el-slider__bar) {
  height: 3px;
  background-color: var(--text-regular);
}

.volume-slider :deep(.el-slider__button) {
  width: 8px;
  height: 8px;
  border: 1px solid var(--text-regular);
}

.playlist-toggle {
  position: relative;
}

.playlist-toggle.active {
  color: var(--el-color-primary);
  background: var(--bg-active);
}

.playlist-badge {
  position: absolute;
  top: 2px;
  right: 2px;
  padding: 0 4px;
  font-size: 9px;
  font-weight: 600;
  border-radius: 6px;
  background: var(--bg-hover-strong);
  color: var(--text-secondary);
}

.playlist-popover {
  position: absolute;
  bottom: calc(var(--player-dock-height) + 10px);
  right: 16px;
  width: 300px;
  max-height: 380px;
  border-radius: 12px;
  border: 1px solid var(--border-line);
  box-shadow: var(--shadow-lg);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.playlist-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  border-bottom: 1px solid var(--border-line);
}

.playlist-header .title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.playlist-header .count {
  font-size: 11px;
  color: var(--text-secondary);
}

.playlist-items {
  margin: 0;
  padding: 6px;
  list-style: none;
  overflow-y: auto;
  max-height: 320px;
}

.playlist-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.15s;
}

.playlist-item:hover {
  background: var(--bg-hover);
}

.playlist-item.playing {
  background: var(--bg-active);
  color: var(--el-color-primary);
}

.playlist-item.playing .name {
  color: var(--el-color-primary);
  font-weight: 500;
}

.item-icon {
  display: flex;
  align-items: center;
  color: var(--text-placeholder);
}

.item-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
}

.item-meta .name {
  font-size: 12px;
  color: var(--text-primary);
}

.item-meta .artist {
  font-size: 10px;
  color: var(--text-secondary);
}

.playlist-item .duration {
  font-size: 11px;
  color: var(--text-placeholder);
}

.drawer-slide-enter-active,
.drawer-slide-leave-active {
  transition: all 0.25s var(--ease-spring);
}

.drawer-slide-enter-from,
.drawer-slide-leave-to {
  opacity: 0;
  transform: translateY(12px) scale(0.97);
}
</style>
