import request from '@/utils/request'

const base = '/api/v2/admin/ai'
const cfg = { baseURL: '' }

export interface AiProvider {
  id: string
  code: string
  name: string
  providerType: 'ollama' | 'openai_compatible' | 'cloud'
  baseUrl: string | null
  secretRef: string | null
  hasSecret: boolean
  enabled: boolean
  config: string
  createdAt: string
  updatedAt?: string | null
}

export interface AiProviderSaveInput {
  code: string
  name: string
  providerType: AiProvider['providerType']
  baseUrl: string
  secretRef?: string | null
  secretValue?: string | null
  clearSecret: boolean
  enabled: boolean
  config: string
}

export interface AiProviderTestResult {
  success: boolean
  statusCode?: number | null
  durationMs: number
  message: string
}

export interface AiModel {
  id: string
  providerId: string
  providerCode: string
  code: string
  remoteModel: string
  displayName: string
  capabilities: string
  contextLength?: number | null
  dataLevelMax: string
  enabled: boolean
  config: string
  createdAt: string
  updatedAt?: string | null
}

export interface AiModelSaveInput {
  providerId: string
  code: string
  remoteModel: string
  displayName: string
  capabilities: string
  contextLength?: number | null
  dataLevelMax: string
  enabled: boolean
  config: string
}

export interface AiModelRoute {
  id: string
  routeCode: string
  primaryModelCode: string
  fallbackModelCode?: string | null
  maxDataLevel: string
  enabled: boolean
  createdAt: string
  updatedAt?: string | null
}

export interface AiModelRouteSaveInput {
  routeCode: string
  primaryModelCode: string
  fallbackModelCode?: string | null
  maxDataLevel: string
  enabled: boolean
}

export interface AiPrompt {
  id: string
  code: string
  name: string
  description?: string | null
  versionCount: number
  publishedVersion?: number | null
  createdAt: string
  updatedAt?: string | null
}

export interface AiPromptVersion {
  id: string
  promptId: string
  versionNo: number
  status: 'draft' | 'published' | 'frozen'
  systemPrompt: string
  outputPolicy?: string | null
  dataSafetyPolicy?: string | null
  variables: string
  publishedAt?: string | null
  publishedBy?: string | null
  createdBy: string
  createdAt: string
}

export interface AiAssistant {
  id: string
  code: string
  name: string
  description?: string | null
  promptVersionId?: string | null
  modelRouteCode: string
  allowedToolCodes: string
  allowedKnowledgeSpaces: string
  maxDataLevel: string
  maxToolRounds: number
  conversationPolicy: string
  enabled: boolean
  createdAt: string
  updatedAt?: string | null
}

export interface PageResult<T> {
  items: T[]
  totalCount: number
  pageIndex: number
  pageSize: number
}

export interface AiUsage {
  requestId: string
  userId: string
  orgId?: string | null
  assistantCode?: string | null
  providerCode?: string | null
  modelCode: string
  inputTokens?: number | null
  outputTokens?: number | null
  toolCalls: number
  durationMs: number
  success: boolean
  errorCode?: string | null
  createdAt: string
}

export interface AiAudit {
  id: string
  requestId: string
  userId: string
  orgId?: string | null
  assistantCode?: string | null
  modelCode: string
  promptVersion?: string | null
  eventType: string
  toolCode?: string | null
  targetType?: string | null
  targetId?: string | null
  dataLevel: string
  externalProcessing: boolean
  success: boolean
  errorCode?: string | null
  details: string
  createdAt: string
}

function getV2<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  return request.get(url, { ...cfg, params }) as unknown as Promise<T>
}
function postV2<T>(url: string, data?: unknown): Promise<T> {
  return request.post(url, data, cfg) as unknown as Promise<T>
}
function putV2<T>(url: string, data?: unknown): Promise<T> {
  return request.put(url, data, cfg) as unknown as Promise<T>
}

