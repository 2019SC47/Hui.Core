import http from '@/api/http';
import type { CursorPage } from '@/composables/useCursorList';

import type {
  CircleCursorResultDto,
  CircleDto,
  CircleJoinRequestDto,
  CircleJoinResultDto,
  CircleMemberCursorResultDto,
  CircleMemberDto,
  CreateCircleInput,
  UpdateCircleInput,
} from '@/types/circle';
import { decodeCursor, encodeCursor } from '@/utils/topic';
import { CIRCLE_CURSOR_KEYS, CIRCLE_MEMBER_CURSOR_KEYS, CIRCLE_PAGE_SIZE } from '@/utils/circle';

/**
 * 对齐 Core CircleController（/api/v2/circles）。
 * 列表与成员都是 (时间, Id) 双键游标流：没有页码也没有 totalCount，是否到底只认服务端 hasMore。
 */

export interface CircleListQuery {
  keyword?: string;
  /** Core 在未登录时对 joinedOnly 的授权口径与 followedOnly 同类，页面上挂在登录闸后 */
  joinedOnly?: boolean;
}

export async function getCircles(
  query: CircleListQuery,
  cursor: string | null = null,
  limit = CIRCLE_PAGE_SIZE,
): Promise<CursorPage<CircleDto>> {
  const keys = decodeCursor(cursor, CIRCLE_CURSOR_KEYS);
  const page = await http.get<CircleCursorResultDto, CircleCursorResultDto>('/v2/circles', {
    params: {
      keyword: query.keyword || undefined,
      joinedOnly: query.joinedOnly || undefined,
      beforeCreatedAt: keys?.beforeCreatedAt,
      beforeId: keys?.beforeId,
      limit,
    },
  });
  return {
    items: page.items,
    // hasMore=false 时不发游标，van-list 自然到底；空游标在 useCursorList 里等价于到底
    nextCursor: page.hasMore ? encodeCursor([page.nextBeforeCreatedAt, page.nextBeforeId]) : null,
  };
}

/** 不存在 / 已关闭 / disabled 的圈子 Core 走 SuccessOrNotFound，直接 404 */
export async function getCircle(id: string): Promise<CircleDto> {
  return await http.get<CircleDto, CircleDto>(`/v2/circles/${id}`);
}

export async function getCircleMembers(
  id: string,
  cursor: string | null = null,
  limit = CIRCLE_PAGE_SIZE,
): Promise<CursorPage<CircleMemberDto>> {
  const keys = decodeCursor(cursor, CIRCLE_MEMBER_CURSOR_KEYS);
  const page = await http.get<CircleMemberCursorResultDto, CircleMemberCursorResultDto>(`/v2/circles/${id}/members`, {
    params: {
      beforeJoinedAt: keys?.beforeJoinedAt,
      beforeUserId: keys?.beforeUserId,
      limit,
    },
  });
  return {
    items: page.items,
    nextCursor: page.hasMore ? encodeCursor([page.nextBeforeJoinedAt, page.nextBeforeUserId]) : null,
  };
}

/** 加入：open 直接进（state=joined），application 生成待审申请（state=pending） */
export async function joinCircle(id: string, message?: string): Promise<CircleJoinResultDto> {
  return await http.post<CircleJoinResultDto, CircleJoinResultDto>(`/v2/circles/${id}/join`, {
    message: message || undefined,
  });
}

export async function leaveCircle(id: string): Promise<void> {
  await http.post(`/v2/circles/${id}/leave`);
}

/** 待审加入申请：仅圈主与管理员可见，Core 一次最多回 50 条且不带游标 */
export async function getCircleJoinRequests(id: string): Promise<CircleJoinRequestDto[]> {
  return await http.get<CircleJoinRequestDto[], CircleJoinRequestDto[]>(`/v2/circles/${id}/join-requests`);
}

export async function reviewCircleJoinRequest(id: string, requestId: string, approve: boolean): Promise<void> {
  await http.post(`/v2/circles/${id}/join-requests/${requestId}/review`, { approve });
}

export async function changeCircleMemberRole(id: string, userId: string, roleCode: string): Promise<void> {
  await http.put(`/v2/circles/${id}/members/${userId}/role`, { roleCode });
}

export async function removeCircleMember(id: string, userId: string): Promise<void> {
  await http.delete(`/v2/circles/${id}/members/${userId}`);
}

/** 新建返回圈子 Id；编码建了之后改不了 */
export async function createCircle(input: CreateCircleInput): Promise<string> {
  return await http.post<string, string>('/v2/circles', input);
}

/** 更新是整行覆盖 + revision CAS：没带的字段也会被覆盖，调用方必须回显当前值 */
export async function updateCircle(id: string, input: UpdateCircleInput): Promise<void> {
  await http.put(`/v2/circles/${id}`, input);
}

/** 关闭圈子：仅圈主，带 revision CAS，服务端会把 status 置 closed */
export async function closeCircle(id: string, expectedRevision: number): Promise<void> {
  await http.post(`/v2/circles/${id}/close`, { expectedRevision });
}

/** 转让圈主：仅圈主，新圈主必须是圈子成员，带 revision CAS */
export async function transferCircleOwner(
  id: string,
  newOwnerUserId: string,
  expectedRevision: number,
): Promise<void> {
  await http.post(`/v2/circles/${id}/owner/transfer`, { newOwnerUserId, expectedRevision });
}

/** 本圈当前绑定的主投票 Id；未绑定或无权查看时服务端回 null */
export async function getCircleLatestPoll(id: string): Promise<string | null> {
  return await http.get<string | null, string | null>(`/v2/circles/${id}/polls/latest`);
}

/** 把已有投票绑为圈子主投票：绑定授权由 Core 的投票绑定服务判定 */
export async function bindCirclePoll(id: string, pollId: string): Promise<void> {
  await http.post(`/v2/circles/${id}/polls/${pollId}`);
}
