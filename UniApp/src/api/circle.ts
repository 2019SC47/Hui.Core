import { API_PATHS } from '@/config';
import { del, get, post, put } from '@/utils/request';
import type { CursorFeed } from '@/composables/use-cursor-list';
import { decodeCursor, encodeCursor } from '@/utils/topic';
import { CIRCLE_CURSOR_KEYS, CIRCLE_MEMBER_CURSOR_KEYS, CIRCLE_PAGE_SIZE } from '@/utils/circle';

/**
 * 对齐 Core CircleController（/api/v2/circles，CircleDtos.cs）。
 * 列表与成员都是 (时间, Id) 双键游标流：没有页码也没有 totalCount，是否到底只认服务端 hasMore。
 */

export interface Circle {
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

export interface CircleMember {
  userId: string;
  roleCode: string;
  joinedAt: string;
}

export interface CircleJoinResult {
  /** joined（已加入）/ pending（申请待审） */
  state: string;
  requestId?: string | null;
}

export interface CircleJoinRequest {
  id: string;
  userId: string;
  message?: string | null;
  status: string;
  handledBy?: string | null;
  handledAt?: string | null;
  createdAt: string;
}

export interface SaveCircleInput {
  name: string;
  description?: string | null;
  avatarFileId?: string | null;
  coverFileId?: string | null;
  visibility: string;
  joinPolicy: string;
}

function toQuery(params: Record<string, string | number | boolean | undefined>): string {
  const parts = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => `${key}=${String(value)}`);
  return parts.length ? `?${parts.join('&')}` : '';
}

export function listCircles(
  query: { keyword?: string; joinedOnly?: boolean },
  cursor?: string
): Promise<CursorFeed<Circle>> {
  const keys = decodeCursor(cursor, CIRCLE_CURSOR_KEYS);

  return get<CircleCursorFeed>(
    `${API_PATHS.circle.list}${toQuery({
      keyword: query.keyword || undefined,
      joinedOnly: query.joinedOnly ? 'true' : undefined,
      beforeCreatedAt: keys?.beforeCreatedAt,
      beforeId: keys?.beforeId,
      limit: CIRCLE_PAGE_SIZE,
    })}`
  ).then((page) => ({
    items: page.items,
    nextCursor: page.hasMore ? encodeCursor([page.nextBeforeCreatedAt, page.nextBeforeId]) : undefined,
  }));
}

export interface CircleCursorFeed {
  items: Circle[];
  nextBeforeCreatedAt?: string | null;
  nextBeforeId?: string | null;
  hasMore: boolean;
}

/** 不存在 / 已关闭 / disabled 的圈子 Core 走 SuccessOrNotFound，直接 404 */
export function getCircle(id: string): Promise<Circle> {
  return get<Circle>(API_PATHS.circle.detail(id));
}

export function listCircleMembers(id: string, cursor?: string): Promise<CursorFeed<CircleMember>> {
  const keys = decodeCursor(cursor, CIRCLE_MEMBER_CURSOR_KEYS);

  return get<CircleMemberCursorFeed>(
    `${API_PATHS.circle.members(id)}${toQuery({
      beforeJoinedAt: keys?.beforeJoinedAt,
      beforeUserId: keys?.beforeUserId,
      limit: CIRCLE_PAGE_SIZE,
    })}`
  ).then((page) => ({
    items: page.items,
    nextCursor: page.hasMore ? encodeCursor([page.nextBeforeJoinedAt, page.nextBeforeUserId]) : undefined,
  }));
}

export interface CircleMemberCursorFeed {
  items: CircleMember[];
  nextBeforeJoinedAt?: string | null;
  nextBeforeUserId?: string | null;
  hasMore: boolean;
}

/** 加入：open 直接进（state=joined），application 生成待审申请（state=pending） */
export function joinCircle(id: string, message?: string): Promise<CircleJoinResult> {
  return post<CircleJoinResult>(API_PATHS.circle.join(id), { message: message || undefined });
}

export function leaveCircle(id: string): Promise<void> {
  return post<void>(API_PATHS.circle.leave(id));
}

/** 新建返回圈子 Id；编码建了之后改不了 */
export function createCircle(input: SaveCircleInput & { code: string }): Promise<string> {
  return post<string>(API_PATHS.circle.list, { ...input });
}

/** 更新是整行覆盖 + revision CAS：没带的字段也会被覆盖，调用方必须回显当前值 */
export function updateCircle(id: string, input: SaveCircleInput & { expectedRevision: number }): Promise<void> {
  return put<void>(API_PATHS.circle.detail(id), { ...input });
}

/** 待审加入申请：仅圈主与管理员可见，Core 一次最多回 50 条且不带游标 */
export function listCircleJoinRequests(id: string): Promise<CircleJoinRequest[]> {
  return get<CircleJoinRequest[]>(API_PATHS.circle.joinRequests(id));
}

export function reviewCircleJoinRequest(id: string, requestId: string, approve: boolean): Promise<void> {
  return post<void>(API_PATHS.circle.review(id, requestId), { approve });
}

export function changeCircleMemberRole(id: string, userId: string, roleCode: string): Promise<void> {
  return put<void>(API_PATHS.circle.memberRole(id, userId), { roleCode });
}

export function removeCircleMember(id: string, userId: string): Promise<void> {
  return del<void>(API_PATHS.circle.memberRemove(id, userId));
}

/** 关闭圈子：仅圈主，带 revision CAS */
export function closeCircle(id: string, expectedRevision: number): Promise<void> {
  return post<void>(API_PATHS.circle.close(id), { expectedRevision });
}

/** 转让圈主：仅圈主，新圈主必须是圈子成员，带 revision CAS */
export function transferCircleOwner(id: string, newOwnerUserId: string, expectedRevision: number): Promise<void> {
  return post<void>(API_PATHS.circle.transferOwner(id), { newOwnerUserId, expectedRevision });
}

/** 圈子当前主投票 Id；未绑定或无权查看时回 null */
export function getCircleLatestPoll(id: string): Promise<string | null> {
  return get<string | null>(API_PATHS.circle.latestPoll(id));
}

/** 把已有投票绑为圈子主投票：授权由 Core 的投票绑定服务判定 */
export function bindCirclePoll(id: string, pollId: string): Promise<void> {
  return post<void>(API_PATHS.circle.bindPoll(id, pollId));
}
