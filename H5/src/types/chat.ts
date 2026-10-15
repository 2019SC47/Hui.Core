export interface ChatMessageDto {
  id: string;
  sessionId: string;
  senderId: string;
  senderName?: string | null;
  senderAvatar?: string | null;
  /** 由私聊内 AI 自动回复生成；aiModelCode 为该条回复实际使用的本地模型路由，非 AI 消息为 null */
  isAiGenerated: boolean;
  aiModelCode?: string | null;
  /** text / image / file / voice，撤回后服务端改写为 recalled；system 由服务端写入 */
  messageType: string;
  content?: string | null;
  fileUrl?: string | null;
  /** 只有语音消息有值，撤回时与其它正文一起被清空 */
  durationSeconds?: number | null;
  replyMessageId?: string | null;
  /** 会话内单调自增的落库序号，时间线按它排序；撤回不新增行，所以它不反映「最后一次变更」 */
  sequence: number;
  /** 每次变更（含撤回改写同一条）都会取号，断线补拉的游标只能用它 */
  changeSequence: number;
  /** 以下四项由 FillMessageUsersAsync 在历史分页、sync、发送与撤回回包里一并内联；被引用目标不在本会话或已删时为 null */
  replySenderName?: string | null;
  replyMessageType?: string | null;
  /** 服务端只对 text 类型的被引用消息下发正文 */
  replyContent?: string | null;
  replyIsRecalled?: boolean;
  createdAt: string;
}

/**
 * GET /v1/chat/sessions/{id}/messages/sync：按 ChangeSequence > cursor 升序取 limit+1 条判断 hasMore。
 * 无变更时 items 为空、游标原样回传；服务端把 NextSequence 与 NextChangeSequence 写成同一个
 * ChangeSequence 值（ChatService.SyncMessagesAsync），所以两个字段都不能当成消息序号用。
 */
export interface ChatMessageSyncResult {
  items: ChatMessageDto[];
  nextSequence: number;
  nextChangeSequence: number;
  hasMore: boolean;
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

/** 会话内 AI 自动回复可选的本地模型；available 为 null 表示运行态未给出可用性判定，只有 true 可切换。 */
export interface ChatAiModel {
  code: string;
  remoteModel: string;
  available: boolean | null;
  reason?: string | null;
}

/**
 * GET /v1/chat/sessions/{id}/ai 的返回（ChatAiQueue.GetStateAsync）。
 * runtimeEnabled=false 表示服务端 AI 自动回复总开关关闭，此时 models 为空；
 * isAi=true 才说明本私聊对面是已启用的 AI 账号。sourceMessageId/replyState/failureCode 只反映最近一条回复任务，
 * 失败重试据此定位到那条用户消息。
 */
export interface ChatAiState {
  runtimeEnabled: boolean;
  isAi: boolean;
  botUserId?: string | null;
  modelCode?: string | null;
  models: ChatAiModel[];
  sourceMessageId?: string | null;
  replyState?: string | null;
  failureCode?: string | null;
}
