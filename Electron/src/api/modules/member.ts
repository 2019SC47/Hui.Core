import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  MemberAccountDto,
  MemberAccountFlowDto,
  MemberAccountFlowQuery,
  MemberCheckinDto,
  MemberCheckinResultDto,
  MemberProfileDto,
} from '@/types/member';

/** 对齐 Core/modules/Member 用户端 Controller（/api/v1/member） */

export async function getProfile(): Promise<MemberProfileDto> {
  return await http.get<MemberProfileDto, MemberProfileDto>('/v1/member/profile');
}

/** 同一天重复签到由服务端判定，返回最新累计值 */
export async function checkin(): Promise<MemberCheckinResultDto> {
  return await http.post<MemberCheckinResultDto, MemberCheckinResultDto>('/v1/member/checkin');
}

export async function getCheckins(days = 30): Promise<MemberCheckinDto[]> {
  return await http.get<MemberCheckinDto[], MemberCheckinDto[]>('/v1/member/checkins', {
    params: { days },
  });
}

export async function getAccount(): Promise<MemberAccountDto> {
  return await http.get<MemberAccountDto, MemberAccountDto>('/v1/member/account');
}

export async function getAccountFlows(
  input: MemberAccountFlowQuery = {},
): Promise<PageResult<MemberAccountFlowDto>> {
  return await http.get<PageResult<MemberAccountFlowDto>, PageResult<MemberAccountFlowDto>>(
    '/v1/member/account/flows',
    { params: input },
  );
}
