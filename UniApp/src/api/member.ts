import { API_PATHS } from '@/config';
import { get, post } from '@/utils/request';
import type { PageResult } from '@/api/types';

/**
 * 会员资产与签到。余额、积分、成长值一律以服务端返回为准，
 * 客户端不计算签到倍率，也不自行累加资产。
 */

/** 会员等级只有 normal / super 两档；superExpiresAt 是 UTC ISO，仅超级会员有值。 */
export interface MemberProfile {
  level: 'normal' | 'super';
  isSuper: boolean;
  superExpiresAt: string | null;
  totalCheckinCount: number;
  continuousCheckinDays: number;
  /** 'yyyy-MM-dd'，从未签到为 null。 */
  lastCheckinDate: string | null;
  checkedInToday: boolean;
  experience: number;
  growthLevel: number;
  nextLevelExperience: number;
  balance: number;
  points: number;
}

/** checkedIn=false 表示今日已签过，仍是 200，gained 全为 0，不是错误。 */
export interface CheckinResult {
  checkedIn: boolean;
  checkinDate: string;
  totalCheckinCount: number;
  continuousCheckinDays: number;
  experienceGained: number;
  pointsGained: number;
  points: number;
  experience: number;
  growthLevel: number;
}

export interface CheckinRecord {
  checkinDate: string;
  continuousDays: number;
  experienceGained: number;
  pointsGained: number;
  createdAt: string;
}

export interface MemberAccount {
  balance: number;
  points: number;
}

/** 资产类型只用于流水筛选，服务端取值是大写串。 */
export const ASSET_TYPE = {
  balance: 'BALANCE',
  points: 'POINTS',
} as const;

/** 流水业务类型是服务端枚举名字符串，展示文案集中在这里维护。 */
export const FLOW_BIZ_TYPE_TEXT: Record<string, string> = {
  CHECKIN: '每日签到',
  MALL_ORDER: '商城订单',
  ADMIN: '管理员调整',
  REFUND: '退款',
};

/** changeAmount 带符号；assetType 为 POINTS 时 balanceAfter 是积分余额。 */
export interface AccountFlow {
  id: string;
  assetType: string;
  changeAmount: number;
  balanceAfter: number;
  bizType: string;
  bizId: string | null;
  remark: string | null;
  createdAt: string;
}

export function getMemberProfile(): Promise<MemberProfile> {
  return get<MemberProfile>(API_PATHS.member.profile);
}

/** 签到无请求体，奖励数值全部取返回值。 */
export function checkin(): Promise<CheckinResult> {
  return post<CheckinResult>(API_PATHS.member.checkin);
}

/** days 取值 1-90，默认 30；返回按日期倒序的数组，不是分页结构。 */
export function listCheckins(days = 30): Promise<CheckinRecord[]> {
  return get<CheckinRecord[]>(API_PATHS.member.checkins, { days });
}

export function getMemberAccount(): Promise<MemberAccount> {
  return get<MemberAccount>(API_PATHS.member.account);
}

export function listAccountFlows(query: {
  pageIndex: number;
  pageSize: number;
  assetType?: string;
}): Promise<PageResult<AccountFlow>> {
  return get<PageResult<AccountFlow>>(API_PATHS.member.flows, { ...query });
}
