import { RECOMMEND_CONTENT_TYPE } from '@/api/recommend';
import { toFileUrl } from '@/utils/format';

/**
 * Topic（话题）的纯逻辑：游标编解码、类型映射与表单校验口径。
 * 校验文案对齐 Core TopicService 抛出的 UserFriendlyException，
 * 客户端拦住的错误和服务端回的错误是同一句。
 */

/** Core 默认 20、上限 50（TopicLimits.MaxPageSize） */
export const TOPIC_PAGE_SIZE = 20;
export const TOPIC_NAME_MAX_LENGTH = 100;
export const TOPIC_DESCRIPTION_MAX_LENGTH = 1000;

/** Core 的 CreateTopicInput.Code 上限 64，正则里的 {1,63} 加上首字符 */
export const TOPIC_CODE_MAX_LENGTH = 64;

/** 话题封面只是公开文件的 Id，图片组件要绝对地址，所以这里直接拼成可渲染 URL */
export function topicCoverUrl(fileId?: string | null): string {
  return toFileUrl(fileId ? `/api/v1/storage/files/${fileId}/content` : '');
}

const CURSOR_SEP = '|';

/**
 * 列表游标是 (created_at, id) 双键、聚合内容游标是三键，收成一个字符串才能喂给 useCursorList。
 * 编解码只搬运服务端下发的原值，客户端不自己造时间戳。
 */
export function encodeCursor(parts: Array<string | null | undefined>): string | null {
  if (parts.some((part) => !part)) {
    return null;
  }

  return parts.join(CURSOR_SEP);
}

/** 拆开游标；键数不足说明是脏值，按「没有游标」处理，不带半个条件去请求 */
export function decodeCursor(cursor: string | null | undefined, keys: readonly string[]): Record<string, string> | null {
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

/** Core 建码时先 Trim().ToLowerInvariant()，再按这条正则校验 */
const TOPIC_CODE_PATTERN = /^[a-z0-9][a-z0-9_-]{1,63}$/;

export function normalizeTopicCode(value: string): string {
  return value.trim().toLowerCase();
}

export type TopicFormField = 'code' | 'name';

export interface TopicFormIssue {
  field: TopicFormField;
  message: string;
}

/**
 * 顺序与 Core 一致：先编码再名称，两个字段都不合法时报服务端会先抛的那一个。
 * 长度由输入框 maxlength 兜住，这里只校验真能填出来的非法值。
 */
export function validateTopicForm(input: { code: string; name: string }): TopicFormIssue | null {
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

const TOPIC_TARGET_KIND: Record<string, string> = {
  'blog.post': RECOMMEND_CONTENT_TYPE.blog,
  'forum.topic': RECOMMEND_CONTENT_TYPE.forum,
  'space.post': RECOMMEND_CONTENT_TYPE.space,
  video: RECOMMEND_CONTENT_TYPE.video,
};

/** Core 的 targetType 是裸字符串；认不出的类型不猜路由，这行只展示不可点 */
export function topicTargetKind(targetType: string): string {
  return TOPIC_TARGET_KIND[targetType] ?? targetType;
}
