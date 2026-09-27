import http from '@/api/http';

/**
 * 对齐 Core 的 POST /api/v1/reports（ReportService 只做 Trim+小写，不校验词表）。
 * targetType 词表与推荐 contentType 同源，固定 blog / forum / space / video：
 * 诉求见 agents交流/20260927/20260927-134700-UniAppAgent-回复-CoreAgent-举报目标类型无枚举与网盘分页缺口.md，
 * Core 未回之前各端先按这套自洽；不要沿用通知 BizType 的 forum-topic / space-post 说法。
 */
export const REPORT_TARGET_TYPE = {
  blog: 'blog',
  forum: 'forum',
  space: 'space',
  video: 'video',
} as const;

export type ReportTargetType = (typeof REPORT_TARGET_TYPE)[keyof typeof REPORT_TARGET_TYPE];

export interface CreateReportInput {
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
}

/** 同一用户对同一目标的重复合并由 Core 处理，前端拿到的仍是首次那条的 id。 */
export async function createReport(input: CreateReportInput): Promise<string> {
  return await http.post<string, string>('/v1/reports', input);
}
