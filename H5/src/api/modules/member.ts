import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  MemberAssetFlowDto,
  MemberAssetType,
  MemberAccountDto,
  MemberCheckinRecordDto,
  MemberCheckinResultDto,
  MemberProfileDto,
} from '@/types/member';

/** 对齐 Core/modules/Member 用户端 Controller（/api/v1/member）；全部需登录 */

/** 会员资产 + 签到状态一次性读取 */
export async function getProfile(): Promise<MemberProfileDto> {
  return await http.get<MemberProfileDto, MemberProfileDto>('/v1/member/profile');
}

/** 无 body；checkedIn=false 表示今日已签，Core 返回 200 而非错误 */
export async function checkin(): Promise<MemberCheckinResultDto> {
  return await http.post<MemberCheckinResultDto, MemberCheckinResultDto>('/v1/member/checkin');
}

/** days 取值 1-90，默认 30；返回数组非分页 */
export async function getCheckins(days: number): Promise<MemberCheckinRecordDto[]> {
  return await http.get<MemberCheckinRecordDto[], MemberCheckinRecordDto[]>('/v1/member/checkins', {
    params: { days },
  });
}

/** 支付前确认余额 */
export async function getAccount(): Promise<MemberAccountDto> {
  return await http.get<MemberAccountDto, MemberAccountDto>('/v1/member/account');
}

/** assetType 传 'BALANCE' | 'POINTS'，省略即全部 */
export async function getFlows(
  pageIndex: number,
  pageSize: number,
  assetType?: MemberAssetType,
): Promise<PageResult<MemberAssetFlowDto>> {
  return await http.get<PageResult<MemberAssetFlowDto>, PageResult<MemberAssetFlowDto>>(
    '/v1/member/account/flows',
    { params: { pageIndex, pageSize, assetType } },
  );
}
