/**
 * 活动计数（点赞 / 收藏 / 浏览历史）纯取值逻辑。
 * 对齐 Core UserContentActivityCountDto { totalCount, byType }。
 * byType 的 key 为 blog / forum / space / video（RecommendConstants），game 在 H5 不做。
 */

/** 与 Core UserContentActivityCountDto 对齐的最小形状 */
export interface ActivityCountLike {
  totalCount: number;
  byType: Record<string, number>;
}

/** 计数是否已就绪：未就绪时入口显示占位而不是 0，避免把「没拉到」显示成「真的是 0」 */
export function isCountReady(counts: ActivityCountLike | null): boolean {
  return counts !== null;
}

/** 总数：就绪取服务端值，未就绪返回 null 交给界面显示占位 */
export function totalCountOf(counts: ActivityCountLike | null): number | null {
  return counts ? counts.totalCount : null;
}

/**
 * 分类型计数：缺失的 key 一律按 0 处理而不是隐藏成不确定态；
 * 计数尚未就绪时同样归 0（列表里已渲染出来的分类型行不应出现空白单元格）。
 */
export function typeCountOf(counts: ActivityCountLike | null, type: string): number {
  return counts?.byType[type] ?? 0;
}

/** H5 展示的分类型顺序：game 不做，只列 blog / forum / space / video */
export const ACTIVITY_COUNT_TYPES: { value: string; label: string }[] = [
  { value: 'blog', label: '博客' },
  { value: 'forum', label: '主题' },
  { value: 'space', label: '动态' },
  { value: 'video', label: '视频' },
];
