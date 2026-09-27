import type { ChatMemberDto, ChatMessageDto, ChatSessionDto } from '@/types/chat';

/**
 * 与 Core 保持一致的 Chat 常量与纯逻辑。数值来源：
 * - 撤回窗口 `ChatLimits.MessageRecallMinutes = 2`（Domain.Shared/ChatMessageTypes.cs:15）
 * - 群名 / 群头像校验 `ChatService.UpdateGroupAsync`（ChatService.cs:198-211）
 * - 语音必须有正整数秒 `ChatService.ValidateMessage`（ChatService.cs:847）
 * - 群昵称上限与空白归一 `ChatService.UpdateMyNicknameAsync`（ChatService.cs:409-424）
 * - 群规模上限 200 人 `ChatService.AddMembersAsync`（ChatService.cs:328-331）
 */

/** 本地只用来决定「要不要给出撤回入口」，超时的最终判定交给服务端文案，避免设备时钟偏差造成两套行为 */
export const RECALL_WINDOW_MS = 2 * 60 * 1000;

/** 客户端录音上限：Core 不限制语音时长，移动端按聊天习惯截断，避免录出体积失控的私有附件 */
export const MAX_VOICE_SECONDS = 60;

export const GROUP_NAME_MAX = 100;

export const GROUP_AVATAR_MAX = 500;

/** Core 对群昵称的硬上限（ChatService.cs:412），文案与服务端逐字一致 */
export const GROUP_NICKNAME_MAX = 100;

/** AddMembersAsync 的规模上限（ChatService.cs:328），客户端只用来提示剩余名额，最终判定仍在服务端 */
export const GROUP_MEMBER_LIMIT = 200;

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

/**
 * 能否管理成员（邀请 / 移除）。口径来自 Core：`AddMembersAsync` / `RemoveMemberAsync`
 * 只排除 `Type == private`，再走 `EnsureOwnerAsync` 比对 OwnerId（ChatService.cs:320-324、377-381）。
 * 因此聊天室的所有者同样可管理，判定不能写成 `type === 'group'`。
 */
export function canManageMembers(
  session: Pick<ChatSessionDto, 'type' | 'ownerId'> | null | undefined,
  currentUserId: string,
): boolean {
  return !!session && session.type !== 'private' && !!currentUserId && session.ownerId === currentUserId;
}

/**
 * 某成员能否被当前用户移出。群主本人不进移除入口：Core 直接拒绝「不能移除群主/聊天室创建人。」
 * （ChatService.cs:382-385），入口提前收敛比让用户吃到一次失败请求好。
 * `role === 'owner'` 与 `userId === ownerId` 两个条件都保留，兼容服务端写入成员角色的历史差异。
 */
export function canRemoveMember(
  member: Pick<ChatMemberDto, 'userId' | 'role'>,
  session: Pick<ChatSessionDto, 'ownerId'> | null | undefined,
  manageable: boolean,
): boolean {
  if (!manageable) {
    return false;
  }
  return member.role !== 'owner' && member.userId !== session?.ownerId;
}

/**
 * 退出入口是否出现：私聊不支持退出，所有者必须先转移所有者，而 Core 没有转移所有者的端点，
 * 所以群主不给退群入口（ChatService.cs:696-703），也不伪造「转让群主」按钮。
 */
export function canLeaveSession(
  session: Pick<ChatSessionDto, 'type' | 'ownerId'> | null | undefined,
  currentUserId: string,
): boolean {
  return !!session && session.type !== 'private' && !!currentUserId && session.ownerId !== currentUserId;
}

/** 群昵称校验：只对齐 Core 的长度规则，空串合法（服务端把空白归一成 null 即清除昵称） */
export function groupNicknameError(nickname: string): string {
  return nickname.trim().length > GROUP_NICKNAME_MAX ? `群昵称最多 ${GROUP_NICKNAME_MAX} 个字符。` : '';
}

/**
 * 待邀请的联系人集合：去掉已经在群里的和自己。
 * 服务端也会做同样的过滤（ChatService.cs:326、342-347），这里先过滤是为了列表不出现必然无效的候选，
 * 而不是让用户勾完再收到「新增 0 人」。
 */
export function inviteCandidates<T extends { userId: string }>(
  friends: readonly T[],
  memberUserIds: readonly string[],
  currentUserId: string,
): T[] {
  const inside = new Set(memberUserIds);
  return friends.filter((friend) => friend.userId !== currentUserId && !inside.has(friend.userId));
}

/**
 * 邀请结果文案：接口返回的是实际新增人数，已在群里的人不计数，
 * 所以不能写成「已邀请 N 人」以外的成功保证，0 人要说清楚是没加进去而不是请求失败。
 */
export function inviteResultText(added: number, selected: number): string {
  if (added <= 0) {
    return '所选联系人已在群内，未新增成员';
  }
  return added === selected ? `已邀请 ${added} 人加入` : `已邀请 ${added} 人加入，${selected - added} 人已在群内`;
}

/** 成员写操作后的统一提示：踢人/退群等成功文案集中在这里，视图只决定何时调用 */
export function removedMemberText(name: string): string {
  return `${name || '该成员'} 已移出群聊`;
}
