import http from '@/api/http';
import { buildMessageQuery, type ChatMessageFilter } from '@/utils/chatQuote';
import type { CreateRoomPayload } from '@/utils/chatRoom';

import type { PageResult } from '@/types/api';
import type {
  ChatAiState,
  ChatMemberDto,
  ChatMessageDto,
  ChatMessageSyncResult,
  ChatRoomDto,
  ChatSessionDto,
  ChatSessionSettings,
} from '@/types/chat';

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

/**
 * 创建公开聊天室：POST /v1/chat/rooms，返回新建会话的 guid（ChatController.CreateRoomAsync）。
 * 创建者由服务端自动成为成员（CreateMultiUserSession 追加 userId），前端拿 id 直接进详情，不需要再 join。
 * 入参只带用户实际填写的字段（见 utils/chatRoom.buildCreateRoomInput）；校验在服务端，
 * 群名为空、超 100 字符、头像超 500 字符都以 UserFriendlyException 原文由拦截器透出。
 */
export async function createRoom(input: CreateRoomPayload): Promise<string> {
  return await http.post<string, string>('/v1/chat/rooms', input);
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

/**
 * 历史分页固定 CreatedAt desc；筛选条件全空时整个省略（与 ChatMessageQuery 的可空字段一致）。
 * 没有关键字搜索参数，Core 未提供就不在前端假装有。
 */
export async function getMessages(
  sessionId: string,
  pageIndex: number,
  pageSize: number,
  filter?: ChatMessageFilter,
): Promise<PageResult<ChatMessageDto>> {
  return await http.get<PageResult<ChatMessageDto>, PageResult<ChatMessageDto>>(
    `/v1/chat/sessions/${sessionId}/messages`,
    { params: buildMessageQuery({ pageIndex, pageSize, ...filter }) },
  );
}

/**
 * 断线补拉：服务端按 ChangeSequence > afterChangeSequence 升序返回，limit 必须在 1-100（ChatService.SyncMessagesAsync）。
 * 只传 afterChangeSequence：AfterSequence 与 AfterChangeSequence 同时给时服务端取后者为游标，
 * 传两个反而会让读的人以为两条通道都能用。撤回是改写同一条并抬高 ChangeSequence，
 * 因此补拉能看到撤回，靠 sequence 判重则看不到。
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

export async function sendText(
  sessionId: string,
  content: string,
  replyMessageId?: string,
): Promise<ChatMessageDto> {
  return await http.post<ChatMessageDto, ChatMessageDto>(`/v1/chat/sessions/${sessionId}/messages`, {
    messageType: 'text',
    content,
    replyMessageId,
  });
}

export async function sendMedia(
  sessionId: string,
  messageType: 'image' | 'file',
  content: string,
  fileUrl: string,
  replyMessageId?: string,
): Promise<ChatMessageDto> {
  return await http.post<ChatMessageDto, ChatMessageDto>(`/v1/chat/sessions/${sessionId}/messages`, {
    messageType,
    content,
    fileUrl,
    replyMessageId,
  });
}

/**
 * 语音时长单独成签名而不是给 sendMedia 加可选参数：Core 对 voice 强制 `durationSeconds > 0`
 * （ChatService.ValidateMessage，ChatService.cs:847），缺时长会被判「语音消息必须提供有效时长」。
 * 非语音类型服务端会把时长直接置 null（ChatService.cs:506），所以只有这里需要带。
 */
export async function sendVoice(
  sessionId: string,
  content: string,
  fileUrl: string,
  durationSeconds: number,
  replyMessageId?: string,
): Promise<ChatMessageDto> {
  return await http.post<ChatMessageDto, ChatMessageDto>(`/v1/chat/sessions/${sessionId}/messages`, {
    messageType: 'voice',
    content,
    fileUrl,
    durationSeconds,
    replyMessageId,
  });
}

/**
 * 撤回自己发送的消息，返回改写后的消息 DTO：messageType 变 recalled，Content / FileUrl / DurationSeconds 全部清空。
 * 规则都在服务端：非本人、「超过 2 分钟」会以 UserFriendlyException 返回文案；对已撤回的消息重复调用是幂等的，
 * 只回当前 DTO 不报错，所以本地不需要先判重。
 */
export async function recallMessage(sessionId: string, messageId: string): Promise<ChatMessageDto> {
  return await http.post<ChatMessageDto, ChatMessageDto>(
    `/v1/chat/sessions/${sessionId}/messages/${messageId}/recall`,
  );
}

/**
 * 群名称与群头像，只有 `type === 'group'` 且操作者是群主时可用，其它会话与成员会被服务端拒绝。
 * 控制器是 SuccessAsync，成功为 200 + ApiResponse（data 为 null）；Core 全仓没有 NoContent 端点。
 * Core 的实现固定同时写 Name 与 Avatar（ChatService.cs:213-221），只提交一个字段会把另一个清空，
 * 因此调用方必须把当前两项一起下发。
 */
export async function updateGroup(sessionId: string, input: { name: string; avatar?: string }): Promise<void> {
  await http.put<void, void>(`/v1/chat/sessions/${sessionId}`, input);
}

/**
 * 批量邀请成员，返回的是**实际新增的人数**（ChatService.cs:342-365：已在群里的 id 被跳过，
 * 全部已存在时直接返回 0），调用方不能假定「提交几人就加了几人」。
 * 私聊会被服务端拒绝「私聊不能增加成员。」，且只有所有者可调（EnsureOwnerAsync）；
 * 邀请列表里有不存在或已禁用的用户会整批失败（ChatService.cs:337-340）。
 */
export async function addMembers(sessionId: string, userIds: string[]): Promise<number> {
  return await http.post<number, number>(`/v1/chat/sessions/${sessionId}/members/batch`, { userIds });
}

/**
 * 移出成员：控制器是 SuccessAsync，成功为 200 + ApiResponse（data 为 null）。
 * 服务端只允许所有者操作，且拒绝移除 OwnerId（「不能移除群主/聊天室创建人。」），
 * 不在群里的 id 会被静默忽略（影响行数为 0 也不报错）。
 */
export async function removeMember(sessionId: string, userId: string): Promise<void> {
  await http.delete<void, void>(`/v1/chat/sessions/${sessionId}/members/${userId}`);
}

/**
 * 修改本人在该会话内的昵称，控制器是 SuccessAsync，成功为 200 + ApiResponse（data 为 null），不要按业务数据解析返回值。
 * 服务端把空白串归一成 null（ChatService.cs:411），即**传空串就是清除群昵称**；
 * 超过 100 字符先于成员校验抛「群昵称最多 100 个字符。」，不是成员时抛「你不是该会话成员。」。
 */
export async function updateMyNickname(sessionId: string, nickname: string): Promise<void> {
  await http.put<void, void>(`/v1/chat/sessions/${sessionId}/members/me/nickname`, { nickname });
}

/**
 * 退出会话：裸 `Task`，成功 200 空响应体。
 * 私聊「私聊不支持退出。」；所有者必须先转移或删除会话，而 Core 没有转移所有者的端点，
 * 所以群主的退群入口不应出现，服务端仍会兜底拒绝。
 */
export async function leaveSession(sessionId: string): Promise<void> {
  await http.post<void, void>(`/v1/chat/sessions/${sessionId}/leave`);
}

/**
 * 附件字节走 Chat 受权代理（会话成员可取）；Storage content 端点对非上传者 403，群聊成员会全挂。
 * 图片 hydrate、文件下载、语音播放共用它。silentError 供图片自动重试用：失败由气泡内的
 * 可点击重试态表达，不能每次重试都弹一次网络 Toast。
 */
export async function downloadAttachment(
  sessionId: string,
  messageId: string,
  silentError = false,
): Promise<Blob> {
  return await http.get<Blob, Blob>(`/v1/chat/sessions/${sessionId}/messages/${messageId}/file`, {
    responseType: 'blob',
    silentError,
  });
}

export async function markRead(sessionId: string, messageId: string): Promise<void> {
  await http.put<void, void>(`/v1/chat/sessions/${sessionId}/read/${messageId}`);
}

/**
 * 私聊内 AI 自动回复状态（ChatAiController.GetAsync → ChatAiQueue.GetStateAsync）。
 * 群聊与未启用 AI 的私聊都会正常返回、只是 isAi=false，不需要前端先判会话类型再请求；
 * 非会话成员会被服务端拒绝，调用方按普通错误处理即可。
 */
export async function getAiState(sessionId: string): Promise<ChatAiState> {
  return await http.get<ChatAiState, ChatAiState>(`/v1/chat/sessions/${sessionId}/ai`);
}

/**
 * 切换自动回复所用本地模型，只接受 `general.fast` / `general.smart`（SetChatAiModelInput 的 RegularExpression），
 * 其它值会被模型校验拦下。控制器是 SuccessAsync，返回 data 为 null，不要按业务数据解析。
 * 这是「用户本人」对该私聊的偏好，不影响同会话其他人。
 */
export async function setAiModel(sessionId: string, modelCode: string): Promise<void> {
  await http.put<void, void>(`/v1/chat/sessions/${sessionId}/ai/model`, { modelCode });
}

/**
 * 对最近一次失败的自动回复重新生成：sourceId 必须是 state.sourceMessageId 那条用户消息，
 * 传别的 id 服务端会以 UserFriendlyException 拒绝。重试后新回复是否成功要看 state.replyState 变化，
 * 不要假定调用成功就等于生成成功。
 */
export async function retryAiReply(sessionId: string, sourceId: string): Promise<void> {
  await http.post<void, void>(`/v1/chat/sessions/${sessionId}/ai/replies/${sourceId}/retry`);
}
