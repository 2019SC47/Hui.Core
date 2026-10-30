import { API_PATHS } from '@/config';
import { del, get, post, put } from '@/utils/request';
import type { CursorFeed } from '@/composables/use-cursor-list';
import {
  decodeCursor,
  encodeCursor,
  TOPIC_CONTENT_CURSOR_KEYS,
  TOPIC_CURSOR_KEYS,
  TOPIC_PAGE_SIZE,
} from '@/utils/topic';

/**
 * 对齐 Core TopicController（/api/v2/topics）。
 * 话题列表与话题下的内容都是游标流：没有页码也没有 totalCount，是否还有下一页只认服务端的 hasMore。
 * 把话题绑到内容上不是这里的职责，由博客 / 论坛 / 动态 / 视频各自的保存接口写入。
 */

/** 内容详情里回填的话题摘要，对齐 Core TopicBriefDto（只有 Id/Name/Code）。 */
export interface TopicBrief {
  id: string;
  name: string;
  code: string;
}

export interface Topic {
  id: string;
  /** Core 只在编辑与「我关注的」判断里暴露创建人，没有显示名。 */
  creatorUserId: string;
  code: string;
  name: string;
  description: string | null;
  /** 公开文件的 Id，取图走 /api/v1/storage/files/{id}/content。 */
  coverFileId: string | null;
  /** active / disabled；列表与详情只出 active，disabled 的话题读不到。 */
  status: string;
  followerCount: number;
  /** 绑定成功才 +1，统计的是绑定关系数而不是可展示的内容数。 */
  contentCount: number;
  /** 每次修改 +1，PUT 必须回传 expectedRevision。 */
  revision: number;
  /** 未登录恒 false。 */
  followed: boolean;
  createdAt: string;
  updatedAt: string | null;
}

export interface TopicContent {
  /** blog.post / forum.topic / space.post / video */
  targetType: string;
  targetId: string;
  /** 动态没有标题，只有被 Core 截断到 240 字的正文。 */
  title: string | null;
  summary: string | null;
  /** 已是可直接渲染的地址；论坛主题与动态没有封面。 */
  cover: string | null;
  authorId: string;
  contentCreatedAt: string;
  /** 绑定时间：排序与游标都按它走，不是内容本身的发布时间。 */
  boundAt: string;
}

interface TopicCursorPage {
  items: Topic[];
  nextBeforeCreatedAt: string | null;
  nextBeforeId: string | null;
  hasMore: boolean;
}

interface TopicContentCursorPage {
  items: TopicContent[];
  nextBeforeBoundAt: string | null;
  nextBeforeTargetType: string | null;
  nextBeforeTargetId: string | null;
  hasMore: boolean;
}

/**
 * 游标里带着 ISO 时间与 targetType，值必须原样回到服务端。
 * 各端对 data 对象的查询串序列化不一致，这里自己拼（与推荐流 listFeedHome 同一口径）。
 */
function toQuery(params: Record<string, string | number | undefined>): string {
  const parts = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`);

  return parts.length ? `?${parts.join('&')}` : '';
}

export interface TopicListQuery {
  keyword?: string;
  /** Core 对未登录的 followedOnly 直接拒（AbpAuthorizationException），这个筛选本来就只对该登录用户开放。 */
  followedOnly?: boolean;
}

export function listTopics(query: TopicListQuery, cursor?: string): Promise<CursorFeed<Topic>> {
  const keys = decodeCursor(cursor, TOPIC_CURSOR_KEYS);

  return get<TopicCursorPage>(
    `${API_PATHS.topic.list}${toQuery({
      keyword: query.keyword,
      followedOnly: query.followedOnly ? 'true' : undefined,
      beforeCreatedAt: keys?.beforeCreatedAt,
      beforeId: keys?.beforeId,
      limit: TOPIC_PAGE_SIZE,
    })}`
  ).then((page) => ({
    items: page.items,
    nextCursor: encodeCursor([page.nextBeforeCreatedAt, page.nextBeforeId]),
  }));
}

/** 不存在或已停用的话题走 Core 的 SuccessOrNotFound：空体 404。 */
export function getTopic(id: string): Promise<Topic> {
  return get<Topic>(API_PATHS.topic.detail(id));
}

export function listTopicContents(id: string, cursor?: string): Promise<CursorFeed<TopicContent>> {
  const keys = decodeCursor(cursor, TOPIC_CONTENT_CURSOR_KEYS);

  return get<TopicContentCursorPage>(
    `${API_PATHS.topic.contents(id)}${toQuery({
      beforeBoundAt: keys?.beforeBoundAt,
      beforeTargetType: keys?.beforeTargetType,
      beforeTargetId: keys?.beforeTargetId,
      limit: TOPIC_PAGE_SIZE,
    })}`
  ).then((page) => ({
    items: page.items,
    nextCursor: encodeCursor([page.nextBeforeBoundAt, page.nextBeforeTargetType, page.nextBeforeTargetId]),
  }));
}

export interface CreateTopicInput {
  code: string;
  name: string;
  description?: string;
  coverFileId?: string;
}

/** 新建返回话题 Id（ApiResponse<Guid> 的 data 就是裸 GUID）；编码建完就改不了。 */
export function createTopic(input: CreateTopicInput): Promise<string> {
  return post<string>(API_PATHS.topic.list, { ...input });
}

export interface UpdateTopicInput {
  name: string;
  description?: string;
  coverFileId?: string;
  expectedRevision: number;
}

/**
 * PUT 是整行覆盖：name / description / coverFileId 都会被这次请求写进去，
 * 不带封面等于清掉封面，所以调用方必须回显当前值；expectedRevision 对不上服务端一律拒。
 */
export function updateTopic(id: string, input: UpdateTopicInput): Promise<void> {
  return put<void>(API_PATHS.topic.detail(id), { ...input });
}

/** 关注与取关都幂等：重复关注只算一次，取消没关注的也没事。 */
export function followTopic(id: string): Promise<void> {
  return post<void>(API_PATHS.topic.follow(id));
}

export function unfollowTopic(id: string): Promise<void> {
  return del<void>(API_PATHS.topic.follow(id));
}
