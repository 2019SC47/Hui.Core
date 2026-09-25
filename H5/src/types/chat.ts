export interface ChatMessageDto {
  id: string;
  sessionId: string;
  senderId: string;
  senderName?: string | null;
  senderAvatar?: string | null;
  messageType: string;
  content?: string | null;
  fileUrl?: string | null;
  replyMessageId?: string | null;
  createdAt: string;
}

export interface ChatSessionDto {
  id: string;
  type: string;
  name?: string | null;
  avatar?: string | null;
  ownerId?: string | null;
  description?: string | null;
  isPublic: boolean;
  bizType?: string | null;
  bizId?: string | null;
  memberCount: number;
  onlineCount: number;
  unreadCount: number;
  lastMessage?: ChatMessageDto | null;
}

export interface ChatMemberDto {
  userId: string;
  name?: string | null;
  avatar?: string | null;
  role: string;
  nickname?: string | null;
  isOnline: boolean;
  joinedAt: string;
}

export interface ChatRoomDto {
  id: string;
  name: string;
  avatar?: string | null;
  description?: string | null;
  bizType?: string | null;
  bizId?: string | null;
  memberCount: number;
  onlineCount: number;
  createdAt: string;
}
