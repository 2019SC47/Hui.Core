/** 与 Core System 用户端接口对应 */

/** GET /api/v1/users/batch 批量作者信息（匿名、上限 200） */
export interface UserBriefDto {
  id: string;
  account: string;
  nickname: string;
  avatar: string;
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
