import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  OaDashboardDto,
  OaMeetingDetailDto,
  OaMeetingDto,
  OaMeetingQuery,
  OaMeetingRoomDto,
  OaNoticeDetailDto,
  OaNoticeDto,
  OaNoticeQuery,
  OaScheduleDto,
  OaScheduleQuery,
  SaveOaScheduleInput,
} from '@/types/oa';

/** 对齐 Core/modules/OA 的 OaController（/api/v1/oa），工作台/公告/日程/会议四组用户端接口 */

export async function getDashboard(): Promise<OaDashboardDto> {
  return await http.get<OaDashboardDto, OaDashboardDto>('/v1/oa/dashboard');
}

export async function getNotices(input: OaNoticeQuery): Promise<PageResult<OaNoticeDto>> {
  return await http.get<PageResult<OaNoticeDto>, PageResult<OaNoticeDto>>('/v1/oa/notices', {
    params: input,
  });
}

/** 只返回当前用户可见且仍在有效期内的公告，不可见或已过期由拦截器按 404 给文案 */
export async function getNotice(id: string): Promise<OaNoticeDetailDto> {
  return await http.get<OaNoticeDetailDto, OaNoticeDetailDto>(`/v1/oa/notices/${id}`);
}

/** 已读是幂等写入，重复调用服务端直接返回 */
export async function markNoticeRead(id: string): Promise<void> {
  await http.post<void, void>(`/v1/oa/notices/${id}/read`);
}

export async function getSchedules(input: OaScheduleQuery): Promise<OaScheduleDto[]> {
  return await http.get<OaScheduleDto[], OaScheduleDto[]>('/v1/oa/schedules', { params: input });
}

/** Core 用同一个 save 承接新增与编辑，返回条目 id */
export async function saveSchedule(input: SaveOaScheduleInput): Promise<string> {
  return await http.post<string, string>('/v1/oa/schedules/save', input);
}

export async function deleteSchedule(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/oa/schedules/${id}`);
}

export async function getMeetingRooms(): Promise<OaMeetingRoomDto[]> {
  return await http.get<OaMeetingRoomDto[], OaMeetingRoomDto[]>('/v1/oa/meeting-rooms');
}

export async function getMeetings(input: OaMeetingQuery): Promise<PageResult<OaMeetingDto>> {
  return await http.get<PageResult<OaMeetingDto>, PageResult<OaMeetingDto>>('/v1/oa/meetings', {
    params: input,
  });
}

/** 只有发起人或被邀请者能读到，其他人由拦截器按 404 给文案 */
export async function getMeeting(id: string): Promise<OaMeetingDetailDto> {
  return await http.get<OaMeetingDetailDto, OaMeetingDetailDto>(`/v1/oa/meetings/${id}`);
}

/** 取消与完成都是发起人在「已安排」状态上的单向流转，重复调用服务端会返回业务文案 */
export async function cancelMeeting(id: string): Promise<void> {
  await http.post<void, void>(`/v1/oa/meetings/${id}/cancel`);
}

export async function completeMeeting(id: string): Promise<void> {
  await http.post<void, void>(`/v1/oa/meetings/${id}/complete`);
}
