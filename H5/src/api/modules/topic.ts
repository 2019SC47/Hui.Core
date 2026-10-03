import http from '@/api/http';

import type {
  CreateTopicInput,
  TopicBrief,
  TopicContentCursorResultDto,
  TopicContentDto,
  TopicContentQueryInput,
  TopicCursorResultDto,
  TopicDto,
  TopicListQueryInput,
  UpdateTopicInput,
} from '@/types/topic';
import { TOPIC_MAX_PAGE_SIZE, normalizeTopicIds } from '@/utils/topic';

/**
 * 对齐 Core TopicController（`api/v2/topics`）。
 * 服务端游标不是单个字符串（列表是 createdAt+id 双键、内容流是 boundAt+targetType+targetId 三键），
 * 这里编码成不透明字符串，好让 useCursorList 与 Feed 流共用同一套三态。
 */

export const TOPIC_PAGE_SIZE = 20;

function encodeCursor(parts: Record<string, string | null>): string {
  return JSON.stringify(parts);
}

function decodeCursor(cursor: string): Record<string, string> {
  try {
    const parsed = JSON.parse(cursor) as Record<string, unknown>;
    const parts: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'string' && value) {
        parts[key] = value;
      }
    }
    return parts;
  } catch {
    // 自造游标解析失败说明状态已损坏，报错让列表停在失败态可重试；静默当成首页会无限重复拉第一页
    throw new Error('话题游标已失效，请重新加载');
  }
}

/** 话题列表：按 (createdAt,id) 倒序游标翻页，followedOnly 需要登录 */
export async function getTopics(
  cursor: string | null,
  limit = TOPIC_PAGE_SIZE,
  keyword = '',
  followedOnly = false,
): Promise<{ items: TopicDto[]; nextCursor: string | null }> {
  const input: TopicListQueryInput = { limit: Math.min(limit, TOPIC_MAX_PAGE_SIZE) };
  if (keyword.trim()) {
    input.keyword = keyword.trim();
  }
  if (followedOnly) {
    input.followedOnly = true;
  }
  if (cursor) {
    const parts = decodeCursor(cursor);
    input.beforeCreatedAt = parts.createdAt;
    input.beforeId = parts.id;
  }
  const page = await http.get<TopicCursorResultDto, TopicCursorResultDto>('/v2/topics', {
    params: input,
  });
  return {
    items: page.items,
    nextCursor:
      page.hasMore && page.nextBeforeCreatedAt && page.nextBeforeId
        ? encodeCursor({ createdAt: page.nextBeforeCreatedAt, id: page.nextBeforeId })
        : null,
  };
}

/** 话题不存在或已停用时 Core 走 SuccessOrNotFound，data 为 null */
export async function getTopic(id: string): Promise<TopicDto | null> {
  return await http.get<TopicDto | null, TopicDto | null>(`/v2/topics/${id}`);
}

/** 话题内容流：三游标必须同时回传，Core 只接受「全有或全无」 */
export async function getTopicContents(
  topicId: string,
  cursor: string | null,
  limit = TOPIC_PAGE_SIZE,
): Promise<{ items: TopicContentDto[]; nextCursor: string | null }> {
  const input: TopicContentQueryInput = { limit: Math.min(limit, TOPIC_MAX_PAGE_SIZE) };
  if (cursor) {
    const parts = decodeCursor(cursor);
    input.beforeBoundAt = parts.boundAt;
    input.beforeTargetType = parts.targetType;
    input.beforeTargetId = parts.targetId;
  }
  const page = await http.get<TopicContentCursorResultDto, TopicContentCursorResultDto>(
    `/v2/topics/${topicId}/contents`,
    { params: input },
  );
  return {
    items: page.items,
    nextCursor:
      page.hasMore && page.nextBeforeBoundAt && page.nextBeforeTargetType && page.nextBeforeTargetId
        ? encodeCursor({
            boundAt: page.nextBeforeBoundAt,
            targetType: page.nextBeforeTargetType,
            targetId: page.nextBeforeTargetId,
          })
        : null,
  };
}

/** 创建话题：Task<Guid> → 200 裸 GUID 字符串；编码重复时 Core 抛「Topic 编码已存在。」 */
export async function createTopic(input: CreateTopicInput): Promise<string> {
  return await http.post<string, string>('/v2/topics', input);
}

/** 修改话题：只有创建人能改，且 ExpectedRevision 必须等于当前版本 */
export async function updateTopic(id: string, input: UpdateTopicInput): Promise<void> {
  await http.put<void, void>(`/v2/topics/${id}`, input);
}

export async function followTopic(id: string): Promise<void> {
  await http.post<void, void>(`/v2/topics/${id}/follow`);
}

export async function unfollowTopic(id: string): Promise<void> {
  await http.delete<void, void>(`/v2/topics/${id}/follow`);
}

/**
 * 会话内的话题名称缓存：DTO 只回 TopicIds，没有批量取话题端点，按 id 逐个取会重复请求，
 * 因此缓存命中就不请求。缓存只活到刷新页面，不做持久化。
 */
const briefCache = new Map<string, TopicBrief | null>();

/** 按 id 解析话题名称：去重后并发取，已停用 / 不存在的话题被跳过，不伪造名称 */
export async function loadTopicBriefs(ids: readonly string[]): Promise<TopicBrief[]> {
  const unique = [...new Set(ids.map((id) => id.trim()).filter(Boolean))];
  const missing = unique.filter((id) => !briefCache.has(id));
  if (missing.length) {
    const resolved = await Promise.all(
      missing.map(async (id) => {
        const topic = await getTopic(id).catch(() => null);
        return topic ? { id: topic.id, name: topic.name } : null;
      }),
    );
    for (const [index, topic] of resolved.entries()) {
      briefCache.set(missing[index], topic);
    }
  }
  return unique
    .map((id) => briefCache.get(id))
    .filter((brief): brief is TopicBrief => Boolean(brief));
}

/** 编辑既有内容时把已选话题压进选择器：未知 id 交给 loadTopicBriefs 解析 */
export async function loadTopicBriefsForSelection(ids: readonly string[]): Promise<TopicBrief[]> {
  return await loadTopicBriefs(normalizeTopicIds(ids));
}