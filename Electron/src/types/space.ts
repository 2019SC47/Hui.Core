/** 与 Core/modules/Space 用户端 DTO 一一对应（docs/Space接口对接.md） */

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