export const getAiProviders = (): Promise<AiProvider[]> => getV2(`${base}/providers`)
export const createAiProvider = (input: AiProviderSaveInput): Promise<AiProvider> => postV2(`${base}/providers`, input)
export const updateAiProvider = (id: string, input: AiProviderSaveInput): Promise<AiProvider> => putV2(`${base}/providers/${id}`, input)
export const testAiProvider = (id: string): Promise<AiProviderTestResult> => postV2(`${base}/providers/${id}:test`)

export const getAiModels = (): Promise<AiModel[]> => getV2(`${base}/models`)
export const createAiModel = (input: AiModelSaveInput): Promise<AiModel> => postV2(`${base}/models`, input)
export const updateAiModel = (id: string, input: AiModelSaveInput): Promise<AiModel> => putV2(`${base}/models/${id}`, input)

export const getAiRoutes = (): Promise<AiModelRoute[]> => getV2(`${base}/model-routes`)
export const createAiRoute = (input: AiModelRouteSaveInput): Promise<AiModelRoute> => postV2(`${base}/model-routes`, input)
export const updateAiRoute = (id: string, input: AiModelRouteSaveInput): Promise<AiModelRoute> => putV2(`${base}/model-routes/${id}`, input)

export const getAiPrompts = (): Promise<AiPrompt[]> => getV2(`${base}/prompts`)
export const createAiPrompt = (input: Pick<AiPrompt, 'code' | 'name' | 'description'>): Promise<AiPrompt> => postV2(`${base}/prompts`, input)
export const updateAiPrompt = (id: string, input: Pick<AiPrompt, 'code' | 'name' | 'description'>): Promise<AiPrompt> => putV2(`${base}/prompts/${id}`, input)
export const getAiPromptVersions = (promptId: string): Promise<AiPromptVersion[]> => getV2(`${base}/prompts/${promptId}/versions`)
export const createAiPromptVersion = (promptId: string, input: {
  systemPrompt: string
  outputPolicy?: string | null
  dataSafetyPolicy?: string | null
  variables: string
}): Promise<AiPromptVersion> => postV2(`${base}/prompts/${promptId}/versions`, input)
export const publishAiPromptVersion = (promptId: string, versionId: string): Promise<AiPromptVersion> =>
  postV2(`${base}/prompts/${promptId}/versions/${versionId}:publish`)

export const getAiAssistants = (): Promise<AiAssistant[]> => getV2(`${base}/assistants`)
export const createAiAssistant = (input: Omit<AiAssistant, 'id' | 'createdAt' | 'updatedAt'>): Promise<AiAssistant> => postV2(`${base}/assistants`, input)
export const updateAiAssistant = (id: string, input: Omit<AiAssistant, 'id' | 'createdAt' | 'updatedAt'>): Promise<AiAssistant> => putV2(`${base}/assistants/${id}`, input)

export interface AiAssistantGrant { roleId:string; orgId:string|null }
export interface AiAssistantGrantOption { id:string; name:string }
export const getAiAssistantGrantOptions = ():Promise<{roles:AiAssistantGrantOption[];orgs:AiAssistantGrantOption[]}> =>
  getV2(`${base}/assistant-grant-options`)
export const getAiAssistantGrants = (id:string):Promise<AiAssistantGrant[]> => getV2(`${base}/assistants/${id}/grants`)
export const saveAiAssistantGrants = (id:string, grants:AiAssistantGrant[]):Promise<void> =>
  putV2(`${base}/assistants/${id}/grants`, { grants })
export const previewAiAssistant = (id:string, question:string, allowExternalProcessing:boolean):Promise<{content:string;modelCode:string;durationMs:number;inputTokens?:number;outputTokens?:number}> =>
  request.post(`${base}/assistants/${id}:preview`, { question, allowExternalProcessing }, { ...cfg, timeout:210000 }) as unknown as Promise<{content:string;modelCode:string;durationMs:number;inputTokens?:number;outputTokens?:number}>

export const getAiUsage = (params: Record<string, unknown>): Promise<PageResult<AiUsage>> => getV2(`${base}/usage`, params)
export const getAiAudit = (params: Record<string, unknown>): Promise<PageResult<AiAudit>> => getV2(`${base}/audit`, params)
