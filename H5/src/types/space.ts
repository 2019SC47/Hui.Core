/** 与 Core/modules/Space 用户端 Controller（/api/v1/space）一一对应 */

import type { MentionDto, MentionInput } from './mention';
import type { TopicBriefDto } from './topic';

export interface SpacePostQueryInput {
  pageIndex?: number;
  pageSize?: number;
  userId?: string;
}

export interface SpacePostDto {
  id: string;
  userId: string;
  /** Core 在分页后批量回填，列表与详情都直接可渲染 */
  authorName: string | null;
  authorAvatar: string | null;
  content: string;
  /** 0=公开 1=仅自己 2=好友可见 */
  visibility: number;
  commentCount: number;
  likeCount: number;
  createdAt: string;
  updatedAt: string | null;
  images: string[];
  /** 正文里的 @ 提及位置，Core 从 `sys_content_mention` 批量回填；无提及时为空数组 */
  mentions: MentionDto[];
}

export interface SpacePostDetailDto extends SpacePostDto {
  /** 已绑定的话题 Id 与摘要；保存时回传 topicIds 由 Core 的 TopicBinding 重算绑定 */
  topicIds: string[];
  topics: TopicBriefDto[];
  liked: boolean;
  favorited: boolean;
}

export interface SaveSpacePostInput {
  id?: string | null;
  content: string;
  visibility: number;
  images: string[];
  topicIds: string[];
  mentions: MentionInput[];
}

export interface SpaceCommentDto {
  id: string;
  postId: string;
  userId: string;
  parentId: string | null;
  replyUserId: string | null;
  content: string;
  createdAt: string;
  mentions: MentionDto[];
}

export interface AddSpaceCommentInput {
  parentId?: string | null;
  replyUserId?: string | null;
  content: string;
  mentions: MentionInput[];
}
