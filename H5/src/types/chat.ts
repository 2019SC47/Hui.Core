export interface ChatMessageDto {
  id: string;
  sessionId: string;
  senderId: string;
  senderName?: string | null;
  senderAvatar?: string | null;
  /** text / image / file / voice，撤回后服务端改写为 recalled；system 由服务端写入 */
  messageType: string;
  content?: string | null;
  fileUrl?: string | null;
  /** 只有语音消息有值，撤回时与其它正文一起被清空 */
  durationSeconds?: number | null;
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
  isTop: boolean;
  isMuted: boolean;
  lastMessage?: ChatMessageDto | null;
}

/** GET / PUT settings 请求与响应同形；PUT 成功时 Core 会连带把 isHidden 复位 */
export interface ChatSessionSettings {
  isTop: boolean;
  isMuted: boolean;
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
