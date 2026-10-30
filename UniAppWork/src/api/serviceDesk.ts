import { API_PATHS } from '@/config';
import { get, post } from '@/utils/request';
import type { PageResult } from '@/api/types';

/** 对齐 Core ServiceDeskRequestController（api/v1/service-desk）的用户线契约：本人提交、本人查询与处理记录查看。 */

/** 工单状态：服务端 ServiceDeskStatuses。关闭与撤回端点后端尚未提供。 */
export const SERVICE_DESK_STATUS = {
  open: 'OPEN',
  assigned: 'ASSIGNED',
  processing: 'PROCESSING',
} as const;

export const SERVICE_DESK_STATUS_TEXT: Record<string, string> = {
  [SERVICE_DESK_STATUS.open]: '待指派',
  [SERVICE_DESK_STATUS.assigned]: '已指派',
  [SERVICE_DESK_STATUS.processing]: '处理中',
};

export function serviceDeskChip(status: string): string {
  switch (status) {
    case SERVICE_DESK_STATUS.open:
      return 'is-accent';
    case SERVICE_DESK_STATUS.processing:
      return 'is-on';
    default:
      return 'is-outline';
  }
}

export interface ServiceDeskRequest {
  id: string;
  title: string;
  description?: string | null;
  status: string;
  requesterUserId: string;
  requesterName?: string | null;
  assigneeUserId?: string | null;
  assigneeName?: string | null;
  revision: number;
  createdAt: string;
  updatedAt?: string | null;
}

export interface ServiceDeskNote {
  id: string;
  /** 服务端 ServiceDeskNote.Kind：assign / process 等管理端动作，工作端按原样翻译展示。 */
  kind: string;
  content: string;
  assigneeUserId?: string | null;
  requestRevision: number;
  createdBy: string;
  createdByName?: string | null;
  createdAt: string;
}

export interface ServiceDeskCreateResult {
  id: string;
  revision: number;
  /** 同一 commandId 重放时为 true，表示返回的是已创建的原单。 */
  replayed: boolean;
}

export interface ServiceDeskRequestQuery {
  keyword?: string;
  status?: string;
}

/** 列表服务端只返回「我申请的或指派给我的」，前端传参只做状态与关键字过滤。 */
export function listMyServiceDeskRequests(
  query: ServiceDeskRequestQuery,
  pageIndex: number,
  pageSize: number
): Promise<PageResult<ServiceDeskRequest>> {
  return get<PageResult<ServiceDeskRequest>>(API_PATHS.serviceDesk.requests, {
    pageIndex,
    pageSize,
    ...query,
  });
}

export function createServiceDeskRequest(input: {
  commandId: string;
  title: string;
  description?: string;
}): Promise<ServiceDeskCreateResult> {
  return post<ServiceDeskCreateResult>(API_PATHS.serviceDesk.requests, { ...input });
}

export function getServiceDeskRequest(id: string): Promise<ServiceDeskRequest> {
  return get<ServiceDeskRequest>(API_PATHS.serviceDesk.request(id));
}

export function listServiceDeskNotes(
  id: string,
  pageIndex: number,
  pageSize: number
): Promise<PageResult<ServiceDeskNote>> {
  return get<PageResult<ServiceDeskNote>>(API_PATHS.serviceDesk.requestNotes(id), {
    pageIndex,
    pageSize,
  });
}

/** 处理记录动作文本：服务端 ServiceDeskNoteKinds（assign/handle）；后端新增 Kind 时回退原值，不臆造语义。 */
export const SERVICE_DESK_NOTE_KIND_TEXT: Record<string, string> = {
  assign: '指派',
  handle: '处理记录',
};

export function serviceDeskNoteKindText(kind: string): string {
  return SERVICE_DESK_NOTE_KIND_TEXT[kind] || kind;
}
