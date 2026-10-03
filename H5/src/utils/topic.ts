import { RECOMMEND_CONTENT_TYPE, type RecommendContentType } from './recommend-track';
import { FEED_DETAIL_ROUTE, FEED_TYPE_ICON, FEED_TYPE_LABEL } from './feed';
import type { TopicContentDto } from '@/types/topic';

/**
 * Topic（话题）纯逻辑：游标编解码、类型映射与表单校验口径。
 * 校验文案与 Core TopicService 抛出的 UserFriendlyException 保持一致，
 * 客户端拦住的错误和服务端回的错误不会出现两种说法。
 */

/** Core 默认 20、上限 50（TopicLimits.MaxPageSize） */
export const TOPIC_PAGE_SIZE = 20;
export const TOPIC_NAME_MAX_LENGTH = 100;
export const TOPIC_DESCRIPTION_MAX_LENGTH = 1000;

/** 公开文件的取图地址：话题封面只给 fileId，非公开文件这里会被服务端挡下来 */
export function topicCoverUrl(fileId: string | null): string {
  return fileId ? `/api/v1/storage/files/${fileId}/content` : '';
}

const CURSOR_SEP = '|';

/**
 * 列表游标是 (created_at, id) 双键，接口层收成一个字符串后才能直接喂给 useCursorList。
 * 编解码只搬运服务端下发的原值，客户端不自己造时间戳。
 */
export function encodeCursor(parts: Array<string | null | undefined>): string | null {
  if (parts.some((part) => !part)) {
    return null;
  }
  return parts.join(CURSOR_SEP);
}

/** 拆开游标；键数不足说明是脏值，按「没有游标」处理而不是带半个条件去请求 */
export function decodeCursor(cursor: string | null, keys: readonly string[]): Record<string, string> | null {
  if (!cursor) {
    return null;
  }
  const values = cursor.split(CURSOR_SEP);
  if (values.length !== keys.length || values.some((value) => !value)) {
    return null;
  }
  return Object.fromEntries(keys.map((key, index) => [key, values[index]]));
}

export const TOPIC_CURSOR_KEYS = ['beforeCreatedAt', 'beforeId'] as const;
export const TOPIC_CONTENT_CURSOR_KEYS = ['beforeBoundAt', 'beforeTargetType', 'beforeTargetId'] as const;

/** Core 建码时先 Trim().ToLowerInvariant() 再按 ^[a-z0-9][a-z0-9_-]{1,63}$ 校验 */
const TOPIC_CODE_PATTERN = /^[a-z0-9][a-z0-9_-]{1,63}$/;

export function normalizeTopicCode(value: string): string {
  return value.trim().toLowerCase();
}

export type TopicFormField = 'code' | 'name' | 'description';

export interface TopicFormIssue {
  field: TopicFormField;
  message: string;
}

/**
 * 顺序与 Core 一致：先编码再名称，最后说明，两个字段都有问题时给的是服务端会先抛的那一个。
 * 长度上限由输入框的 maxlength 兜住，这里只校验真的能填出来的非法值。
 */
export function validateTopicForm(input: {
  code: string;
  name: string;
  description: string;
}): TopicFormIssue | null {
  const code = normalizeTopicCode(input.code);
  if (!code) {
    return { field: 'code', message: '请填写 Topic 编码。' };
  }
  if (!TOPIC_CODE_PATTERN.test(code)) {
    return {
      field: 'code',
      message: 'Topic 编码只支持 2-64 位小写字母、数字、下划线和短横线，且必须以字母或数字开头。',
    };
  }
  if (!input.name.trim()) {
    return { field: 'name', message: 'Topic 名称不能为空。' };
  }
  return null;
}

const TOPIC_TARGET_KIND: Record<string, RecommendContentType> = {
  'blog.post': RECOMMEND_CONTENT_TYPE.blog,
  'forum.topic': RECOMMEND_CONTENT_TYPE.forum,
  'space.post': RECOMMEND_CONTENT_TYPE.space,
  video: RECOMMEND_CONTENT_TYPE.video,
};

/** targetType 在 Core 是裸字符串，认不出的类型不猜路由，这行只展示不可点 */
export function topicTargetKind(targetType: string): RecommendContentType | null {
  return TOPIC_TARGET_KIND[targetType] ?? null;
}

export function topicContentRoute(item: TopicContentDto): { name: string; params: { id: string } } | null {
  const kind = topicTargetKind(item.targetType);
  return kind ? { name: FEED_DETAIL_ROUTE[kind], params: { id: item.targetId } } : null;
}

export function topicTypeLabel(targetType: string): string {
  const kind = topicTargetKind(targetType);
  return kind ? FEED_TYPE_LABEL[kind] : '';
}

export function topicTypeIcon(targetType: string): string {
  const kind = topicTargetKind(targetType);
  return kind ? FEED_TYPE_ICON[kind] : '';
}

/** 动态没有标题，正文被 Core 截到 240 字，这里与推荐卡同一口径用摘要顶标题 */
export function topicContentTitle(item: TopicContentDto): string {
  return item.title?.trim() || item.summary?.trim() || '';
}

export function topicContentSummary(item: TopicContentDto): string {
  return item.title?.trim() ? item.summary?.trim() || '' : '';
}
