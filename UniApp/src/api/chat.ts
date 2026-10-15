import { API_PATHS } from '@/config';
import { del, get, post, put } from '@/utils/request';
import { downloadFile } from '@/utils/upload';
import { buildMessageQuery } from '@/utils/chat-quote';
import type { PageResult } from '@/api/types';

/** 服务端 ChatSessionTypes：私聊、群聊、聊天室。退群与加成员只对后两者开放。 */
export const CHAT_SESSION_TYPE = {
  private: 'private',
  group: 'group',
  room: 'room',
} as const;

export const CHAT_MEMBER_ROLE = {
  owner: 'owner',
  member: 'member',
} as const;

export const CHAT_SESSION_TYPE_TEXT: Record<string, string> = {
  [CHAT_SESSION_TYPE.private]: '私聊',
  [CHAT_SESSION_TYPE.group]: '群聊',
  [CHAT_SESSION_TYPE.room]: '聊天室',
};

export interface ChatMessage {
  id: string;
  sessionId: string;
  senderId: string;
  /** 会话内单调递增的消息序号，时间线排序与已读游标都以它为准。 */
  sequence: number;
  /** 变更序号：新发消息递增，撤回会改写被撤回那条的值，因此补拉游标只能取它的最大值。 */
  changeSequence: number;
  senderName?: string;
  senderAvatar?: string;
  messageType: string;
  content?: string;
  fileUrl?: string;
  /** 服务端仅语音消息返回正整数秒；非语音类型服务端会强制置空。 */
  durationSeconds?: number;
  replyMessageId?: string;
  /**
   * 引用摘要由服务端 FillMessageUsersAsync 内联，只在被引用消息存在且同会话时下发。
   * replyContent 仅 text 类型有值，其它类型只给 replyMessageType；已撤回时 replyIsRecalled 为 true。
   */
  replySenderName?: string | null;
  replyMessageType?: string | null;
  replyContent?: string | null;
  replyIsRecalled?: boolean;
  /** 由私聊内 AI 自动回复生成；aiModelCode 是这条回复实际用的本地模型路由（general.fast / general.smart）。 */
  isAiGenerated: boolean;
  aiModelCode?: string | null;
  createdAt: string;
}

/** 会话内 AI 自动回复可选的本地模型；available 为 null 表示运行态未给出判定，只有 true 可切换。 */
export interface ChatAiModel {
  code: string;
  remoteModel: string;
  available: boolean | null;
  reason?: string | null;
}

/**
 * GET sessions/{id}/ai 的返回（ChatAiQueue.GetStateAsync）。
 * runtimeEnabled=false 表示服务端总开关关闭；isAi=true 才说明本私聊对面是已启用的 AI 账号。
 * sourceMessageId / replyState / failureCode 只描述最近一条回复任务，失败重试据此定位用户消息。
 */
export interface ChatAiState {
  runtimeEnabled: boolean;
  isAi: boolean;
  botUserId?: string | null;
  modelCode?: string | null;
  models: ChatAiModel[];
  sourceMessageId?: string | null;
  replyState?: string | null;
  failureCode?: string | null;
}

/** GET sessions/{id}/messages/sync 的返回；游标语义见 syncMessages 注释。 */
export interface ChatMessageSyncResult {
  items: ChatMessage[];
  nextSequence: number;
  nextChangeSequence: number;
  hasMore: boolean;
}

export interface ChatSession {
  id: string;
  type: string;
  name?: string;
  avatar?: string;
  ownerId?: string;
  description?: string;
  isPublic: boolean;
  memberCount: number;
  onlineCount: number;
  unreadCount: number;
  /** 服务端按 IsTop 倒序返回会话，客户端不要再自行排序。 */
  isTop: boolean;
  isMuted: boolean;
  lastMessage?: ChatMessage;
}

/** name 是服务端算好的展示名（昵称 / 用户名 / 账号兜底），nickname 是群内昵称。 */
export interface ChatMember {
  userId: string;
  name?: string;
  avatar?: string;
  role: string;
  nickname?: string;
  isOnline: boolean;
  joinedAt: string;
}

export interface ChatRoom {
  id: string;
  name: string;
  avatar?: string;
  description?: string;
  memberCount: number;
  onlineCount: number;
  createdAt: string;
}

export interface CreateChatRoomInput {
  name: string;
  avatar?: string;
  description?: string;
  isPublic?: boolean;
}

export function listSessions(): Promise<ChatSession[]> {
  return get<ChatSession[]>(API_PATHS.chat.sessions);
}

