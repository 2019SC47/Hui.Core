/** 与 Core/modules/Social 用户端 DTO 一一对应（docs/Social接口对接.md） */

export interface SocialUserDto {
  userId: string;
  account: string;
  name: string | null;
  nickname: string | null;
  avatar: string | null;
  isFriend: boolean;
  isFollowing: boolean;
  isFollowedBy: boolean;
}

export interface FriendDto extends SocialUserDto {
  remark: string | null;
  groupId: string | null;
  createdAt: string;
}

export interface FriendRequestDto {
  id: string;
  userId: string;
  account: string;
  name: string | null;
  nickname: string | null;
  avatar: string | null;
  message: string | null;
  /** 0 pending / 1 accepted / 2 rejected */
  status: number;
  createdAt: string;
  handledAt: string | null;
}

export interface ContactGroupDto {
  id: string;
  name: string;
  sort: number;
}
