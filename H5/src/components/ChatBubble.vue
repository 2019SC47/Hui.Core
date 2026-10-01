<script setup lang="ts">
import { voiceWaveWidth } from '@/utils/chat';
import type { ChatMessageDto } from '@/types/chat';

defineProps<{
  message: ChatMessageDto;
  mine: boolean;
  showName: boolean;
  name: string;
  avatar: string;
  initial: string;
  imageUrl?: string;
  /** 语音字节经 Chat 受权代理换取临时地址，voiceBusy 表示正在拉取 */
  voiceBusy?: boolean;
  voicePlaying?: boolean;
  /** 仅决定是否展示撤回入口，超时判定交给服务端 */
  canRecall?: boolean;
}>();

defineEmits<{ download: [message: ChatMessageDto]; playVoice: [message: ChatMessageDto]; recall: [message: ChatMessageDto] }>();
</script>

<template>
  <div class="msg" :class="mine ? 'msg--mine' : 'msg--other'">
    <van-image v-if="avatar" class="msg-avatar" round width="32" height="32" fit="cover" :src="avatar" />
    <span v-else class="msg-avatar avatar-fb">{{ initial }}</span>
    <div class="msg-main">
      <span v-if="showName && !mine" class="msg-name">{{ name }}</span>
      <div class="bubble" :class="{ 'bubble--bare': message.messageType === 'image' }">
        <img
          v-if="message.messageType === 'image' && imageUrl"
          class="bubble-image"
          :src="imageUrl"
          :alt="message.content || '图片'"
        />
        <span v-else-if="message.messageType === 'image'">图片加载中…</span>
        <button
          v-else-if="message.messageType === 'voice'"
          type="button"
          class="bubble-voice"
          @click="$emit('playVoice', message)"
        >
          <van-loading v-if="voiceBusy" class="voice-op" size="18" :color="mine ? 'var(--h5-on-cover)' : undefined" />
          <van-icon v-else :name="voicePlaying ? 'pause-circle-o' : 'play-circle-o'" class="voice-op" />
          <span class="voice-wave" :style="{ width: voiceWaveWidth(message.durationSeconds ?? 0) + 'px' }" />
          <span class="voice-seconds">{{ message.durationSeconds ?? 0 }}"</span>
        </button>
        <button v-else-if="message.messageType === 'file'" type="button" class="bubble-file" @click="$emit('download', message)">
          <van-icon name="description" />
          <span class="file-name">{{ message.content || '附件' }}</span>
        </button>
        <span v-else>{{ message.content }}</span>
      </div>
      <button v-if="canRecall" type="button" class="recall-btn" @click="$emit('recall', message)">撤回</button>
    </div>
  </div>
</template>

<style scoped>
/* 老项目结构：消息列两侧各留 44px 通道，32px 头像绝对定位在通道内 */
.msg {
  position: relative;
  display: flex;
  flex-direction: column;
  padding: 12px 44px;
}

.msg-avatar {
  position: absolute;
  top: 12px;
  width: 32px;
  height: 32px;
  font-size: 14px;
}

.msg--other .msg-avatar {
  left: 8px;
}

.msg--mine .msg-avatar {
  right: 8px;
}

.msg-main {
  display: flex;
  flex-direction: column;
  align-self: flex-start;
  max-width: 100%;
  min-width: 0;
}

/* 气泡按内容收缩，短消息不会铺满一行 */
.msg--mine .msg-main {
  align-items: flex-end;
  align-self: flex-end;
}

.msg-name {
  margin: 0 0 2px;
  overflow: hidden;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bubble {
  position: relative;
  max-width: 100%;
  padding: 10px 12px;
  border-radius: var(--h5-radius-card);
  background: var(--h5-card);
  color: var(--h5-text);
  font-size: 15px;
  line-height: 22px;
  word-break: break-word;
}

/* 尾巴对准头像中线，指向说话的人 */
.msg--other .bubble::after {
  content: '';
  position: absolute;
  top: 16px;
  left: -5px;
  border: 5px solid transparent;
  border-right-color: var(--h5-card);
  border-left: 0;
}

.msg--mine .bubble {
  background: var(--h5-primary);
  color: var(--h5-on-cover);
}

.msg--mine .bubble::after {
  content: '';
  position: absolute;
  top: 16px;
  right: -5px;
  border: 5px solid transparent;
  border-left-color: var(--h5-primary);
  border-right: 0;
}

/* 图片消息不带气泡内边距与尾巴 */
.bubble--bare {
  padding: 0;
  overflow: hidden;
  background: transparent;
}

.bubble--bare::after {
  display: none;
}

.bubble-image {
  display: block;
  max-width: 160px;
  max-height: 160px;
  border-radius: var(--h5-radius-card);
  object-fit: cover;
}

.bubble-file {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  max-width: 220px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
}

.file-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 语音气泡：播放态 + 按秒数伸缩的波形条 + 时长，整条可点 */
.bubble-voice {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  min-width: 96px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
}

.voice-op {
  flex: none;
  font-size: 20px;
}

.voice-wave {
  flex: none;
  height: 18px;
  border-radius: 2px;
  background: repeating-linear-gradient(to right, currentColor 0 2px, transparent 2px 5px);
  opacity: 0.55;
}

.voice-seconds {
  font-variant-numeric: tabular-nums;
}

/* 撤回入口：贴在气泡下方的小字，视觉紧凑、热区外扩满足 44px 下限 */
.recall-btn {
  position: relative;
  align-self: flex-end;
  margin-top: 2px;
  padding: 2px 6px;
  border: 0;
  background: transparent;
  color: var(--h5-text-tertiary);
  font-size: 11px;
  line-height: 16px;
}

.recall-btn::after {
  content: '';
  position: absolute;
  inset: -14px -6px;
}

.recall-btn:active {
  color: var(--h5-text-secondary);
}
</style>
