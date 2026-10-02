/**
 * 对齐 Core/modules/OA 的 OaController / OaCirculationController 等用户端契约（/api/v1/oa），
 * 类级 [Authorize]，全部需要登录。字段以 OaDtos.cs 为准，不新增服务端没有的属性。
 */

export interface OaNoticeDto {
  id: string;
  title: string;
  /** 服务端是 varchar(30) 自由值，默认 GENERAL，没有字典表约束 */
  noticeType: string;
  isTop: boolean;
  publishAt: string | null;
  expireAt: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface OaNoticeDetailDto extends OaNoticeDto {
  content: string;
}

export interface OaNoticeQuery {
  pageIndex: number;
  pageSize: number;
  noticeType?: string;
}

export interface OaScheduleDto {
  id: string;
  title: string;
  description: string | null;
  startAt: string;
  endAt: string;
  isAllDay: boolean;
  /** varchar(30) 自由值，服务端默认 WORK */
  scheduleType: string;
  remindAt: string | null;
}

export interface SaveOaScheduleInput {
  id?: string;
  title: string;
  description?: string;
  startAt: string;
  endAt: string;
  isAllDay: boolean;
  scheduleType: string;
  remindAt?: string | null;
}

export interface OaScheduleQuery {
  startAt?: string;
  endAt?: string;
}

export interface OaMeetingRoomDto {
  id: string;
  name: string;
  location: string;
  capacity: number;
  equipment: string | null;
  description: string | null;
}

export interface OaMeetingDto {
  id: string;
  title: string;
  /** 每次编辑/取消都会 +1，服务端用它做乐观并发 */
  revision: number;
  organizerUserId: string;
  roomId: string | null;
  roomName: string | null;
  roomLocation: string | null;
  startAt: string;
  endAt: string;
  /** OaMeetingStatuses：0 已安排 / 1 已取消 / 2 已完成 */
  status: number;
  createdAt: string;
}

export interface OaMeetingMemberDto {
  userId: string;
  /** ORGANIZER / PARTICIPANT */
  memberType: string;
  attendanceStatus: number;
}

export interface OaMeetingDetailDto extends OaMeetingDto {
  description: string | null;
  minutes: string | null;
  members: OaMeetingMemberDto[];
}

export interface OaMeetingQuery {
  pageIndex: number;
  pageSize: number;
  startAt?: string;
  endAt?: string;
  status?: number;
}

export interface OaDashboardTaskDto {
  id: string;
  instanceId: string;
  title: string;
  category: string;
  priority: string;
  currentStep: string;
  createdAt: string;
}

/** GET /api/v1/oa/dashboard：三个计数 + 四段预览，全部由服务端算好 */
export interface OaDashboardDto {
  pendingTaskCount: number;
  initiatedCount: number;
  pendingRequestCount: number;
  pendingTasks: OaDashboardTaskDto[];
  todaySchedules: OaScheduleDto[];
  upcomingMeetings: OaMeetingDto[];
  latestNotices: OaNoticeDto[];
}
