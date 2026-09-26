import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type { ChatMemberDto, ChatMessageDto, ChatRoomDto, ChatSessionDto, ChatSessionSettings } from '@/types/chat';

export async function getSessions(): Promise<ChatSessionDto[]> {
  return await http.get<ChatSessionDto[], ChatSessionDto[]>('/v1/chat/sessions');
}

export async function createPrivate(userId: string): Promise<string> {
  return await http.post<string, string>('/v1/chat/private', { userId });
}

export async function createGroup(name: string, memberIds: string[]): Promise<string> {
  return await http.post<string, string>('/v1/chat/groups', { name, memberIds });
}

export async function getRooms(pageIndex: number, pageSize: number): Promise<PageResult<ChatRoomDto>> {
  return await http.get<PageResult<ChatRoomDto>, PageResult<ChatRoomDto>>('/v1/chat/rooms', {
    params: { pageIndex, pageSize },
  });
}

export async function joinRoom(sessionId: string): Promise<void> {
  await http.post<void, void>(`/v1/chat/rooms/${sessionId}/join`);
}

export async function getMembers(sessionId: string): Promise<ChatMemberDto[]> {
  return await http.get<ChatMemberDto[], ChatMemberDto[]>(`/v1/chat/sessions/${sessionId}/members`);
}

export async function getSettings(sessionId: string): Promise<ChatSessionSettings> {
  return await http.get<ChatSessionSettings, ChatSessionSettings>(`/v1/chat/sessions/${sessionId}/settings`);
}

/** 两个开关一起提交；Core 保存时会连带把 isHidden 复位，改设置等于把会话放回列表 */
export async function updateSettings(sessionId: string, input: ChatSessionSettings): Promise<void> {
  await http.put<void, void>(`/v1/chat/sessions/${sessionId}/settings`, input);
}

/** 只对当前用户的成员关系生效，不退群；对方再发消息会重新出现 */
export async function hideSession(sessionId: string): Promise<void> {
  await http.delete<void, void>(`/v1/chat/sessions/${sessionId}`);
}

export async function getMessages(
  sessionId: string,
  pageIndex: number,
  pageSize: number,
): Promise<PageResult<ChatMessageDto>> {
  return await http.get<PageResult<ChatMessageDto>, PageResult<ChatMessageDto>>(
    `/v1/chat/sessions/${sessionId}/messages`,
    { params: { pageIndex, pageSize } },
  );
}

export async function sendText(sessionId: string, content: string): Promise<ChatMessageDto> {
  return await http.post<ChatMessageDto, ChatMessageDto>(`/v1/chat/sessions/${sessionId}/messages`, {
    messageType: 'text',
    content,
  });
}

export async function sendMedia(
  sessionId: string,
  messageType: 'image' | 'file',
  content: string,
  fileUrl: string,
): Promise<ChatMessageDto> {
  return await http.post<ChatMessageDto, ChatMessageDto>(`/v1/chat/sessions/${sessionId}/messages`, {
    messageType,
    content,
    fileUrl,
  });
}

/** 附件走 Chat 受权代理（会话成员可取）；Storage content 端点对非上传者 403，群聊成员会全挂 */
export async function downloadAttachment(sessionId: string, messageId: string): Promise<Blob> {
  return await http.get<Blob, Blob>(`/v1/chat/sessions/${sessionId}/messages/${messageId}/file`, {
    responseType: 'blob',
  });
}

export async function markRead(sessionId: string, messageId: string): Promise<void> {
  await http.put<void, void>(`/v1/chat/sessions/${sessionId}/read/${messageId}`);
}
