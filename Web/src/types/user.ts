/** 与 Core System 用户端接口对应（docs/System用户端接口对接.md） */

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