export function createPrivate(userId: string): Promise<string> {
  return post<string>(API_PATHS.chat.private, { userId });
}

export function createGroup(name: string, memberIds: string[]): Promise<string> {
  return post<string>(API_PATHS.chat.groups, { name, memberIds });
}

/** 服务端只返回公开聊天室，按成员数、创建时间倒序，keyword 命中名称。 */
export function listRooms(
  pageIndex: number,
  pageSize: number,
  keyword?: string
): Promise<PageResult<ChatRoom>> {
  return get<PageResult<ChatRoom>>(API_PATHS.chat.rooms, { pageIndex, pageSize, keyword });
}

export function joinRoom(sessionId: string): Promise<void> {
  return post<void>(API_PATHS.chat.roomJoin(sessionId));
}

/** 历史消息筛选：messageType 为服务端小写类型，from/to 为 UTC ISO；空值不拼参数。 */
export interface ChatMessageListFilters {
  messageType?: string;
  from?: string;
  to?: string;
}

/** 服务端固定 CreatedAt desc 返回，没有关键字搜索参数。 */
export function listMessages(
  sessionId: string,
  pageIndex: number,
  pageSize: number,
  filters: ChatMessageListFilters = {}
): Promise<PageResult<ChatMessage>> {
  return get<PageResult<ChatMessage>>(
    API_PATHS.chat.messages(sessionId),
    buildMessageQuery({ pageIndex, pageSize, ...filters })
  );
}

/**
 * 断线补拉：按 changeSequence 升序返回该会话游标之后的变更（新消息 + 被改写的旧消息）。
 * 服务端口径：afterChangeSequence 优先于 afterSequence，两者都不传等于 0；limit 限 1-100，
 * 返回为空时游标原值返回，因此游标只增不减。撤回不产生新行，只能靠这条通道感知。
 */
export function syncMessages(
  sessionId: string,
  afterChangeSequence: number,
  limit = 100
): Promise<ChatMessageSyncResult> {
  return get<ChatMessageSyncResult>(API_PATHS.chat.messageSync(sessionId), {
    afterChangeSequence,
    limit,
  });
}

/**
 * replyMessageId 服务端只校验「存在且同会话」（不校验是否已撤回）；
 * 引用不属于本会话时服务端抛「引用消息不存在。」，由界面按原文提示。
 */
export function sendText(sessionId: string, content: string, replyMessageId?: string): Promise<ChatMessage> {
  return post<ChatMessage>(API_PATHS.chat.messages(sessionId), {
    messageType: 'text',
    content,
    ...(replyMessageId ? { replyMessageId } : {}),
  });
}

/** 图片/文件消息：fileUrl 传 Storage 返回的 contentUrl，服务端解析 fileId 并登记 file_relation；content 仅作展示名。 */
export function sendMedia(
  sessionId: string,
  messageType: 'image' | 'file',
  fileUrl: string,
  content?: string,
  replyMessageId?: string
): Promise<ChatMessage> {
  return post<ChatMessage>(API_PATHS.chat.messages(sessionId), {
    messageType,
    fileUrl,
    content,
    ...(replyMessageId ? { replyMessageId } : {}),
  });
}

/**
 * 语音消息：音频同样先走私有上传拿到 contentUrl，再带 durationSeconds 发送。
 * 服务端要求 voice 的 durationSeconds 必须有值且 > 0（非 voice 会被强制置 null）。
 */
export function sendVoice(
  sessionId: string,
  fileUrl: string,
  durationSeconds: number,
  replyMessageId?: string
): Promise<ChatMessage> {
  return post<ChatMessage>(API_PATHS.chat.messages(sessionId), {
    messageType: 'voice',
    fileUrl,
    durationSeconds,
    ...(replyMessageId ? { replyMessageId } : {}),
  });
}

/**
 * 撤回：成功返回 200 + 撤回后的 ChatMessageDto（messageType=recalled，内容/附件/时长已清空）。
 * 仅发送者本人可撤回、超 2 分钟或消息不存在由服务端判定并抛业务错误；已撤回再调幂等返回当前 DTO。
 */
export function recallMessage(sessionId: string, messageId: string): Promise<ChatMessage> {
  return post<ChatMessage>(API_PATHS.chat.recall(sessionId, messageId));
}

/**
 * 附件走 Chat 的受权代理端点（校验会话成员后回源私有文件），返回平台本地临时路径；
 * 不直连 Storage contentUrl，因为私有附件只有上传者能取，其他成员会 403。
 */
