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

export function listUsersByIds(ids: string[]): Promise<PublicUser[]> {
  return get<PublicUser[]>(API_PATHS.usersBatch, { ids: ids.join(',') });
}

export function getProfile(): Promise<UserProfile> {
  return get<UserProfile>(API_PATHS.profile);
}

export function updateProfile(input: UpdateProfileInput): Promise<void> {
  return put<void>(API_PATHS.profile, { ...input });
}
