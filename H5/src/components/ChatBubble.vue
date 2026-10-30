<script setup lang="ts">
import { voiceWaveWidth } from '@/utils/chat';
import { isQuotable } from '@/utils/chatQuote';
import type { ChatMessageDto } from '@/types/chat';

const props = defineProps<{
  message: ChatMessageDto;
  mine: boolean;
  showName: boolean;
  name: string;
  avatar: string;
  initial: string;
  imageUrl?: string;
  /** 图片字节取回失败且本轮自动重试用尽：气泡给出可点击重试，不能一直显示加载中 */
  imageFailed?: boolean;
  /** 语音字节经 Chat 受权代理换取临时地址，voiceBusy 表示正在拉取 */
  voiceBusy?: boolean;
  voicePlaying?: boolean;
  /** 仅决定是否展示撤回入口，超时判定交给服务端 */
  canRecall?: boolean;
  /** 带 replyMessageId 时引用条必出现；文本由页面按已加载集合算好传入，组件不判命中与否 */
  quoteText?: string;
}>();

const emit = defineEmits<{
  download: [message: ChatMessageDto];
  playVoice: [message: ChatMessageDto];
  retryImage: [message: ChatMessageDto];
  recall: [message: ChatMessageDto];
  quote: [message: ChatMessageDto];
}>();

/** 长按 500ms 进引用；触摸移动或提前松手都取消，避免与滚动、点击播放冲突 */
const LONG_PRESS_MS = 500;
let pressTimer: number | undefined;
let justLongPressed = false;

function cancelPress() {
  if (pressTimer !== undefined) {
    clearTimeout(pressTimer);
    pressTimer = undefined;
  }
}

function onPressStart() {
  cancelPress();
  // 已撤回与系统消息没有可引用的正文，长按不做引用、也不屏蔽后续点击
  if (!isQuotable(props.message)) {
    return;
  }
  pressTimer = window.setTimeout(() => {
    pressTimer = undefined;
    justLongPressed = true;
    // 长按后的 touchend 仍会补一个 click，短暂屏蔽窗口内先让位给引用动作
    window.setTimeout(() => {
      justLongPressed = false;
    }, 400);
    emit('quote', props.message);
  }, LONG_PRESS_MS);
}

function guardClick(event: MouseEvent) {
  if (justLongPressed) {
    event.stopPropagation();
    event.preventDefault();
  }
}

function onContextMenu(event: MouseEvent) {
  event.preventDefault();
  if (isQuotable(props.message)) {
    emit('quote', props.message);
  }
}
</script>

<template>
  <div class="msg" :class="mine ? 'msg--mine' : 'msg--other'">
    <van-image v-if="avatar" class="msg-avatar" round width="32" height="32" fit="cover" :src="avatar" />
    <span v-else class="msg-avatar avatar-fb">{{ initial }}</span>
    <div class="msg-main">
      <span v-if="showName && !mine" class="msg-name">{{ name }}</span>
      <!-- AI 标识用文字标签而非仅配色，明暗与色盲场景都能读出；模型码只做辅助，不参与识别 -->
      <span v-if="message.isAiGenerated" class="ai-tag">
        AI 生成
        <span v-if="message.aiModelCode" class="ai-tag-model">{{ message.aiModelCode }}</span>
      </span>
      <div v-if="quoteText" class="quote-bar">
        <van-icon name="share-o" class="quote-bar-icon" />
        <span class="quote-bar-text">{{ quoteText }}</span>
      </div>
      <div
        class="bubble"
        :class="{ 'bubble--bare': message.messageType === 'image' }"
        @touchstart="onPressStart"
        @touchend="cancelPress"
        @touchmove="cancelPress"
        @contextmenu="onContextMenu"
      >
        <img
          v-if="message.messageType === 'image' && imageUrl"
          class="bubble-image"
          :src="imageUrl"
          :alt="message.content || '图片'"
        />
        <button
          v-else-if="message.messageType === 'image' && imageFailed"
          type="button"
          class="bubble-pending bubble-retry"
          @click.capture="guardClick"
          @click="$emit('retryImage', message)"
        >
          <van-icon name="replay" />
          图片加载失败，点击重试
        </button>
        <span v-else-if="message.messageType === 'image'" class="bubble-pending">
          <van-icon name="photo-o" />
          图片加载中…
        </span>
        <button
          v-else-if="message.messageType === 'voice'"
          type="button"
          class="bubble-voice"
          @click.capture="guardClick"
          @click="$emit('playVoice', message)"
        >
          <van-loading v-if="voiceBusy" class="voice-op" size="18" :color="mine ? 'var(--h5-on-cover)' : undefined" />
          <van-icon v-else :name="voicePlaying ? 'pause-circle-o' : 'play-circle-o'" class="voice-op" />
          <span class="voice-wave" :style="{ width: voiceWaveWidth(message.durationSeconds ?? 0) + 'px' }" />
          <span class="voice-seconds">{{ message.durationSeconds ?? 0 }}"</span>
        </button>
        <button
          v-else-if="message.messageType === 'file'"
          type="button"
          class="bubble-file"
          @click.capture="guardClick"
          @click="$emit('download', message)"
        >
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
  padding: var(--h5-gap-md) 44px;
}

