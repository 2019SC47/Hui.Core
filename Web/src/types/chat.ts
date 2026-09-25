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
