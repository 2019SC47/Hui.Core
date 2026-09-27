import http from '@/api/http';

/** 对齐 Core/modules/System 用户端举报接口（/api/v1/reports） */

export interface CreateReportInput {
  /** blog / forum / video / comment，服务端统一转小写 */
  targetType: string;
  targetId: string;
  reason: string;
}

/** 同一用户重复举报同一目标时 Core 直接返回原记录 id */
export async function createReport(input: CreateReportInput): Promise<string> {
  return await http.post<string, string>('/v1/reports', input);
}
