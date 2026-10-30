import { API_PATHS } from '@/config';
import { del, get, post } from '@/utils/request';
import type { MentionDto, MentionInput, PageResult } from '@/api/types';
import type { TopicBrief } from '@/api/topic';

/** 服务端 SpaceVisibility 是 const short，不是枚举：0 公开、1 仅自己、2 好友可见。 */
export const SPACE_VISIBILITY = {
  public: 0,
  private: 1,
  friends: 2,
} as const;

export const SPACE_VISIBILITY_TEXT: Record<number, string> = {
  [SPACE_VISIBILITY.public]: '公开',
  [SPACE_VISIBILITY.private]: '仅自己',
  [SPACE_VISIBILITY.friends]: '好友可见',
};

/** 服务端写死「动态最多上传 9 张图片。」 */
export const SPACE_MAX_IMAGES = 9;

/** 对齐 Core SpacePostLimits.ContentMaxLength。 */
export const SPACE_CONTENT_MAX_LENGTH = 500;

export interface SpacePostQuery {
  pageIndex: number;
  pageSize: number;
  userId?: string;
}

export interface SpacePost {
  id: string;
  userId: string;
  /** 动态列表与详情都内联作者资料，身份以 userId 为准，这两个字段只用于展示。 */
  authorName?: string;
  authorAvatar?: string;
  content: string;
  visibility: number;
  commentCount: number;
  likeCount: number;
  createdAt: string;
  updatedAt?: string;
  /** 图片地址数组，按 sort 返回；上传侧存的是站内相对地址。 */
  images: string[];
  /** 服务端校验后的提及位置，正文里只有 `@显示名`，关系靠 userId 落库。 */
  mentions: MentionDto[];
}

export interface SpacePostDetail extends SpacePost {
  /** 已绑定话题；保存时回传 topicIds 由 Core 的 TopicBinding 重算绑定。 */
  topicIds: string[];
  topics: TopicBrief[];
  liked: boolean;
  favorited: boolean;
}

export interface SpaceComment {
  id: string;
  postId: string;
  userId: string;
  parentId?: string;
  replyUserId?: string;
  content: string;
  createdAt: string;
  mentions: MentionDto[];
}

export interface SaveSpacePostInput {
  id?: string | null;
  content: string;
  visibility: number;
  images: string[];
  topicIds: string[];
  mentions: MentionInput[];
}

export interface SpaceLikeResult {
  active: boolean;
  count: number;
}

export function listPosts(query: SpacePostQuery): Promise<PageResult<SpacePost>> {
  return get<PageResult<SpacePost>>(API_PATHS.space.posts, { ...query });
}

/** 无权查看或不存在的动态由服务端返回 404。 */
export function getPost(id: string): Promise<SpacePostDetail> {
  return get<SpacePostDetail>(API_PATHS.space.post(id));
}

/** 新建与修改共用，返回动态 Id。 */
export function savePost(input: SaveSpacePostInput): Promise<string> {
  return post<string>(API_PATHS.space.savePost, { ...input });
}

export function deletePost(id: string): Promise<void> {
  return del<void>(API_PATHS.space.post(id));
}

/**
 * 评论按 `createdAt + id` 升序分页，页内是平铺数据，树由客户端按 parentId 组装。
 * 升序保证一级评论先于其回复出现，累积多页时不会读到父节点还没加载的回复。
 * 动态不可见时服务端抛「动态不存在或无权查看。」，不再返回空数组。
 */
export function listComments(
  postId: string,
  query: { pageIndex: number; pageSize: number }
): Promise<PageResult<SpaceComment>> {
  return get<PageResult<SpaceComment>>(API_PATHS.space.comments(postId), query);
}

export function addComment(
  postId: string,
  input: { parentId?: string; replyUserId?: string; content: string; mentions: MentionInput[] }
): Promise<string> {
  return post<string>(API_PATHS.space.comments(postId), { ...input });
}

/** 删除一级评论会连带整棵回复树，并扣减 commentCount。 */
export function deleteComment(id: string): Promise<void> {
  return del<void>(API_PATHS.space.comment(id));
}

export function toggleLike(postId: string): Promise<SpaceLikeResult> {
  return post<SpaceLikeResult>(API_PATHS.space.like(postId));
}

/** 收藏是同一个接口切换开 / 关，返回 `count` 是服务端动态的收藏总数（详情接口不返回这个数）。 */
export function toggleFavorite(postId: string): Promise<SpaceLikeResult> {
  return post<SpaceLikeResult>(API_PATHS.space.favorite(postId));
}
