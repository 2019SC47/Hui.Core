import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  ChatMemberDto,
  ChatMessageDto,
  ChatRoomDto,
  ChatRoomQuery,
  ChatSessionDto,
  ChatSessionSettingsDto,
  ChatAiStateDto,
  ChatMessageSyncResult,
  CreateGroupChatInput,
  CreateRoomInput,
  SendChatMessageInput,
  SetChatAiModelInput,
  UpdateChatMemberNicknameInput,
  UpdateChatSessionSettingsInput,
  UpdateGroupChatInput,
} from '@/types/chat';

/** 对齐 Core/modules/Chat 用户端 Controller（/api/v1/chat），全部需登录 */

export async function getSessions(): Promise<ChatSessionDto[]> {
  return await http.get<ChatSessionDto[], ChatSessionDto[]>('/v1/chat/sessions');
}

/** 群聊改名/改头像，Core 仅群主可操作 */
export async function updateGroup(sessionId: string, input: UpdateGroupChatInput): Promise<void> {
  await http.put<UpdateGroupChatInput, void>(`/v1/chat/sessions/${sessionId}`, input);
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

/**
 * 断线补拉：服务端按 ChangeSequence > afterChangeSequence 升序返回，limit 必须在 1-100（ChatService.SyncMessagesAsync）。
 * 只传 afterChangeSequence：撤回是改写同一条并抬高 ChangeSequence，靠 sequence 判重则看不到，会漏撤回。
 */
export async function syncMessages(
  sessionId: string,
  afterChangeSequence: number,
  limit: number,
): Promise<ChatMessageSyncResult> {
  return await http.get<ChatMessageSyncResult, ChatMessageSyncResult>(
    `/v1/chat/sessions/${sessionId}/messages/sync`,
    { params: { afterChangeSequence, limit } },
  );
}

export async function markRead(sessionId: string, messageId: string): Promise<void> {
  await http.put<void, void>(`/v1/chat/sessions/${sessionId}/read/${messageId}`);
}

/** 公开聊天室目录，keyword 匹配名称 */
export async function getRooms(query: ChatRoomQuery): Promise<PageResult<ChatRoomDto>> {
  return await http.get<PageResult<ChatRoomDto>, PageResult<ChatRoomDto>>('/v1/chat/rooms', { params: query });
}

export async function createRoom(input: CreateRoomInput): Promise<string> {
  return await http.post<string, string>('/v1/chat/rooms', input);
}

export async function joinRoom(sessionId: string): Promise<string> {
  return await http.post<string, string>(`/v1/chat/rooms/${sessionId}/join`);
}

export async function createGroup(input: CreateGroupChatInput): Promise<string> {
  return await http.post<string, string>('/v1/chat/groups', input);
}

/** 批量邀请好友进群 / 聊天室 */
export async function addMembers(sessionId: string, userIds: string[]): Promise<void> {
  await http.post<void, void>(`/v1/chat/sessions/${sessionId}/members/batch`, { userIds });
}

/** 撤回消息，Core 限发送后 2 分钟内；返回 messageType=recalled 的替换 DTO */
export async function recallMessage(sessionId: string, messageId: string): Promise<ChatMessageDto> {
  return await http.post<ChatMessageDto, ChatMessageDto>(
    `/v1/chat/sessions/${sessionId}/messages/${messageId}/recall`,
  );
}

export async function updateSessionSettings(
  sessionId: string,
  input: UpdateChatSessionSettingsInput,
): Promise<void> {
  await http.put<void, void>(`/v1/chat/sessions/${sessionId}/settings`, input);
}

export async function deleteSession(sessionId: string): Promise<void> {
  await http.delete<void, void>(`/v1/chat/sessions/${sessionId}`);
}

export async function leaveSession(sessionId: string): Promise<void> {
  await http.post<void, void>(`/v1/chat/sessions/${sessionId}/leave`);
}

/** 移出成员，Core 仅群主/创建人可操作且不能移除自己 */
export async function removeMember(sessionId: string, userId: string): Promise<void> {
  await http.delete<void, void>(`/v1/chat/sessions/${sessionId}/members/${userId}`);
}

export async function updateMyNickname(sessionId: string, input: UpdateChatMemberNicknameInput): Promise<void> {
  await http.put<UpdateChatMemberNicknameInput, void>(
    `/v1/chat/sessions/${sessionId}/members/me/nickname`,
    input,
  );
}

export async function getSettings(sessionId: string): Promise<ChatSessionSettingsDto> {
  return await http.get<ChatSessionSettingsDto, ChatSessionSettingsDto>(
    `/v1/chat/sessions/${sessionId}/settings`,
  );
}

export async function getAiState(sessionId: string): Promise<ChatAiStateDto> {
  return await http.get<ChatAiStateDto, ChatAiStateDto>(`/v1/chat/sessions/${sessionId}/ai`);
}

export async function setAiModel(sessionId: string, modelCode: string): Promise<void> {
  await http.put<SetChatAiModelInput, void>(`/v1/chat/sessions/${sessionId}/ai/model`, { modelCode });
}

export async function retryAiReply(sessionId: string, sourceId: string): Promise<void> {
  await http.post<void, void>(`/v1/chat/sessions/${sessionId}/ai/replies/${sourceId}/retry`);
}

