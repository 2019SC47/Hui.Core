import { API_PATHS } from '@/config';
import { get } from '@/utils/request';
import type { PageResult } from '@/api/types';

/** Core 批量用户接口的单次 ID 上限。 */
export const USER_BATCH_SIZE = 200;

/** 公开的用户简要信息，用于列表补成员昵称和头像。 */
export interface PublicUser {
  id: string;
  account: string;
  nickname?: string;
  avatar?: string;
}

/** Core 同事检索结果（SocialUserDto）；服务端已排除当前用户与非启用账号。 */
export interface SocialUser {
  userId: string;
  account: string;
  name?: string | null;
  nickname?: string | null;
  avatar?: string | null;
  isFriend: boolean;
  hasPendingRequestFromMe: boolean;
  hasPendingRequestToMe: boolean;
  isFollowing: boolean;
  isFollowedBy: boolean;
}

/** 会议参会人选择用的同事搜索：按姓名 / 账号匹配，分页返回。 */
export function searchUsers(keyword: string, pageIndex: number, pageSize: number): Promise<PageResult<SocialUser>> {
  return get<PageResult<SocialUser>>(API_PATHS.social.users, { keyword, pageIndex, pageSize });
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
