import http from '@/api/http';

export interface ChatAiState { runtimeEnabled: boolean; isAi: boolean; modelCode: string | null; sourceMessageId: string | null; replyState: string | null; failureCode: string | null; models: { code: string; remoteModel: string; available: boolean | null; reason: string | null }[] }
export const getChatAi = (id: string): Promise<ChatAiState> => http.get<ChatAiState, ChatAiState>(`/v1/chat/sessions/${id}/ai`);
export const setChatAiModel = (id: string, modelCode: string): Promise<void> => http.put(`/v1/chat/sessions/${id}/ai/model`, { modelCode });
export const retryChatAi = (id: string, sourceId: string): Promise<void> => http.post(`/v1/chat/sessions/${id}/ai/replies/${sourceId}/retry`);
