import { API_PATHS } from '@/config';
import { get, put } from '@/utils/request';

/** Core 批量用户接口的单次 ID 上限。 */
export const USER_BATCH_SIZE = 200;

/** 公开的用户简要信息，用于列表补作者昵称和头像。 */
export interface PublicUser {
  id: string;
  account: string;
  nickname?: string;
  avatar?: string;
}

/** 当前登录用户的资料，GET /api/v1/profile 返回。 */
export interface UserProfile {
  userId: string;
  account: string;
  loginName: string;
  name?: string;
  nickname?: string;
  avatar?: string;
  gender?: number;
  birthday?: string;
  bio?: string;
  language?: string;
}

/** PUT 为整体覆盖，未在界面暴露的字段要按原值回填，否则会被清空。 */
export type UpdateProfileInput = Omit<UserProfile, 'userId' | 'account' | 'loginName'>;

/** 服务端 UserGenders：1 男、2 女，null 表示未填写；Range 从 Male 起，不能提交 0。 */
export const USER_GENDER = {
  male: 1,
  female: 2,
} as const;

export const USER_GENDER_TEXT: Record<number, string> = {
  [USER_GENDER.male]: '男',
  [USER_GENDER.female]: '女',
};

/** 与服务端 PublicUserDtos 上的 StringLength 保持一致。 */
export const PROFILE_LIMITS = {
  name: 100,
  nickname: 100,
  bio: 500,
  language: 20,
} as const;

export function listUsersByIds(ids: string[]): Promise<PublicUser[]> {
  return get<PublicUser[]>(API_PATHS.usersBatch, { ids: ids.join(',') });
}

export function getProfile(): Promise<UserProfile> {
  return get<UserProfile>(API_PATHS.profile);
}

export function updateProfile(input: UpdateProfileInput): Promise<void> {
  return put<void>(API_PATHS.profile, { ...input });
}

/**
 * 单字段编辑页（昵称、简介、头像）先取回全量资料再覆盖提交，
 * 否则 PUT 会把界面没暴露的字段清空。
 */
export async function patchProfile(patch: Partial<UpdateProfileInput>): Promise<void> {
  const current = await getProfile();
  const { userId, account, loginName, ...rest } = current;

  return put<void>(API_PATHS.profile, { ...rest, ...patch });
}
