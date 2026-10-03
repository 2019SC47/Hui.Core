import http from '@/api/http';
import type { CursorPage } from '@/composables/useCursorList';

import type {
  CreateTopicInput,
  TopicContentCursorResultDto,
  TopicContentDto,
  TopicCursorResultDto,
  TopicDto,
  UpdateTopicInput,
} from '@/types/topic';
import {
  decodeCursor,
  encodeCursor,
  TOPIC_CONTENT_CURSOR_KEYS,
  TOPIC_CURSOR_KEYS,
  TOPIC_PAGE_SIZE,
} from '@/utils/topic';

/**
 * 对齐 Core TopicController（/api/v2/topics）。
 * 列表与聚合内容都是游标流：没有页码也没有 totalCount，是否还有下一页只认服务端的 hasMore。
 */

export interface TopicListQuery {
  keyword?: string;
  /** Core 在未登录时直接拒 followedOnly，页面上这个筛选本来就挂在登录闸后面 */
  followedOnly?: boolean;
}

export async function getTopics(
  query: TopicListQuery,
  cursor: string | null = null,
  limit = TOPIC_PAGE_SIZE,
): Promise<CursorPage<TopicDto>> {
  const keys = decodeCursor(cursor, TOPIC_CURSOR_KEYS);
  const page = await http.get<TopicCursorResultDto, TopicCursorResultDto>('/v2/topics', {
    params: {
      keyword: query.keyword || undefined,
      followedOnly: query.followedOnly || undefined,
      beforeCreatedAt: keys?.beforeCreatedAt,
      beforeId: keys?.beforeId,
      limit,
    },
  });
  return {
    items: page.items,
    nextCursor: encodeCursor([page.nextBeforeCreatedAt, page.nextBeforeId]),
  };
}

/** 不存在或已停用的话题 Core 走 SuccessOrNotFound，直接 404 */
export async function getTopic(id: string): Promise<TopicDto> {
  return await http.get<TopicDto, TopicDto>(`/v2/topics/${id}`);
}

export async function getTopicContents(
  id: string,
  cursor: string | null = null,
  limit = TOPIC_PAGE_SIZE,
): Promise<CursorPage<TopicContentDto>> {
  const keys = decodeCursor(cursor, TOPIC_CONTENT_CURSOR_KEYS);
  const page = await http.get<TopicContentCursorResultDto, TopicContentCursorResultDto>(
    `/v2/topics/${id}/contents`,
    {
      params: {
        beforeBoundAt: keys?.beforeBoundAt,
        beforeTargetType: keys?.beforeTargetType,
        beforeTargetId: keys?.beforeTargetId,
        limit,
      },
    },
  );
  return {
    items: page.items,
    nextCursor: encodeCursor([page.nextBeforeBoundAt, page.nextBeforeTargetType, page.nextBeforeTargetId]),
  };
}

/** 新建返回话题 Id；编码在建了之后改不了，只能重新建一个 */
export async function createTopic(input: CreateTopicInput): Promise<string> {
  return await http.post<string, string>('/v2/topics', input);
}

/**
 * 更新是整行覆盖：Name / Description / CoverFileId 都会被这次请求写进去，
 * 没带封面的保存等于清掉封面，所以调用方必须回传当前值。
 * expectedRevision 对不上（别人先改了、或话题被停用）服务端一律拒。
 */
export async function updateTopic(id: string, input: UpdateTopicInput): Promise<void> {
  await http.put(`/v2/topics/${id}`, input);
}

/** 关注与取关都是幂等的：重复关注只算一次，取消没关注的也没事 */
export async function followTopic(id: string): Promise<void> {
  await http.post(`/v2/topics/${id}/follow`);
}

export async function unfollowTopic(id: string): Promise<void> {
  await http.delete(`/v2/topics/${id}/follow`);
}
