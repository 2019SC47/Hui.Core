import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  ChatMemberDto,
  ChatMessageDto,
  ChatMessageSyncDto,
  ChatMessageSyncQuery,
  ChatRoomDto,
  ChatRoomQueryInput,
  ChatSessionDto,
  ChatSessionSettingsDto,
  CreateGroupChatInput,
  CreatePrivateChatInput,
  CreateRoomInput,
  SendChatMessageInput,
  UpdateChatSessionSettingsInput,
  UpdateGroupChatInput,
} from '@/types/chat';

/** 对齐 Core/modules/Chat 用户端 Controller（/api/v1/chat），全部需登录 */

export async function getSessions(): Promise<ChatSessionDto[]> {
  return await http.get<ChatSessionDto[], ChatSessionDto[]>('/v1/chat/sessions');
}

/** 公开聊天室目录，服务端按成员数倒序 */
export async function getRooms(input: ChatRoomQueryInput): Promise<PageResult<ChatRoomDto>> {
  return await http.get<PageResult<ChatRoomDto>, PageResult<ChatRoomDto>>('/v1/chat/rooms', { params: input });
}

export async function createPrivate(userId: string): Promise<string> {
  return await http.post<string, string>('/v1/chat/private', { userId });
}

export async function createGroup(input: CreateGroupChatInput): Promise<string> {
  return await http.post<string, string>('/v1/chat/groups', input);
}

export async function updateGroup(sessionId: string, input: UpdateGroupChatInput): Promise<void> {
  await http.put<void, void>(`/v1/chat/sessions/${sessionId}`, input);
}

export async function createRoom(input: CreateRoomInput): Promise<string> {
  return await http.post<string, string>('/v1/chat/rooms', input);
}

export async function getMembers(sessionId: string): Promise<ChatMemberDto[]> {
  return await http.get<ChatMemberDto[], ChatMemberDto[]>(`/v1/chat/sessions/${sessionId}/members`);
}

export async function addMember(sessionId: string, userId: string): Promise<void> {
  await http.post<void, void>(`/v1/chat/sessions/${sessionId}/members`, { userId });
}

export async function removeMember(sessionId: string, userId: string): Promise<void> {
  await http.delete<void, void>(`/v1/chat/sessions/${sessionId}/members/${userId}`);
}

export async function updateMyNickname(sessionId: string, nickname: string): Promise<void> {
  await http.put<void, void>(`/v1/chat/sessions/${sessionId}/members/me/nickname`, { nickname });
}

export async function getSettings(sessionId: string): Promise<ChatSessionSettingsDto> {
  return await http.get<ChatSessionSettingsDto, ChatSessionSettingsDto>(`/v1/chat/sessions/${sessionId}/settings`);
}

export async function updateSettings(sessionId: string, input: UpdateChatSessionSettingsInput): Promise<void> {
  await http.put<void, void>(`/v1/chat/sessions/${sessionId}/settings`, input);
}

export async function hideSession(sessionId: string): Promise<void> {
  await http.delete<void, void>(`/v1/chat/sessions/${sessionId}`);
}

export async function joinRoom(sessionId: string): Promise<void> {
  await http.post<void, void>(`/v1/chat/rooms/${sessionId}/join`);
}

export async function leaveSession(sessionId: string): Promise<void> {
  await http.post<void, void>(`/v1/chat/sessions/${sessionId}/leave`);
}

/** 服务端按时间倒序分页，pageIndex=1 是最新一页 */
export async function getMessages(sessionId: string, pageIndex: number, pageSize: number): Promise<PageResult<ChatMessageDto>> {
  return await http.get<PageResult<ChatMessageDto>, PageResult<ChatMessageDto>>(
    `/v1/chat/sessions/${sessionId}/messages`,
    { params: { pageIndex, pageSize } },
  );
}

/** 基于序号的增量同步 */
export async function syncMessages(sessionId: string, query: ChatMessageSyncQuery): Promise<ChatMessageSyncDto> {
  return await http.get<ChatMessageSyncDto, ChatMessageSyncDto>(
    `/v1/chat/sessions/${sessionId}/messages/sync`,
    { params: query },
  );
}

export async function sendMessage(sessionId: string, input: SendChatMessageInput): Promise<ChatMessageDto> {
  return await http.post<ChatMessageDto, ChatMessageDto>(`/v1/chat/sessions/${sessionId}/messages`, input);
}

export async function recallMessage(sessionId: string, messageId: string): Promise<ChatMessageDto> {
  return await http.post<ChatMessageDto, ChatMessageDto>(`/v1/chat/sessions/${sessionId}/messages/${messageId}/recall`);
}

export async function downloadAttachment(fileUrl: string): Promise<Blob> {
  const url = fileUrl.startsWith('/api/') ? fileUrl.slice(4) : fileUrl;
  return await http.get<Blob, Blob>(url, { responseType: 'blob' });
}

export async function markRead(sessionId: string, messageId: string): Promise<void> {
  await http.put<void, void>(`/v1/chat/sessions/${sessionId}/read/${messageId}`);
}
