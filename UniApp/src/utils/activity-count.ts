/**
 * 「我的 / 动态」活动计数展示口径。
 *
 * 服务端四份计数（点赞 / 收藏 / 浏览 / 回复）形状都是 { totalCount, byType }。
 * byType 的键固定是 blog / forum / space / video，缺键一律按 0 处理而不是隐藏成未知；
 * 展示总数只用服务端 totalCount，前端不自加、不臆造「未读」这类服务端没有的语义。
 */

/** 服务端 RecommendContentTypes 里 UniApp 会展示的四类；game 不做。 */
export const ACTIVITY_TYPES = ['blog', 'forum', 'space', 'video'] as const;

export type ActivityType = (typeof ACTIVITY_TYPES)[number];

/** 与 UserContentActivityCountDto / UserReplyCountDto / UserDraftCountDto 对齐。 */
export interface ActivityCounts {
  totalCount: number;
  byType: Record<string, number>;
}

/** 取某类型计数：缺键归 0，避免界面出现「可能还有但没显示」的不确定态。 */
export function typeCount(counts: ActivityCounts | null, type: ActivityType): number {
  const value = counts?.byType?.[type];

  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/** 总数直接取服务端口径，缺失或非法时按 0，不做前端汇总以免和分类型对不上。 */
export function totalOf(counts: ActivityCounts | null): number {
  const value = counts?.totalCount;

  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/**
 * 徽标文案：0 不显示徽章（留空），超过 99 收敛为 99+，与通知未读同一档口径。
 * null 表示计数还没拿到，同样留空但不与「确认是 0」混淆。
 */
export function formatActivityBadge(count: number | null | undefined): string {
  if (count === null || count === undefined || count <= 0) {
    return '';
  }

  return count > 99 ? '99+' : String(count);
}
