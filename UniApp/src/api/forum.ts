import { API_PATHS } from '@/config';
import { del, get, post } from '@/utils/request';
import type { MentionDto, MentionInput, PageResult } from '@/api/types';
import type { TopicBrief } from '@/api/topic';

/** 1 已发布、2 隐藏（仅管理端可设置，用户端查不到）、3 已关闭。 */
export const FORUM_TOPIC_STATUS = {
  published: 1,
  hidden: 2,
  closed: 3,
} as const;

export interface ForumTopicQuery {
  pageIndex: number;
  pageSize: number;
  boardId?: string;
  /** 与服务端 ForumTopicQuery.IncludeChildren 对应：true 时连子版块主题一起取。 */
  includeChildren?: boolean;
  authorId?: string;
  keyword?: string;
  /** 服务端默认按最后回复时间倒序，只有显式传 createdAt 才按发帖时间。 */
  sort?: ForumTopicSort;
  isEssence?: boolean;
}

export type ForumTopicSort = 'lastReply' | 'createdAt';

/** 排序选项直接对应服务端 ForumTopicQuery.Sort 的两种取值。 */
export const FORUM_TOPIC_SORTS: Array<{ value: ForumTopicSort; label: string }> = [
  { value: 'lastReply', label: '最新回复' },
  { value: 'createdAt', label: '最新发布' },
];

export interface ForumBoard {
  id: string;
  parentId?: string;
  code: string;
  name: string;
  description?: string;
  icon?: string;
  sort: number;
  /** 版块列表与版块树都内联统计；统计只算已发布和已关闭主题。 */
  topicCount: number;
  replyCount: number;
  todayPostCount: number;
  lastReplyAt?: string;
  /** 登录态由服务端按当前用户填充；匿名访问不下发，不能按未订阅处理。 */
  subscribed?: boolean | null;
}

export interface ForumBoardTree extends ForumBoard {
  children: ForumBoardTree[];
}

/** 多级社区分类压平成一行，depth 用于在列表和选择器里体现层级。 */
export interface FlatForumBoard extends ForumBoard {
  depth: number;
}

export interface ForumTopic {
  id: string;
  boardId: string;
  /** 列表接口内联的版块名，卡片直接展示，不再拉版块树做映射。 */
  boardName: string;
  authorId: string;
  /** 主题列表与详情都内联作者资料，卡片不再为这一页补发 `/users/batch`。 */
  authorName?: string;
  authorAvatar?: string;
  title: string;
  status: number;
  isTop: boolean;
  isEssence: boolean;
  viewCount: number;
  replyCount: number;
  likeCount: number;
  favoriteCount: number;
  lastReplyAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ForumTopicDetail extends ForumTopic {
  content: string;
  /** 已绑定话题；保存时回传 topicIds 由 Core 的 TopicBinding 重算绑定。 */
  topicIds: string[];
  topics: TopicBrief[];
  liked: boolean;
  favorited: boolean;
}

export interface SaveForumTopicInput {
  id?: string | null;
  boardId: string;
  title: string;
  content: string;
  topicIds: string[];
}

export interface ForumReply {
  id: string;
  topicId: string;
  userId: string;
  parentId?: string;
  replyUserId?: string;
  content: string;
  createdAt: string;
  updatedAt?: string;
  /** 论坛主帖正文没有提及能力，只有回复带 mentions（`ForumDtos.cs:92`）。 */
  mentions: MentionDto[];
}

export interface ForumToggleResult {
  active: boolean;
  count: number;
}

/** 收藏列表按收藏时间倒序，favoriteAt 来自 forum_topic_favorite。 */
export interface ForumFavorite extends ForumTopic {
  favoriteAt: string;
}

export function getBoardTree(): Promise<ForumBoardTree[]> {
  return get<ForumBoardTree[]>(API_PATHS.forum.boardTree);
}

/** 订阅列表按订阅时间倒序，且只保留仍然启用的版块。 */
export function listSubscribedBoards(): Promise<ForumBoard[]> {
  return get<ForumBoard[]>(API_PATHS.forum.subscribedBoards);
}

/** 服务端对重复订阅幂等，取消订阅也不校验是否存在。 */
export function subscribeBoard(boardId: string): Promise<void> {
  return post<void>(API_PATHS.forum.subscribe(boardId));
}

export function unsubscribeBoard(boardId: string): Promise<void> {
  return del<void>(API_PATHS.forum.subscribe(boardId));
}

export function flattenBoards(nodes: ForumBoardTree[], depth = 0): FlatForumBoard[] {
  const list: FlatForumBoard[] = [];

  nodes.forEach((node) => {
    const { children, ...board } = node;
    list.push({ ...board, depth });
    list.push(...flattenBoards(children, depth + 1));
  });

  return list;
}

export function listTopics(query: ForumTopicQuery): Promise<PageResult<ForumTopic>> {
  return get<PageResult<ForumTopic>>(API_PATHS.forum.topics, { ...query });
}

export function listFavorites(query: { pageIndex: number; pageSize: number }): Promise<PageResult<ForumFavorite>> {
  return get<PageResult<ForumFavorite>>(API_PATHS.forum.favorites, { ...query });
}

export function getTopic(id: string): Promise<ForumTopicDetail> {
  return get<ForumTopicDetail>(API_PATHS.forum.topic(id));
}

export function saveTopic(input: SaveForumTopicInput): Promise<string> {
  return post<string>(API_PATHS.forum.saveTopic, { ...input });
}

export function deleteTopic(id: string): Promise<void> {
  return del<void>(API_PATHS.forum.topic(id));
}

/**
 * 回复按 `createdAt + id` 升序分页，页内平铺，树由客户端按 parentId 组装。
 * 升序让一级评论先于其回复，累积多页时不会遇到父节点尚未加载的情况。
 */
export function listReplies(
  topicId: string,
  query: { pageIndex: number; pageSize: number }
): Promise<PageResult<ForumReply>> {
  return get<PageResult<ForumReply>>(API_PATHS.forum.replies(topicId), query);
}

export function addReply(
  topicId: string,
  input: { parentId?: string; replyUserId?: string; content: string; mentions: MentionInput[] }
): Promise<string> {
  return post<string>(API_PATHS.forum.replies(topicId), { ...input });
}

export function deleteReply(id: string): Promise<void> {
  return del<void>(API_PATHS.forum.reply(id));
}

export function toggleLike(topicId: string): Promise<ForumToggleResult> {
  return post<ForumToggleResult>(API_PATHS.forum.like(topicId));
}

export function toggleFavorite(topicId: string): Promise<ForumToggleResult> {
  return post<ForumToggleResult>(API_PATHS.forum.favorite(topicId));
}
