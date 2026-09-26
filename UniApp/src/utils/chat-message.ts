import type { ChatMessage } from '@/api/chat';

/** 服务端撤回时限（分钟），与 ChatLimits.MessageRecallMinutes 对齐，仅用于文案，不做本地硬拦截。 */
export const RECALL_WINDOW_MINUTES = 2;

export const CHAT_MESSAGE_TYPE = {
  text: 'text',
  image: 'image',
  file: 'file',
  voice: 'voice',
  recalled: 'recalled',
  system: 'system',
} as const;

/**
 * 录音毫秒折算成服务端要求的 durationSeconds：向下无意义，统一四舍五入并保证 ≥1，
 * 避免极短录音取整成 0 被服务端「语音消息必须提供有效时长。」拒绝。
 */
export function toDurationSeconds(ms: number): number {
  if (!Number.isFinite(ms) || ms <= 0) {
    return 1;
  }

  return Math.max(1, Math.round(ms / 1000));
}

/**
 * 撤回入口是否出现：只按「本人发送且尚未被撤回」判定。
 * 2 分钟时限不在此拦截——本地时钟与服务端可能不一致，最终判定交给服务端，
 * 超时时服务端返回「消息发送超过 2 分钟，不能撤回。」由界面按错误文案提示。
 */
export function canRecall(message: ChatMessage, userId: string): boolean {
  return message.senderId === userId && message.messageType !== CHAT_MESSAGE_TYPE.recalled;
}

/** 会话列表摘要与撤回态气泡共用一套文案映射，保证「已撤回」在两处措辞一致。 */
export function messagePreviewText(message: ChatMessage): string {
  switch (message.messageType) {
    case CHAT_MESSAGE_TYPE.recalled:
      return '[消息已撤回]';
    case CHAT_MESSAGE_TYPE.image:
      return '[图片]';
    case CHAT_MESSAGE_TYPE.file:
      return message.content || '[文件]';
    case CHAT_MESSAGE_TYPE.voice:
      return '[语音]';
    default:
      return message.content || '';
  }
}

/** 校验结果：返回空串表示通过，否则是与服务端一致的提示文案。 */
export function validateGroupProfile(name: string, avatar?: string): string {
  const trimmedName = name.trim();
  if (!trimmedName) {
    return '群名称不能为空。';
  }
  if (trimmedName.length > 100) {
    return '群名称最多 100 个字符。';
  }
  if (avatar && avatar.trim().length > 500) {
    return '群头像地址最多 500 个字符。';
  }

  return '';
}