.msg-avatar {
  position: absolute;
  top: var(--h5-gap-md);
  width: 32px;
  height: 32px;
  font-size: 14px;
}

.msg--other .msg-avatar {
  left: var(--h5-gap-sm);
}

.msg--mine .msg-avatar {
  right: var(--h5-gap-sm);
}

.msg-main {
  display: flex;
  flex-direction: column;
  align-self: flex-start;
  /* 气泡最宽约 78%，长文不铺满整行（20-规范未与用户裁决冲突的可用性条款） */
  max-width: 78%;
  min-width: 0;
}

/* 自己的消息整体右靠，短消息按内容收缩 */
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

.ai-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  align-self: flex-start;
  margin-bottom: 2px;
  padding: 0 6px;
  border: 1px solid var(--h5-primary);
  border-radius: var(--h5-radius-chip);
  color: var(--h5-primary);
  font-size: 11px;
  line-height: 16px;
}

.msg--mine .ai-tag {
  align-self: flex-end;
}

.ai-tag-model {
  color: var(--h5-text-tertiary);
  font-variant-numeric: tabular-nums;
}

.bubble {
  position: relative;
  max-width: 100%;
  padding: var(--h5-gap-sm) var(--h5-gap-md);
  border-radius: var(--h5-radius-card);
  background: var(--h5-card);
  color: var(--h5-text);
  font-size: 15px;
  line-height: 22px;
  word-break: break-word;
}

/* 引用条：贴在气泡上方的小卡片，左侧竖线 + 固定图标共同标示引用来源，
   不靠颜色区分；被引用消息已撤回时这里只有「撤回了一条消息」，不显示原文。
   消息流底色是 --h5-bg，浅一档的 --h5-fill 几乎看不出边界，因此补一条 hairline 描边 */
.quote-bar {
  display: flex;
  align-items: flex-start;
  gap: var(--h5-gap-xs);
  max-width: 240px;
  margin-bottom: var(--h5-gap-xs);
  padding: 4px var(--h5-gap-sm);
  border: 1px solid var(--h5-border);
  border-left: 2px solid var(--h5-primary);
  border-radius: var(--h5-radius-chip);
  background: var(--h5-fill);
  color: var(--h5-text-secondary);
  font-size: 12px;
  line-height: 16px;
}

.msg--mine .quote-bar {
  border-left: 1px solid var(--h5-border);
  border-right: 2px solid var(--h5-primary);
  flex-direction: row-reverse;
  text-align: right;
}

.quote-bar-icon {
  flex: none;
  margin-top: 1px;
  color: var(--h5-primary);
  font-size: 13px;
  line-height: 16px;
}

.quote-bar-text {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  min-width: 0;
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

/* 图片消息不带气泡内边距与尾巴，圆角走局部图片档位 */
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
  border-radius: var(--h5-radius-btn);
  object-fit: cover;
}

/* 图片地址要等 Chat 受权代理换回 blob：取回前留同色占位（图标 + 文字，不靠颜色表意），
   不降透明度，否则白字压在品牌粉气泡上会糊成一片 */
.bubble-pending {
  display: inline-flex;
  align-items: center;
  gap: var(--h5-gap-xs);
  min-width: 120px;
  color: inherit;
}

.bubble-pending .van-icon {
  font-size: 16px;
}

/* 重试态是可点击按钮：吃掉浏览器默认按钮外观，保留气泡继承色 */
button.bubble-pending {
  padding: 0;
  border: 0;
  background: transparent;
  font: inherit;
  text-align: left;
}

.bubble-retry {
  color: inherit;
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 2px;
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

.bubble-file .van-icon {
  flex: none;
  font-size: 18px;
}

.file-name {
  min-width: 0;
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

/* 撤回入口：贴在气泡下方的小字（12px 辅助文字档），视觉紧凑、热区外扩满足 44px 下限 */
.recall-btn {
  position: relative;
  align-self: flex-end;
  margin-top: 2px;
  padding: 2px 6px;
  border: 0;
  background: transparent;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 16px;
}

.recall-btn::after {
  content: '';
  position: absolute;
  inset: -14px -6px;
}

.recall-btn:active {
  color: var(--h5-danger);
}
</style>
