/** 与 Core/modules/Blog 用户端 Controller（/api/v1/blog）一一对应 */

import type { MentionDto, MentionInput } from './mention';
import type { TopicBriefDto } from './topic';

/** Core 列表只认三种排序：缺省（最新发布）、hot（点赞+评论热度）、mostViewed（浏览量） */
export type BlogSort = 'latest' | 'hot' | 'mostViewed';

export interface BlogPostQueryInput {
  pageIndex?: number;
  pageSize?: number;
  keyword?: string;
  tagId?: string;
  authorId?: string;
  sortBy?: BlogSort;
}

export interface BlogTagDto {
  id: string;
  name: string;
}

export interface BlogPostDto {
  id: string;
  authorId: string;
  /** Core 在分页后批量回填，列表与详情都直接可渲染 */
  authorName: string | null;
  authorAvatar: string | null;
  title: string;
  summary: string | null;
  cover: string | null;
  /** 0=草稿 1=已发布 2=隐藏 */
  status: number;
  publishedAt: string | null;
  viewCount: number;
  commentCount: number;
  likeCount: number;
  favoriteCount: number;
  createdAt: string;
  updatedAt: string | null;
  tags: BlogTagDto[];
}

export interface BlogPostDetailDto extends BlogPostDto {
  content: string;
  /** 已绑定话题；保存时回传 topicIds 由 Core 的 TopicBinding 重算绑定 */
  topicIds: string[];
  topics: TopicBriefDto[];
  liked: boolean;
  favorited: boolean;
}

export interface BlogFavoriteDto extends BlogPostDto {
  favoriteAt: string;
}

/** 评论排序：newest（新→旧）/ 缺省 oldest（旧→新，Core 默认按 CreatedAt + Id 升序） */
export type BlogCommentSort = 'newest' | 'oldest';

export interface BlogCommentQueryInput {
  pageIndex?: number;
  pageSize?: number;
  sortBy?: BlogCommentSort;
  /** 只取某条下的楼中楼回复 */
  parentId?: string;
  /** 只看一层主评论（不含楼中楼） */
  rootOnly?: boolean;
  /** 只看作者本人的评论 */
  authorOnly?: boolean;
}

export interface BlogCommentDto {
  id: string;
  postId: string;
  userId: string;
  parentId: string | null;
  replyUserId: string | null;
  content: string;
  /** 楼中楼回复数，Core 用子查询给出 */
  replyCount: number;
  likeCount: number;
  liked: boolean;
  createdAt: string;
  mentions: MentionDto[];
}

export interface AddBlogCommentInput {
  parentId?: string | null;
  replyUserId?: string | null;
  content: string;
  mentions: MentionInput[];
}

export interface SaveBlogPostInput {
  id?: string | null;
  title: string;
  summary?: string | null;
  content: string;
  cover?: string | null;
  status: number;
  tagIds: string[];
  topicIds: string[];
}
