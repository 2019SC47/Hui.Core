import { get, put } from '@/utils/request'

export interface AiUserConfig { userId: string; enabled: boolean; persona: string; modelCode: string; revision: number; runtimeEnabled: boolean }
export interface AiLocalModel { code: string; provider: string; remoteModel: string; enabled: boolean; isExternal: boolean; available: boolean | null; reason: string | null }
export const getAiUser = (id: string): Promise<AiUserConfig> => get(`/admin/chat/ai-users/${id}`)
export const saveAiUser = (id: string, input: AiUserConfig): Promise<AiUserConfig> => put(`/admin/chat/ai-users/${id}`, input)
export const getAiModels = (): Promise<AiLocalModel[]> => get('/admin/chat/ai-models')
