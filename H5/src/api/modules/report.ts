import http from '@/api/http';

/** 对齐 Core 的 POST /api/v1/reports；targetType 沿用通知 BizType 的同一套 token（blog / forum-topic / space-post / user）。 */
export interface CreateReportInput {
  targetType: string;
  targetId: string;
  reason: string;
}

/** 同一用户对同一目标的重复合并由 Core 处理，前端拿到的仍是首次那条的 id。 */
export async function createReport(input: CreateReportInput): Promise<string> {
  return await http.post<string, string>('/v1/reports', input);
}
