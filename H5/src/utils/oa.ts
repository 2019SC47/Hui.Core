import type { OaDashboardTaskDto, OaMeetingDto, OaScheduleDto } from '@/types/oa';

/** OA 工作台的展示与入参口径，全部为纯函数，可在 Node 里直接断言 */

const DAY = 24 * 60 * 60 * 1000;

function pad(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}

/**
 * 服务端日程与会议用的是不带时区的 timestamp 列（`DateTime.Now` 直接比较），
 * 传 Date.toISOString() 会把本地时间换成 UTC 字面量，存进去就少 8 小时。
 * 因此查询区间与保存入参统一发本地墙上时间的 ISO 片段。
 */
export function toLocalIso(value: Date, withClock = true): string {
  const ymd = `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
  if (!withClock) {
    return `${ymd}T00:00:00`;
  }
  return `${ymd}T${pad(value.getHours())}:${pad(value.getMinutes())}:00`;
}

/** 日程页的一周区间：从「今天往前到本周一」开始，覆盖 7 天，服务端按 startAt/endAt 重叠取 */
export function weekRange(now: Date): { startAt: string; endAt: string } {
  const mondayOffset = (now.getDay() + 6) % 7;
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset);
  const end = new Date(start.getTime() + 7 * DAY);
  return { startAt: toLocalIso(start, false), endAt: toLocalIso(end, false) };
}

const MEETING_STATUS_TEXT: Record<number, string> = {
  0: '已安排',
  1: '已取消',
  2: '已完成',
};

/** 服务端只写 OaMeetingStatuses 三个值，出现别的取值时不猜含义，返回空串由视图省略标记 */
export function meetingStatusText(status: number): string {
  return MEETING_STATUS_TEXT[status] ?? '';
}

export function isMeetingOrganizer(meeting: OaMeetingDto, userId: string | null): boolean {
  return !!userId && meeting.organizerUserId === userId;
}

/** 取消与完成都只允许发起人在「已安排」上操作，服务端同口径，按钮不先亮再报错 */
export function canFinishMeeting(meeting: OaMeetingDto, userId: string | null): boolean {
  return meeting.status === 0 && isMeetingOrganizer(meeting, userId);
}

const SCHEDULE_TYPE_TEXT: Record<string, string> = {
  WORK: '工作',
  PERSONAL: '个人',
  MEETING: '会议',
};

/**
 * schedule_type 是 varchar(30) 自由值，服务端只对已知默认值 WORK 负责，
 * 所以这里只做「认得的顺手翻译」，其它原样显示，不假装存在完整字典。
 */
export function scheduleTypeText(value: string): string {
  if (!value) {
    return '';
  }
  return SCHEDULE_TYPE_TEXT[value.toUpperCase()] ?? value;
}

export function scheduleTimeText(item: OaScheduleDto): string {
  if (item.isAllDay) {
    return '全天';
  }
  const start = new Date(item.startAt);
  const end = new Date(item.endAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return '';
  }
  const clock = (value: Date) => `${pad(value.getHours())}:${pad(value.getMinutes())}`;
  return `${clock(start)} - ${clock(end)}`;
}

const DATE_TEXT = (value: Date) =>
  `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
const CLOCK_TEXT = (value: Date) => `${pad(value.getHours())}:${pad(value.getMinutes())}`;

/**
 * 会议时间行：同一天只写一次日期，跨天给出两端完整时间，避免「09:00 - 10:00」看不出是几号。
 * 服务端给的是无时区 timestamp，按本地墙上时间读，与新建会议时提交的口径一致。
 */
export function meetingTimeText(startAt: string, endAt: string): string {
  const start = new Date(startAt);
  const end = new Date(endAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return '';
  }
  if (start.toDateString() === end.toDateString()) {
    return `${DATE_TEXT(start)} ${CLOCK_TEXT(start)} - ${CLOCK_TEXT(end)}`;
  }
  return `${DATE_TEXT(start)} ${CLOCK_TEXT(start)} → ${DATE_TEXT(end)} ${CLOCK_TEXT(end)}`;
}

const WEEK_TEXT = ['日', '一', '二', '三', '四', '五', '六'];

/** 日程分组标题：10-03 周五；跨年时补年份，避免翻到明年的同一 MM-DD 分不出 */
export function dayLabel(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const md = `${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return date.getFullYear() === new Date().getFullYear()
    ? `${md} 周${WEEK_TEXT[date.getDay()]}`
    : `${date.getFullYear()}-${md} 周${WEEK_TEXT[date.getDay()]}`;
}

const REQUEST_BIZ_TEXT: Record<string, string> = {  'oa.leave': '请假',
  'oa.trip': '出差',
  'oa.expense': '报销',
  'oa.overtime': '加班',
  'oa.seal': '用印',
  'oa.supply': '办公用品',
  'oa.certificate-loan': '证照借用',
  'oa.asset-loan': '资产借用',
  'oa.vehicle': '用车',
  'oa.visitor': '访客',
};

/** 待办的 category 由服务端填实例的 BizType，取自 OaWorkflowBizTypes 十个常量 */
export function requestBizText(category: string): string {
  return REQUEST_BIZ_TEXT[category] ?? REQUEST_BIZ_TEXT[category.toLowerCase()] ?? category;
}

const PRIORITY_TEXT: Record<string, string> = {
  normal: '常规',
  urgent: '加急',
};

/** WorkflowPriorities 只有 normal / urgent，未知值原样显示 */
export function taskPriorityText(priority: string): string {
  if (!priority) {
    return '';
  }
  return PRIORITY_TEXT[priority.toLowerCase()] ?? priority;
}

/** 待办行标题：服务端 Title 已含业务单名，这里只补业务类型，避免两列重复 */
export function taskLineOf(task: OaDashboardTaskDto): string {
  const biz = requestBizText(task.category);
  return biz && !task.title.includes(biz) ? `${biz} · ${task.title}` : task.title;
}

export interface OaDashboardCount {
  label: string;
  value: number;
  hint: string;
}

/**
 * 三个计数各自的服务端口径：待办是 Workflow 待我处理的实例数，我发起是 Workflow 里我提交的实例数，
 * 审批中申请只统计请假/出差/报销三类（Core 的 PendingRequestCount 就是这个并集，不含加班等）。
 */
export function dashboardCounts(dashboard: {
  pendingTaskCount: number;
  initiatedCount: number;
  pendingRequestCount: number;
}): OaDashboardCount[] {
  return [
    { label: '待我处理', value: dashboard.pendingTaskCount, hint: '流程里等我办理的待办' },
    { label: '我发起的', value: dashboard.initiatedCount, hint: '我提交的流程实例' },
    { label: '审批中的请假/出差/报销', value: dashboard.pendingRequestCount, hint: '仅这三类申请在途' },
  ];
}
