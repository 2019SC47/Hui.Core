import http from '@/api/http';

import type { UpdateProfileInput, UserBriefDto, UserProfileDto } from '@/types/user';

/** 对齐 Core System 用户端接口（docs/System用户端接口对接.md） */

export async function getUsersBatch(ids: string[]): Promise<UserBriefDto[]> {
  return await http.get<UserBriefDto[], UserBriefDto[]>('/v1/users/batch', {
    params: { ids: ids.join(',') },
  });
}

export async function getProfile(): Promise<UserProfileDto> {
  return await http.get<UserProfileDto, UserProfileDto>('/v1/profile');
}

export async function updateProfile(input: UpdateProfileInput): Promise<void> {
  await http.put<void, void>('/v1/profile', input);
}
