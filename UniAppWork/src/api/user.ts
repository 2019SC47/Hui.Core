import { API_PATHS } from '@/config';
import { get } from '@/utils/request';

/** Core 批量用户接口的单次 ID 上限。 */
export const USER_BATCH_SIZE = 200;

/** 公开的用户简要信息，用于列表补成员昵称和头像。 */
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
}

export function listUsersByIds(ids: string[]): Promise<PublicUser[]> {
  return get<PublicUser[]>(API_PATHS.usersBatch, { ids: ids.join(',') });
}

export function getProfile(): Promise<UserProfile> {
  return get<UserProfile>(API_PATHS.profile);
}
