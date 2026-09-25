import { API_PATHS } from '@/config';
import { get, post, put } from '@/utils/request';
import type { PageResult } from '@/api/types';

export interface ChatMessage {
  id: string;
  sessionId: string;
  senderId: string;
  senderName?: string;
  senderAvatar?: string;
  messageType: string;
  content?: string;
  fileUrl?: string;
  replyMessageId?: string;
  createdAt: string;
}

export interface ChatSession {
  id: string;
  type: string;
  name?: string;
  avatar?: string;
  ownerId?: string;
  memberCount: number;
  onlineCount: number;
  unreadCount: number;
  lastMessage?: ChatMessage;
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

export function listSessions(): Promise<ChatSession[]> {
  return get<ChatSession[]>(API_PATHS.chat.sessions);
}

export function createPrivate(userId: string): Promise<string> {
  return post<string>(API_PATHS.chat.private, { userId });
}

export function createGroup(name: string, memberIds: string[]): Promise<string> {
  return post<string>(API_PATHS.chat.groups, { name, memberIds });
}

export function listRooms(pageIndex: number, pageSize: number): Promise<PageResult<ChatRoom>> {
  return get<PageResult<ChatRoom>>(API_PATHS.chat.rooms, { pageIndex, pageSize });
}

export function joinRoom(sessionId: string): Promise<void> {
  return post<void>(API_PATHS.chat.roomJoin(sessionId));
}

export function listMessages(sessionId: string, pageIndex: number, pageSize: number): Promise<PageResult<ChatMessage>> {
  return get<PageResult<ChatMessage>>(API_PATHS.chat.messages(sessionId), { pageIndex, pageSize });
}

export function sendText(sessionId: string, content: string): Promise<ChatMessage> {
  return post<ChatMessage>(API_PATHS.chat.messages(sessionId), { messageType: 'text', content });
}

export function markRead(sessionId: string, messageId: string): Promise<void> {
  return put<void>(API_PATHS.chat.read(sessionId, messageId));
}
