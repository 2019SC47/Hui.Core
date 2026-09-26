import http from '@/api/http';

import type { PublicUserProfileDto, UpdateProfileInput, UserBriefDto, UserProfileDto } from '@/types/user';

/** ids 逗号分隔，Core 侧上限 200，调用方需自行分批 */
export async function getUsersBatch(ids: string[]): Promise<UserBriefDto[]> {
  return await http.get<UserBriefDto[], UserBriefDto[]>('/v1/users/batch', {
    params: { ids: ids.join(',') },
  });
}

/** 匿名可读的他人公开资料；用户不存在或被禁用时 Core 直接报错 */
export async function getPublicProfile(userId: string): Promise<PublicUserProfileDto> {
  return await http.get<PublicUserProfileDto, PublicUserProfileDto>(`/v1/users/${userId}/profile`);
}

export async function getProfile(): Promise<UserProfileDto> {
  return await http.get<UserProfileDto, UserProfileDto>('/v1/profile');
}

export async function updateProfile(input: UpdateProfileInput): Promise<void> {
  await http.put<void, void>('/v1/profile', input);
}
