/** 与 Core /api/v1/member 用户端 Controller 一一对应；字段均为 JSON camelCase */

export type MemberLevelType = 'normal' | 'super';

/** GET /v1/member/profile 一次拿全的会员资产视图 */
export interface MemberProfileDto {
  level: MemberLevelType;
  isSuper: boolean;
  /** 超级会员到期时间，ISO UTC 串；非超级为 null */
  superExpiresAt: string | null;
  totalCheckinCount: number;
  continuousCheckinDays: number;
  /** 最近一次签到日，Core 给 'yyyy-MM-dd' */
  lastCheckinDate: string | null;
  checkedInToday: boolean;
  experience: number;
  growthLevel: number;
  nextLevelExperience: number;
  balance: number;
  points: number;
}

/** POST /v1/member/checkin 返回本次签到后的最新状态；checkedIn=false 表示今日已签（200，非错误） */
export interface MemberCheckinResultDto {
  checkedIn: boolean;
  checkinDate: string;
  totalCheckinCount: number;
  continuousCheckinDays: number;
  /** 固定 10，由 Core 决定 */
  experienceGained: number;
  /** 本次获得积分，Core 按倍率算好；已签时均为 0 */
  pointsGained: number;
  points: number;
  experience: number;
  growthLevel: number;
}

/** GET /v1/member/checkins?days= 返回签到记录数组（非分页） */
export interface MemberCheckinRecordDto {
  checkinDate: string;
  continuousDays: number;
  experienceGained: number;
  pointsGained: number;
  createdAt: string;
}

/** GET /v1/member/account 只回余额与积分，支付前确认用 */
export interface MemberAccountDto {
  balance: number;
  points: number;
}

export type MemberAssetType = 'BALANCE' | 'POINTS';
export type MemberFlowBizType = 'CHECKIN' | 'MALL_ORDER' | 'ADMIN' | 'REFUND';

/** GET /v1/member/account/flows 资产流水一条；changeAmount 有符号 */
export interface MemberAssetFlowDto {
  id: string;
  assetType: MemberAssetType;
  changeAmount: number;
  /** POINTS 时为变更后积分，BALANCE 时为变更后余额 */
  balanceAfter: number;
  bizType: MemberFlowBizType;
  bizId: string | null;
  remark: string | null;
  createdAt: string;
}
