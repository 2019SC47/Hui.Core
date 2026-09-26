import type { ChatMessageDto, ChatSessionDto } from '@/types/chat';

/**
 * 与 Core 保持一致的 Chat 常量与纯逻辑。数值来源：
 * - 撤回窗口 `ChatLimits.MessageRecallMinutes = 2`（Domain.Shared/ChatMessageTypes.cs:15）
 * - 群名 / 群头像校验 `ChatService.UpdateGroupAsync`（ChatService.cs:198-211）
 * - 语音必须有正整数秒 `ChatService.ValidateMessage`（ChatService.cs:847）
 */

/** 本地只用来决定「要不要给出撤回入口」，超时的最终判定交给服务端文案，避免设备时钟偏差造成两套行为 */
export const RECALL_WINDOW_MS = 2 * 60 * 1000;

/** 客户端录音上限：Core 不限制语音时长，移动端按聊天习惯截断，避免录出体积失控的私有附件 */
export const MAX_VOICE_SECONDS = 60;

export const GROUP_NAME_MAX = 100;

export const GROUP_AVATAR_MAX = 500;

/** 语音附件的容器候选：MediaRecorder 没有跨浏览器默认值，按顺序取第一个被支持的能力 */
export const VOICE_MIME_CANDIDATES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];

/** 会话列表的最后消息摘要：撤回与语音没有可读正文，缺正文时按类型折算 */
const PREVIEW_BY_TYPE: Record<string, string> = {
  recalled: '撤回了一条消息',
  voice: '语音消息',
  image: '图片',
  file: '文件',
};

/**
 * 录音毫秒 → 提交给 Core 的秒数：向下取整，不足 1 秒返回 0。
 * 选「返回 0 由调用方拒绝发送」而不是「补成 1 秒」：服务端要求 durationSeconds > 0 且气泡要显示这个时长，
 * 把 0.3 秒的误触伪装成 1 秒语音，会让发送方和接收方都看到与实际录音不符的时长。
 */
export function voiceSeconds(elapsedMs: number): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) {
    return 0;
  }
  return Math.floor(elapsedMs / 1000);
}

/**
 * 从候选里挑浏览器真正支持的 MIME，全不命中返回空串让 MediaRecorder 用自身默认值。
 * 把能力探测做成入参，是为了让这个选择顺序能脱离浏览器直接验证。
 * 选中的类型会写进 File.type → Storage 记录 ContentType → Chat 附件代理原样回吐，因此它决定对端能否播放。
 */
export function pickVoiceMime(isSupported: (mime: string) => boolean): string {
  return VOICE_MIME_CANDIDATES.find((mime) => isSupported(mime)) ?? '';
}

/** 文件名后缀要跟实际容器一致：Storage 按原始文件名入库扩展名，播错格式比时长偏差更难排查 */
export function voiceFileName(mime: string, timestamp: number): string {
  return `voice-${timestamp}.${mime.includes('mp4') ? 'm4a' : 'webm'}`;
}

/** 语音时长用文件名，气泡里的波形条长度按秒数线性增长暗示录音长短 */
export function voiceWaveWidth(seconds: number): number {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return Math.min(20 + total * 8, 160);
}

/** 撤回入口是否出现：只有本人发送、未被撤回且本地估算仍在窗口内的消息才有 */
export function canRecall(message: ChatMessageDto, currentUserId: string, nowMs: number): boolean {
  if (!currentUserId || message.senderId !== currentUserId) {
    return false;
  }
  if (message.messageType === 'recalled') {
    return false;
  }
  // createdAt 来自 timestamptz，序列化带 Z；解析失败得到 NaN，比较结果为 false，不额外堆判空
  return nowMs - new Date(message.createdAt).getTime() < RECALL_WINDOW_MS;
}

/** 撤回后的行内文案：自己的用「你」，他人的点名是谁 */
export function recallText(senderName: string, mine: boolean): string {
  return mine ? '你撤回了一条消息' : `${senderName || '对方'} 撤回了一条消息`;
}

export function messagePreview(message: ChatMessageDto | null | undefined): string {
  if (!message) {
    return '';
  }
  // 服务端撤回时已把正文清空，这里仍优先按类型给文案，兼容其它客户端留下的残留字段
  if (message.messageType === 'recalled') {
    return PREVIEW_BY_TYPE.recalled;
  }
  return message.content || PREVIEW_BY_TYPE[message.messageType] || '';
}

/**
 * 群主能否修改群名称与头像。判定口径与 Core 完全一致：
 * `ChatService.UpdateGroupAsync` 先要求 `Type == group`，再由 `EnsureOwnerAsync` 比对 `session.OwnerId`（ChatService.cs:812）。
 * 选 `ownerId` 而不是 `members` 里的 `role === 'owner'`，是因为前者已随 `GET sessions` 返回，不需要为入口多打一次请求；
 * 两者同源同值（建群时创建者的 OwnerId 与成员 Role 一起写入，且本项目没有转移所有者的接口）。
 */
export function canEditGroupInfo(
  session: Pick<ChatSessionDto, 'type' | 'ownerId'> | null | undefined,
  currentUserId: string,
): boolean {
  return !!session && session.type === 'group' && !!currentUserId && session.ownerId === currentUserId;
}

/**
 * 返回可直接提示的错误文案，空串表示通过。
 * 文案与 Core 的 UserFriendlyException 保持一致，客户端提前拦住和后端拒绝掉用户看到同一句话。
 */
export function groupInfoError(name: string, avatar?: string | null): string {
  const trimmedName = name.trim();
  if (!trimmedName) {
    return '群名称不能为空。';
  }
  if (trimmedName.length > GROUP_NAME_MAX) {
    return `群名称最多 ${GROUP_NAME_MAX} 个字符。`;
  }
  const trimmedAvatar = (avatar ?? '').trim();
  if (trimmedAvatar.length > GROUP_AVATAR_MAX) {
    return `群头像地址最多 ${GROUP_AVATAR_MAX} 个字符。`;
  }
  return '';
}
