import { API_PATHS } from '@/config';
import { del, get, post, put } from '@/utils/request';
import { downloadFile } from '@/utils/upload';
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
  description?: string;
  isPublic: boolean;
  memberCount: number;
  onlineCount: number;
  unreadCount: number;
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

export function listMessages(sessionId: string, pageIndex: number, pageSize: number): Promise<PageResult<ChatMessage>> {
  return get<PageResult<ChatMessage>>(API_PATHS.chat.messages(sessionId), { pageIndex, pageSize });
}

export function sendText(sessionId: string, content: string): Promise<ChatMessage> {
  return post<ChatMessage>(API_PATHS.chat.messages(sessionId), { messageType: 'text', content });
}

/** 图片/文件消息：fileUrl 传 Storage 返回的 contentUrl，服务端解析 fileId 并登记 file_relation；content 仅作展示名。 */
export function sendMedia(
  sessionId: string,
  messageType: 'image' | 'file',
  fileUrl: string,
  content?: string
): Promise<ChatMessage> {
  return post<ChatMessage>(API_PATHS.chat.messages(sessionId), { messageType, fileUrl, content });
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

export function createRoom(input: CreateChatRoomInput): Promise<string> {
  return post<string>(API_PATHS.chat.rooms, { ...input });
}
