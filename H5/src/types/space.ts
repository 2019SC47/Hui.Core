/** 与 Core/modules/Space 用户端 Controller（/api/v1/space）一一对应 */

export interface SpacePostQueryInput {
  pageIndex?: number;
  pageSize?: number;
  userId?: string;
}

export interface SpacePostDto {
  id: string;
  userId: string;
  content: string;
  /** 0=公开 1=仅自己 2=好友可见 */
  visibility: number;
  commentCount: number;
  likeCount: number;
  createdAt: string;
  updatedAt: string | null;
  images: string[];
}

export interface SpacePostDetailDto extends SpacePostDto {
  liked: boolean;
}

export interface SaveSpacePostInput {
  id?: string | null;
  content: string;
  visibility: number;
  images: string[];
}

export interface SpaceCommentDto {
  id: string;
  postId: string;
  userId: string;
  parentId: string | null;
  replyUserId: string | null;
  content: string;
  createdAt: string;
}

export interface AddSpaceCommentInput {
  parentId?: string | null;
  replyUserId?: string | null;
  content: string;
}
