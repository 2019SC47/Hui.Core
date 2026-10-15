/** 对齐 Core CircleDtos.cs（/api/v2/circles）。 */

export interface CircleDto {
  id: string;
  ownerUserId: string;
  code: string;
  name: string;
  description?: string | null;
  avatarFileId?: string | null;
  coverFileId?: string | null;
  /** public / unlisted / private */
  visibility: string;
  /** open / application / invite */
  joinPolicy: string;
  /** active / closed / disabled */
  status: string;
  memberCount: number;
  revision: number;
  isMember: boolean;
  myRole?: string | null;
  createdAt: string;
  updatedAt?: string | null;
}

export interface CircleCursorResultDto {
  items: CircleDto[];
  nextBeforeCreatedAt?: string | null;
  nextBeforeId?: string | null;
  hasMore: boolean;
}

export interface CircleMemberDto {
  userId: string;
  roleCode: string;
  joinedAt: string;
}

export interface CircleMemberCursorResultDto {
  items: CircleMemberDto[];
  nextBeforeJoinedAt?: string | null;
  nextBeforeUserId?: string | null;
  hasMore: boolean;
}

export interface CircleJoinResultDto {
  /** joined（已加入）/ pending（申请待审，invite 圈子不会走到这里） */
  state: string;
  requestId?: string | null;
}

export interface CircleJoinRequestDto {
  id: string;
  userId: string;
  message?: string | null;
  status: string;
  handledBy?: string | null;
  handledAt?: string | null;
  createdAt: string;
}

export interface CreateCircleInput {
  code: string;
  name: string;
  description?: string | null;
  avatarFileId?: string | null;
  coverFileId?: string | null;
  visibility: string;
  joinPolicy: string;
}

export interface UpdateCircleInput extends Omit<CreateCircleInput, 'code'> {
  expectedRevision: number;
}