export function downloadAttachment(sessionId: string, messageId: string): Promise<string> {
  return downloadFile(API_PATHS.chat.attachment(sessionId, messageId));
}

export function markRead(sessionId: string, messageId: string): Promise<void> {
  return put<void>(API_PATHS.chat.read(sessionId, messageId));
}

/** 成员按 joinedAt 升序，服务端已经内联展示名与头像，不需要再查用户批量资料。 */
export function listMembers(sessionId: string): Promise<ChatMember[]> {
  return get<ChatMember[]>(API_PATHS.chat.members(sessionId));
}

/** 加成员仅群聊 / 聊天室可用，且要求会话所有者；返回值是真正新增的人数，已在群里的人不计数。 */
export function addMembers(sessionId: string, userIds: string[]): Promise<number> {
  return post<number>(API_PATHS.chat.membersBatch(sessionId), { userIds });
}

/** 移除成员只对所有者开放，且服务端会拒绝移除群主。 */
export function removeMember(sessionId: string, userId: string): Promise<void> {
  return del<void>(API_PATHS.chat.member(sessionId, userId));
}

/** 群内昵称只有本人能改，传空串即清空恢复为账号名；服务端上限 100 字符。 */
export function updateMyNickname(sessionId: string, nickname: string): Promise<void> {
  return put<void>(API_PATHS.chat.myMemberNickname(sessionId), { nickname });
}

/** 所有者不能直接退群，服务端会返回提示，界面按此收敛入口。 */
export function leaveSession(sessionId: string): Promise<void> {
  return post<void>(API_PATHS.chat.leave(sessionId));
}

/** 服务端 ChatSessionSettingsDto：只有置顶与免打扰两项；隐藏不作为状态返回，改设置即恢复。 */
export interface ChatSessionSettings {
  isTop: boolean;
  isMuted: boolean;
}

export function getSettings(sessionId: string): Promise<ChatSessionSettings> {
  return get<ChatSessionSettings>(API_PATHS.chat.sessionSettings(sessionId));
}

/**
 * PUT 成功返回 200 空响应体，置顶与免打扰必须整对提交；
 * 服务端 UpdateSettingsAsync 会顺带把该成员的 isHidden 置回 false（改设置即恢复被隐藏的会话）。
 */
export function updateSettings(sessionId: string, input: ChatSessionSettings): Promise<void> {
  return put<void>(API_PATHS.chat.sessionSettings(sessionId), { ...input });
}

/**
 * 群名 / 群头像：PUT /sessions/{id}，控制器裸 Task 返回 → 成功是 200 空响应体。
 * 服务端只对 type=group 生效且仅群主可改；name trim 后非空且 ≤100。
 * 服务端用整行覆盖：avatar 传空即清空群头像，所以改群名时必须把当前 avatar 一起带上。
 */
export function updateGroupProfile(sessionId: string, name: string, avatar?: string): Promise<void> {
  return put<void>(API_PATHS.chat.session(sessionId), { name, avatar });
}

/** 隐藏会话：DELETE 成功是 200 + ApiResponse（data 为 null）。只置成员行 IsHidden 并清置顶与未读，会话和消息不删，收到新消息会自动取消隐藏。 */
export function hideSession(sessionId: string): Promise<void> {
  return del<void>(API_PATHS.chat.session(sessionId));
}

export function createRoom(input: CreateChatRoomInput): Promise<string> {
  return post<string>(API_PATHS.chat.rooms, { ...input });
}

/**
 * 私聊内 AI 自动回复状态（ChatAiQueue.GetStateAsync）。群聊与未启用 AI 的私聊同样正常返回 isAi=false，
 * 不需要先判会话类型；非会话成员由服务端拒绝，按普通错误处理即可。
 */
export function getAiState(sessionId: string): Promise<ChatAiState> {
  return get<ChatAiState>(API_PATHS.chat.ai(sessionId));
}

/** 切换自动回复所用本地模型：服务端只接受 general.fast / general.smart，成功返回 data 为 null。 */
export function setAiModel(sessionId: string, modelCode: string): Promise<void> {
  return put<void>(API_PATHS.chat.aiModel(sessionId), { modelCode });
}

/** 重试最近一次失败的自动回复：sourceId 必须是 state.sourceMessageId 那条用户消息，其它 id 服务端拒绝。 */
export function retryAiReply(sessionId: string, sourceId: string): Promise<void> {
  return post<void>(API_PATHS.chat.aiRetry(sessionId, sourceId));
}
