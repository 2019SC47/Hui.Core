/** 与 Core System 用户端接口对应 */

/** GET /api/v1/users/batch 批量作者信息（匿名、上限 200） */
export interface UserBriefDto {
  id: string;
  account: string;
  nickname: string;
  avatar: string;
}

/** GET /api/v1/users/{userId}/profile 匿名公开资料；成长等级与 IP 归属地 Core 不在这个 DTO 里给 */
export interface PublicUserProfileDto {
  userId: string;
  account: string;
  nickname: string | null;
  avatar: string | null;
  /** 1=男 2=女，null 未设置 */
  gender: number | null;
  bio: string | null;
  createdAt: string;
}

export interface UserProfileDto {
  userId: string;
  account: string;
  loginName: string;
  name: string;
  nickname: string;
  avatar: string;
  gender: number;
  birthday: string | null;
  bio: string;
  language: string;
}

export interface UpdateProfileInput {
  name?: string;
  nickname?: string;
  avatar?: string;
  gender?: number | null;
  birthday?: string | null;
  bio?: string;
  language?: string;
}
