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
  lastSequence?: number;
  lastChangeSequence?: number;
  isTop?: boolean;
  isMuted?: boolean;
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

/** 公开聊天室目录条目（GET /api/v1/chat/rooms，仅返回 isPublic 的 room） */
export interface ChatRoomDto {
  id: string;
  name: string;
  avatar: string | null;
  description: string | null;
  bizType: string | null;
  bizId: string | null;
  memberCount: number;
  onlineCount: number;
  createdAt: string;
}

export interface ChatRoomQueryInput {
  pageIndex?: number;
  pageSize?: number;
  keyword?: string;
  bizType?: string;
  bizId?: string;
}

export interface ChatMessageDto {
  isAiGenerated?: boolean;
  aiModelCode?: string | null;
  id: string;
  sessionId: string;
  senderId: string;
  sequence?: number;
  changeSequence?: number;
  senderName: string | null;
  senderAvatar: string | null;
  /** text / image / file / system / recall */
  messageType: string;
  content: string | null;
  fileUrl: string | null;
  durationSeconds?: number | null;
  replyMessageId: string | null;
  replySenderName?: string | null;
  replyMessageType?: string | null;
  replyContent?: string | null;
  replyIsRecalled?: boolean;
  createdAt: string;
}

export interface CreatePrivateChatInput {
  userId: string;
}

export interface CreateGroupChatInput {
  name: string;
  avatar?: string | null;
  memberIds: string[];
}

export interface UpdateGroupChatInput {
  name: string;
  avatar?: string | null;
}

export interface CreateRoomInput {
  name: string;
  avatar?: string | null;
  description?: string | null;
  isPublic?: boolean;
  bizType?: string | null;
  bizId?: string | null;
}

export interface SendChatMessageInput {
  messageType: string;
  content?: string | null;
  fileUrl?: string | null;
  replyMessageId?: string | null;
}

export interface ChatSessionSettingsDto {
  isTop: boolean;
  isMuted: boolean;
}

export interface UpdateChatSessionSettingsInput {
  isTop: boolean;
  isMuted: boolean;
}

export interface ChatMessageSyncQuery {
  afterSequence: number;
  afterChangeSequence?: number;
  limit?: number;
}

export interface ChatMessageSyncDto {
  items: ChatMessageDto[];
  nextSequence: number;
  nextChangeSequence: number;
  hasMore: boolean;
}
