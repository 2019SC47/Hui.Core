import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  ChatMemberDto,
  ChatMessageDto,
  ChatSessionDto,
  SendChatMessageInput,
} from '@/types/chat';

/** 对齐 Core/modules/Chat 用户端 Controller（/api/v1/chat），全部需登录 */

export async function getSessions(): Promise<ChatSessionDto[]> {
  return await http.get<ChatSessionDto[], ChatSessionDto[]>('/v1/chat/sessions');
}

/** 同对用户重复创建时返回已有会话 Id */
export async function createPrivate(userId: string): Promise<string> {
  return await http.post<string, string>('/v1/chat/private', { userId });
}

export async function getMembers(sessionId: string): Promise<ChatMemberDto[]> {
  return await http.get<ChatMemberDto[], ChatMemberDto[]>(`/v1/chat/sessions/${sessionId}/members`);
}

/** 服务端按时间倒序分页，pageIndex=1 是最新一页 */
export async function getMessages(sessionId: string, pageIndex: number, pageSize: number): Promise<PageResult<ChatMessageDto>> {
  return await http.get<PageResult<ChatMessageDto>, PageResult<ChatMessageDto>>(
    `/v1/chat/sessions/${sessionId}/messages`,
    { params: { pageIndex, pageSize } },
  );
}

export async function sendMessage(sessionId: string, input: SendChatMessageInput): Promise<ChatMessageDto> {
  return await http.post<ChatMessageDto, ChatMessageDto>(`/v1/chat/sessions/${sessionId}/messages`, input);
}

export async function markRead(sessionId: string, messageId: string): Promise<void> {
  await http.put<void, void>(`/v1/chat/sessions/${sessionId}/read/${messageId}`);
}
