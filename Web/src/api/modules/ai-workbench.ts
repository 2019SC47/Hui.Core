import http from '@/api/http';
import { useAuthStore } from '@/stores/auth';
import type { PageResult } from '@/types/api';

const base = '/v2/ai';

export interface AssistantOption {
  id: string;
  code: string;
  name: string;
  description?: string;
  modelRouteCode: string;
}
export interface AiConversation {
  id: string;
  assistantId: string;
  assistantName: string;
  title: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}
export interface AiMessage {
  id: string;
  replyToId?: string | null;
  role: 'user' | 'assistant';
  content: string;
  status: 'pending' | 'completed' | 'failed';
  modelCode?: string;
  createdAt: string;
}

export const listAssistants = (): Promise<AssistantOption[]> =>
  http.get<AssistantOption[], AssistantOption[]>(`${base}/assistants`);
export const listConversations = (pageIndex=1): Promise<PageResult<AiConversation>> =>
  http.get<PageResult<AiConversation>, PageResult<AiConversation>>(`${base}/conversations`, { params: { pageIndex, pageSize: 30 } });
export const createConversation = (assistantId:string): Promise<string> =>
  http.post<string, string>(`${base}/conversations`, { assistantId });
export const getConversation = (id:string): Promise<AiConversation> =>
  http.get<AiConversation, AiConversation>(`${base}/conversations/${id}`);
export const listMessages = (id:string,pageIndex=1): Promise<PageResult<AiMessage>> =>
  http.get<PageResult<AiMessage>, PageResult<AiMessage>>(`${base}/conversations/${id}/messages`, { params: { pageIndex, pageSize:30 } });
export const archiveConversation = (id:string): Promise<void> =>
  http.post<void,void>(`${base}/conversations/${id}/archive`);

export type AiStreamEvent =
  | { event:'message.started'; data:{messageId:string;userMessageId:string;requestId:string} }
  | { event:'content.delta'; data:{content:string} }
  | { event:'message.completed'; data:{messageId:string;modelCode:string} }
  | { event:'message.failed'; data:{message:string} };

export async function streamMessage(
  conversationId:string,
  input:{clientMessageId?:string;content?:string;allowExternalProcessing:boolean;retryMessageId?:string},
  onEvent:(event:AiStreamEvent)=>void,
  signal:AbortSignal,
):Promise<void> {
  const retry = input.retryMessageId;
  const path = retry
    ? `${base}/conversations/${conversationId}/messages/${retry}:retry`
    : `${base}/conversations/${conversationId}/messages:stream`;
  const apiBase = import.meta.env.VITE_API_BASE || '/api';
  const auth = useAuthStore();
  const userId=auth.userId;
  const requestBody = JSON.stringify(retry
    ? { allowExternalProcessing:input.allowExternalProcessing }
    : { clientMessageId:input.clientMessageId,content:input.content,allowExternalProcessing:input.allowExternalProcessing });
  const start = () => fetch(`${apiBase.replace(/\/$/,'')}${path}`, {
    method:'POST',
    headers:{ 'Content-Type':'application/json', Authorization:`Bearer ${auth.token}` },
    body:requestBody,
    signal,
  });
  let response = await start();
  if (response.status === 401 && !signal.aborted && await auth.refreshTokens()) {
    if(signal.aborted || auth.userId!==userId)throw new Error('登录状态已变化，请重新打开对话');
    response = await start();
  }
  if (!response.ok || !response.body)
    throw new Error(response.status === 401 ? '登录已过期，请重新登录' : '无法开始生成回答');

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  let finished = false;
  try {
  while (true) {
    const {value,done} = await reader.read();
    if (done) break;
    buffer += value;
    let delimiter:RegExpMatchArray|null;
    while ((delimiter = buffer.match(/\r?\n\r?\n/)) !== null) {
      const raw = buffer.slice(0, delimiter.index).replace(/\r/g,'');
      buffer = buffer.slice(delimiter.index! + delimiter[0].length);
      const event = raw.split('\n').find(x=>x.startsWith('event:'))?.slice(6).trim() as AiStreamEvent['event']|undefined;
      const data = raw.split('\n').find(x=>x.startsWith('data:'))?.slice(5).trim();
      if(!event || !data)continue;
      const parsed = {event,data:JSON.parse(data)} as AiStreamEvent;
      onEvent(parsed);
      if(event==='message.completed'){
        finished=true;
        return;
      }
      if(event==='message.failed')throw new Error((parsed as Extract<AiStreamEvent,{event:'message.failed'}>).data.message);
    }
  }
  if(!finished)throw new Error('模型输出已中断，请刷新对话确认状态');
  } finally {
    try { await reader.cancel(); } finally { reader.releaseLock(); }
  }
}
