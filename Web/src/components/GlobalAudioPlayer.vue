<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { Close, Headset, VideoPause, VideoPlay } from '@element-plus/icons-vue';
import { useAudioStore } from '@/stores/audio';

const router = useRouter();
const audio = useAudioStore();

const isDragging = ref(false);
const dragTime = ref(0);

const displayProgress = computed({
  get() {
    if (isDragging.value) return dragTime.value;
    return audio.currentTime;
  },
  set(val: number) {
    dragTime.value = val;
  },
});

function formatTime(secs: number): string {
  if (!secs || Number.isNaN(secs) || secs < 0) return '00:00';
  const total = Math.floor(secs);
  const m = Math.floor(total / 60);
  const s = total % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const rm = m % 60;
    return `${h.toString().padStart(2, '0')}:${rm.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

function onSliderChange(val: number | number[]) {
  const target = Array.isArray(val) ? val[0] : val;
  audio.seek(target);
  isDragging.value = false;
}

function onSliderInput(val: number | number[]) {
  isDragging.value = true;
  dragTime.value = Array.isArray(val) ? val[0] : val;
}

function onVolumeInput(val: number | number[]) {
  const num = Array.isArray(val) ? val[0] : val;
  audio.setVolume(num / 100);
}

function goPodcast() {
  if (audio.podcastId) {
    router.push(`/podcast/${audio.podcastId}`);
  }
}
</script>

<template>
  <transition name="player-slide">
    <div v-if="audio.visible && audio.currentEpisode" class="global-audio-player">
      <!-- 封面与曲目信息 -->
      <div class="player-left" @click="goPodcast">
        <div class="cover-wrapper" :class="{ 'is-spinning': audio.isPlaying }">
          <img
            v-if="audio.podcastCover"
            :src="audio.podcastCover"
            :alt="audio.podcastTitle"
            class="cover-img"
          />
          <div v-else class="cover-placeholder">
            <el-icon :size="16"><Headset /></el-icon>
          </div>
        </div>

        <div class="track-info">
          <span class="track-title ellipsis-1" :title="audio.currentEpisode.title">
            {{ audio.currentEpisode.title }}
          </span>
          <span class="podcast-name ellipsis-1" :title="audio.podcastTitle">
            {{ audio.podcastTitle || '播客声音' }}
          </span>
        </div>
      </div>

      <!-- 控制区与进度条 -->
      <div class="player-center">
        <div class="controls-row">
          <button
            type="button"
            class="play-toggle-btn"
            :title="audio.isPlaying ? '暂停' : '播放'"
            @click="audio.togglePlay"
          >
            <el-icon :size="18">
              <component :is="audio.isPlaying ? VideoPause : VideoPlay" />
            </el-icon>
          </button>
        </div>

        <div v-if="audio.playbackError" class="playback-error">
          <span class="playback-error-text">{{ audio.playbackError }}</span>
          <button type="button" class="retry-btn" @click="audio.retry()">重试</button>
        </div>

        <div v-else class="progress-bar-row">
          <span class="time-label current">{{ formatTime(displayProgress) }}</span>
          <div class="slider-box">
            <el-slider
              v-model="displayProgress"
              :min="0"
              :max="audio.duration || 100"
              :show-tooltip="false"
              size="small"
              @change="onSliderChange"
              @input="onSliderInput"
            />
          </div>
          <span class="time-label total">{{ formatTime(audio.duration) }}</span>
        </div>
      </div>

      <!-- 右侧操作 -->
      <div class="player-right">
        <div class="volume-box">
          <el-popover placement="top" :width="160" trigger="hover">
            <template #reference>
              <button type="button" class="action-icon-btn" title="音量调节">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                  <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
                </svg>
              </button>
            </template>
            <div class="vol-slider-wrap">
              <span class="vol-text">{{ Math.round(audio.volume * 100) }}%</span>
              <el-slider
                :model-value="audio.volume * 100"
                :min="0"
                :max="100"
                size="small"
                @input="onVolumeInput"
              />
            </div>
          </el-popover>
        </div>

        <button
          type="button"
          class="action-icon-btn close-btn"
          title="关闭播放器"
          @click="audio.close"
        >
          <el-icon :size="16"><Close /></el-icon>
        </button>
      </div>
    </div>
  </transition>
</template>

<style scoped>
.global-audio-player {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2000;
  width: min(760px, calc(100vw - 32px));
  height: 68px;
  padding: 0 18px;
  display: flex;
  align-items: center;
  gap: 16px;
  background: rgba(255, 255, 255, 0.88);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid rgba(226, 232, 240, 0.85);
  border-radius: 20px;
  box-shadow: 0 16px 36px rgba(15, 23, 42, 0.12);
  transition: all 0.3s ease;
}

.player-left {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 210px;
  min-width: 0;
  cursor: pointer;
  user-select: none;
}

.cover-wrapper {
  position: relative;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  overflow: hidden;
  flex-shrink: 0;
  background: #1e293b;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.15);
}

.cover-wrapper.is-spinning .cover-img {
  animation: spin-disc 12s linear infinite;
}

.cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 50%;
}

.cover-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #94a3b8;
  background: #0f172a;
}

@keyframes spin-disc {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.track-info {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 2px;
}

.track-title {
  font-size: 13px;
  font-weight: 600;
  color: #0f172a;
  line-height: 1.4;
}

.podcast-name {
  font-size: 11px;
  color: #64748b;
  line-height: 1.2;
}

.player-center {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 14px;
}

.controls-row {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.play-toggle-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: none;
  background: linear-gradient(135deg, #0ea5e9, #2563eb);
  color: #ffffff;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  box-shadow: 0 4px 12px rgba(37, 99, 235, 0.3);
}

.play-toggle-btn:hover {
  transform: scale(1.06);
  box-shadow: 0 6px 16px rgba(37, 99, 235, 0.4);
}

.play-toggle-btn:active {
  transform: scale(0.96);
}

.progress-bar-row {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.playback-error {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
}

.playback-error-text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: 12px;
  color: #dc2626;
}

.retry-btn {
  flex-shrink: 0;
  padding: 4px 14px;
  border: 1px solid #dc2626;
  border-radius: 999px;
  background: transparent;
  color: #dc2626;
  font-size: 12px;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.retry-btn:hover {
  background: rgba(220, 38, 38, 0.08);
}

.slider-box {
  flex: 1;
  min-width: 0;
}

.time-label {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: #64748b;
  min-width: 36px;
  flex-shrink: 0;
}

.time-label.current {
  text-align: right;
}

.time-label.total {
  text-align: left;
}

.player-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.action-icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: #64748b;
  cursor: pointer;
  transition: all 0.15s ease;
}

.action-icon-btn:hover {
  background: rgba(0, 0, 0, 0.05);
  color: #0f172a;
}

.action-icon-btn.close-btn:hover {
  background: rgba(239, 68, 68, 0.1);
  color: #ef4444;
}

.vol-slider-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 4px;
}

.vol-text {
  font-size: 12px;
  color: #64748b;
  text-align: right;
}

.player-slide-enter-active,
.player-slide-leave-active {
  transition: all 0.35s cubic-bezier(0.16, 1, 0.3, 1);
}

.player-slide-enter-from,
.player-slide-leave-to {
  transform: translate(-50%, 80px);
  opacity: 0;
}
</style>
