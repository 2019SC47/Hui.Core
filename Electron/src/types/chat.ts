/** 与 Core/modules/Chat 用户端 DTO 一一对应（docs/Chat接口对接.md） */

export interface ChatSessionDto {
  id: string;
  /** private=私聊 group=群聊 room=聊天室 */
  type: string;
  name: string | null;
  avatar: string | null;
  ownerId: string | null;
  description: string | null;
  isPublic: boolean;
  bizType: string | null;
  bizId: string | null;
  memberCount: number;
  onlineCount: number;
  unreadCount: number;
  isTop: boolean;
  isMuted: boolean;
  lastMessage: ChatMessageDto | null;
}

export interface ChatMemberDto {
  userId: string;
  name: string | null;
  avatar: string | null;
  /** owner / member */
  role: string;
  nickname: string | null;
  isOnline: boolean;
  joinedAt: string;
}

export interface ChatMessageDto {
  id: string;
  sessionId: string;
  senderId: string;
  senderName: string | null;
  senderAvatar: string | null;
  /** text / image / file / system */
  messageType: string;
  content: string | null;
  fileUrl: string | null;
  replyMessageId: string | null;
  isAiGenerated?: boolean;
  aiModelCode?: string | null;
  createdAt: string;
  /** 时间线排序序号，服务端单调递增，历史分页与补拉均按它排序 */
  sequence: number;
  /** 变更序号：撤回等改写只抬高它、不改 sequence，断线补拉游标必须用它才不会漏撤回 */
  changeSequence: number;
}

/** 增量同步结果，对齐 Core ChatMessageSyncResult */
export interface ChatMessageSyncResult {
  items: ChatMessageDto[];
  nextSequence: number;
  nextChangeSequence: number;
  hasMore: boolean;
}

export interface SendChatMessageInput {
  messageType: string;
  content?: string | null;
  fileUrl?: string | null;
  replyMessageId?: string | null;
}

export interface ChatRoomQuery {
  pageIndex?: number;
  pageSize?: number;
  keyword?: string;
}

export interface ChatRoomDto {
  id: string;
  name: string;
  avatar: string | null;
  description: string | null;
  memberCount: number;
  onlineCount: number;
  createdAt: string;
}

export interface CreateRoomInput {
  name: string;
  description?: string | null;
  isPublic?: boolean;
}

export interface CreateGroupChatInput {
  name: string;
  memberIds: string[];
}

export interface UpdateChatSessionSettingsInput {
  isTop: boolean;
  isMuted: boolean;
}

export interface ChatSessionSettingsDto {
  isTop: boolean;
  isMuted: boolean;
}

/** 群聊改名（仅群主，Core 校验） */
export interface UpdateGroupChatInput {
  name: string;
  avatar?: string | null;
}

/** 我的群昵称，置空清除 */
export interface UpdateChatMemberNicknameInput {
  nickname?: string | null;
}

export interface ChatAiModelDto {
  code: string;
  remoteModel: string;
  available?: boolean | null;
  reason?: string | null;
}

export interface ChatAiStateDto {
  runtimeEnabled: boolean;
  isAi: boolean;
  botUserId: string | null;
  modelCode: string | null;
  models: ChatAiModelDto[];
  sourceMessageId: string | null;
  replyState: string | null;
  failureCode: string | null;
}

export interface SetChatAiModelInput {
  modelCode: string;
}

