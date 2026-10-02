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

/** 对齐 Core/modules/Member 用户端 Controller（/api/v1/member），全部需登录 */

export async function getMemberProfile(): Promise<MemberProfileDto> {
  return await http.get<MemberProfileDto, MemberProfileDto>('/v1/member/profile');
}

/** 同一自然日重复签到由服务端幂等处理（checkedIn=false） */
export async function checkin(): Promise<MemberCheckinResultDto> {
  return await http.post<MemberCheckinResultDto, MemberCheckinResultDto>('/v1/member/checkin');
}

export async function getRecentCheckins(days = 30): Promise<MemberCheckinDto[]> {
  return await http.get<MemberCheckinDto[], MemberCheckinDto[]>('/v1/member/checkins', {
    params: { days },
  });
}

export async function getMemberAccount(): Promise<MemberAccountDto> {
  return await http.get<MemberAccountDto, MemberAccountDto>('/v1/member/account');
}

export async function getAccountFlows(
  query: MemberAccountFlowQuery,
): Promise<PageResult<MemberAccountFlowDto>> {
  return await http.get<PageResult<MemberAccountFlowDto>, PageResult<MemberAccountFlowDto>>(
    '/v1/member/account/flows',
    { params: query },
  );
}
