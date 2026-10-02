import type { PageRequest } from '@/types/api';

/** 与 Core/modules/Member 用户端 DTO 一一对应（docs/会员与签到接口对接.md，字段以源码 MemberDtos.cs 为准） */

export interface MemberProfileDto {
  /** normal=平台会员 super=超级会员 */
  level: string;
  isSuper: boolean;
  superExpiresAt: string | null;
  totalCheckinCount: number;
  continuousCheckinDays: number;
  /** yyyy-MM-dd */
  lastCheckinDate: string | null;
  checkedInToday: boolean;
  experience: number;
  growthLevel: number;
  nextLevelExperience: number;
  balance: number;
  points: number;
}

export interface MemberCheckinResultDto {
  checkedIn: boolean;
  /** yyyy-MM-dd */
  checkinDate: string;
  totalCheckinCount: number;
  continuousCheckinDays: number;
  experienceGained: number;
  pointsGained: number;
  points: number;
  experience: number;
  growthLevel: number;
}

export interface MemberCheckinDto {
  /** yyyy-MM-dd */
  checkinDate: string;
  continuousDays: number;
  experienceGained: number;
  pointsGained: number;
  createdAt: string;
}

export interface MemberAccountDto {
  balance: number;
  points: number;
}

export interface MemberAccountFlowQuery extends PageRequest {
  /** balance | points */
  assetType?: string;
}

export interface MemberAccountFlowDto {
  id: string;
  assetType: string;
  changeAmount: number;
  balanceAfter: number;
  bizType: string;
  bizId: string | null;
  remark: string | null;
  createdAt: string;
}
