import { API_PATHS } from '@/config';
import { del, get, post } from '@/utils/request';
import type { MentionDto, MentionInput, PageResult } from '@/api/types';
import type { TopicBrief } from '@/api/topic';

/** 0 草稿、1 已发布、2 隐藏（仅管理端可设置）。 */
export const BLOG_STATUS = {
  draft: 0,
  published: 1,
} as const;

export interface BlogPostQuery {
  pageIndex: number;
  pageSize: number;
  keyword?: string;
  tagId?: string;
  authorId?: string;
}

export interface BlogTag {
  id: string;
  name: string;
}

export interface BlogPost {
  id: string;
  authorId: string;
  /** 列表与详情都由服务端内联作者资料，客户端不再为每页补发 `/users/batch`。 */
  authorName?: string;
  authorAvatar?: string;
  title: string;
  summary?: string;
  cover?: string;
  status: number;
  publishedAt?: string;
  createdAt: string;
  updatedAt?: string;
  viewCount: number;
  commentCount: number;
  likeCount: number;
  favoriteCount: number;
  tags: BlogTag[];
}

export interface BlogPostDetail extends BlogPost {
  content: string;
  /** 已绑定话题；保存时回传 topicIds 由 Core 的 TopicBinding 重算绑定。 */
  topicIds: string[];
  topics: TopicBrief[];
  liked: boolean;
  favorited: boolean;
}

export interface SaveBlogPostInput {
  id?: string | null;
  title: string;
  summary?: string;
  content: string;
  cover?: string;
  status: number;
  tagIds: string[];
  topicIds: string[];
}

export interface BlogComment {
  id: string;
  postId: string;
  userId: string;
  parentId?: string;
  replyUserId?: string;
  content: string;
  replyCount: number;
  likeCount: number;
  liked: boolean;
  createdAt: string;
  /** 博客正文没有提及能力，只有评论带 mentions（`BlogDtos.cs:84`）。 */
  mentions: MentionDto[];
}

export interface BlogToggleResult {
  active: boolean;
  count: number;
}

/** 收藏列表按收藏时间倒序，favoriteAt 来自 blog 关系表。 */
export interface BlogFavorite extends BlogPost {
  favoriteAt: string;
}

export function listPosts(query: BlogPostQuery): Promise<PageResult<BlogPost>> {
  return get<PageResult<BlogPost>>(API_PATHS.blog.posts, { ...query });
}

/**
 * 我的博客走 `/blog/mine`，服务端只放行草稿与已发布两种状态，
 * 隐藏文章需要管理端接口，客户端不做本地过滤。
 */
export function listMine(query: { pageIndex: number; pageSize: number; status?: number }): Promise<PageResult<BlogPost>> {
  return get<PageResult<BlogPost>>(API_PATHS.blog.mine, { ...query });
}

export function listFavorites(query: { pageIndex: number; pageSize: number }): Promise<PageResult<BlogFavorite>> {
  return get<PageResult<BlogFavorite>>(API_PATHS.blog.favorites, { ...query });
}

export function getPost(id: string): Promise<BlogPostDetail> {
  return get<BlogPostDetail>(API_PATHS.blog.post(id));
}

export function savePost(input: SaveBlogPostInput): Promise<string> {
  return post<string>(API_PATHS.blog.savePost, { ...input });
}

export function deletePost(id: string): Promise<void> {
  return del<void>(API_PATHS.blog.post(id));
}

export function listComments(
  postId: string,
  query: { pageIndex: number; pageSize: number }
): Promise<PageResult<BlogComment>> {
  return get<PageResult<BlogComment>>(API_PATHS.blog.comments(postId), { ...query });
}

export function addComment(
  postId: string,
  input: { parentId?: string; replyUserId?: string; content: string; mentions: MentionInput[] }
): Promise<string> {
  return post<string>(API_PATHS.blog.comments(postId), { ...input });
}

export function deleteComment(id: string): Promise<void> {
  return del<void>(API_PATHS.blog.comment(id));
}

export function toggleLike(postId: string): Promise<BlogToggleResult> {
  return post<BlogToggleResult>(API_PATHS.blog.like(postId));
}

/** 评论点赞与文章点赞同一套返回：active 是本人最新状态，count 是服务端最新总数。 */
export function toggleCommentLike(commentId: string): Promise<BlogToggleResult> {
  return post<BlogToggleResult>(API_PATHS.blog.commentLike(commentId));
}

export function toggleFavorite(postId: string): Promise<BlogToggleResult> {
  return post<BlogToggleResult>(API_PATHS.blog.favorite(postId));
}

export function listTags(): Promise<BlogTag[]> {
  return get<BlogTag[]>(API_PATHS.blog.tags);
}
