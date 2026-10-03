/** 与 Core/modules/Forum 用户端 Controller（/api/v1/forum）一一对应 */

import type { MentionDto, MentionInput } from './mention';

export interface ForumBoardDto {
  id: string;
  parentId: string | null;
  code: string;
  name: string;
  description: string | null;
  /** Core 定义为图标 class / 标识，不是图片 URL，统一按 common/iconfont 的类名使用 */
  icon: string | null;
  sort: number;
  topicCount: number;
  replyCount: number;
  todayPostCount: number;
  lastReplyAt: string | null;
  /** 登录且 Core 带 viewer 时下发订阅态；匿名访问为 null，客户端不能当成未订阅写死 */
  subscribed: boolean | null;
}

export interface ForumBoardTreeDto extends ForumBoardDto {
  children: ForumBoardTreeDto[];
}

export interface ForumTopicQueryInput {
  pageIndex?: number;
  pageSize?: number;
  boardId?: string;
  authorId?: string;
  keyword?: string;
  /** 'lastReply'（默认，置顶优先）/ 'createdAt' */
  sort?: string;
  isEssence?: boolean;
}

export interface ForumTopicDto {
  id: string;
  boardId: string;
  /** Core 分页后批量回填的版块名 */
  boardName: string;
  authorId: string;
  /** Core 在分页后批量回填，列表与详情都直接可渲染 */
  authorName: string | null;
  authorAvatar: string | null;
  title: string;
  /** 1=已发布 2=隐藏 3=已关闭 */
  status: number;
  isTop: boolean;
  isEssence: boolean;
  viewCount: number;
  replyCount: number;
  likeCount: number;
  favoriteCount: number;
  lastReplyAt: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface ForumTopicDetailDto extends ForumTopicDto {
  content: string;
  liked: boolean;
  favorited: boolean;
}

export interface SaveForumTopicInput {
  id?: string | null;
  boardId: string;
  title: string;
  content: string;
}

export interface ForumReplyDto {
  id: string;
  topicId: string;
  userId: string;
  parentId: string | null;
  replyUserId: string | null;
  content: string;
  createdAt: string;
  updatedAt: string | null;
  mentions: MentionDto[];
}

export interface AddForumReplyInput {
  parentId?: string | null;
  replyUserId?: string | null;
  content: string;
  mentions: MentionInput[];
}

/** GET /v1/forum/favorites 的条目：主题摘要 + 收藏发生时间（Core ForumFavoriteDto） */
export interface ForumFavoriteDto extends ForumTopicDto {
  favoriteAt: string;
}
