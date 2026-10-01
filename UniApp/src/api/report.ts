import { API_PATHS } from '@/config';
import { post } from '@/utils/request';

/**
 * targetType 与推荐流 / 各内容详情已有的 contentType 字符串保持一致
 * （blog / forum / space / video，见 RECOMMEND_CONTENT_TYPE）。
 * 依据：Core ReportService 入库只做 Trim + ToLowerInvariant，不校验枚举
 * （modules/System/Hui.Core.System.Application/Reports/ReportService.cs），
 * AdminWeb 治理端按小写精确相等过滤，H5 / Electron 已在使用 'blog' / 'video' 这类值。
 * 这里不在客户端自造 forum-topic、space-post 等新词，避免治理侧出现同义类型。
 */
export const REPORT_TARGET_TYPE = {
  blog: 'blog',
  forum: 'forum',
  space: 'space',
  video: 'video',
} as const;

export type ReportTargetType = (typeof REPORT_TARGET_TYPE)[keyof typeof REPORT_TARGET_TYPE];

/**
 * 控制器返回 Task<Guid>，即 200 + 裸 GUID JSON。
 * 举报 id 客户端没有展示场景，按无返回值处理，不把响应体当对象解析。
 */
export function submitReport(targetType: ReportTargetType, targetId: string, reason: string): Promise<void> {
  return post<void>(API_PATHS.reports, { targetType, targetId, reason });
}
