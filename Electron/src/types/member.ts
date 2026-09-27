/** 对齐 Core/modules/Member 用户端 DTO（/api/v1/member） */

export interface MemberProfileDto {
  /** normal / super，见 Core MemberLevels */
  level: string;
  isSuper: boolean;
  superExpiresAt: string | null;
  totalCheckinCount: number;
  continuousCheckinDays: number;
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

export interface MemberAccountFlowQuery {
  pageIndex?: number;
  pageSize?: number;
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
