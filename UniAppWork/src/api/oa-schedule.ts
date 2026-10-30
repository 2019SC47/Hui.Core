/** 与 Core SaveOaScheduleInput 的 StringLength 对齐，服务端仍会再校验。 */
export const OA_SCHEDULE_TITLE_MAX = 200;
export const OA_SCHEDULE_TYPE_MAX = 30;
export const OA_SCHEDULE_DESCRIPTION_MAX = 1000;
export const OA_SCHEDULE_TYPE_DEFAULT = 'WORK';

export interface ScheduleDraft {
  title: string;
  scheduleType: string;
  description: string;
  isAllDay: boolean;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  remind: boolean;
  remindDate: string;
  remindTime: string;
}

export interface SchedulePayload {
  title: string;
  description: string | null;
  startAt: string;
  endAt: string;
  isAllDay: boolean;
  scheduleType: string;
  remindAt: string | null;
}

export function normalizeScheduleType(value: string): string {
  return value.trim().toUpperCase();
}

function pad(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

export function formatLocalDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 列表默认看从今天起的 30 天，结束日含当天。 */
export function defaultScheduleRange(now = new Date()): { startDate: string; endDate: string } {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 30);
  return { startDate: formatLocalDate(now), endDate: formatLocalDate(end) };
}

export function splitDateTime(value: string): { date: string; time: string } {
  return { date: value.slice(0, 10), time: value.slice(11, 16) || '00:00' };
}

function composeDateTime(date: string, time: string): string {
  return `${date}T${time}:00`;
}

export function scheduleListQuery(
  startDate: string,
  endDate: string
): { error: string } | { startAt: string; endAt: string } {
  if (!startDate || !endDate) {
    return { error: '请选择查询时段' };
  }

  const startAt = `${startDate}T00:00:00`;
  const endAt = `${endDate}T23:59:59`;
  if (endAt <= startAt) {
    return { error: '结束日期不能早于开始日期' };
  }

  return { startAt, endAt };
}

export function buildSchedulePayload(draft: ScheduleDraft): { error: string } | { payload: SchedulePayload } {
  const title = draft.title.trim();
  if (!title) {
    return { error: '请填写日程标题' };
  }
  if (title.length > OA_SCHEDULE_TITLE_MAX) {
    return { error: '日程标题不能超过 200 字' };
  }

  const scheduleType = normalizeScheduleType(draft.scheduleType);
  if (!scheduleType) {
    return { error: '请填写日程类型' };
  }
  if (scheduleType.length > OA_SCHEDULE_TYPE_MAX) {
    return { error: '日程类型不能超过 30 个字符' };
  }

  const description = draft.description.trim();
  if (description.length > OA_SCHEDULE_DESCRIPTION_MAX) {
    return { error: '说明不能超过 1000 字' };
  }

  if (!draft.startDate || !draft.endDate || (!draft.isAllDay && (!draft.startTime || !draft.endTime))) {
    return { error: '请选择日程时间' };
  }

  const startAt = draft.isAllDay ? `${draft.startDate}T00:00:00` : composeDateTime(draft.startDate, draft.startTime);
  const endAt = draft.isAllDay ? `${draft.endDate}T23:59:59` : composeDateTime(draft.endDate, draft.endTime);
  if (endAt <= startAt) {
    return { error: '结束时间必须晚于开始时间' };
  }

  let remindAt: string | null = null;
  if (draft.remind) {
    if (!draft.remindDate || !draft.remindTime) {
      return { error: '请选择提醒时间' };
    }
    remindAt = composeDateTime(draft.remindDate, draft.remindTime);
    if (remindAt > startAt) {
      return { error: '提醒时间不能晚于日程开始时间' };
    }
  }

  return {
    payload: {
      title,
      description: description || null,
      startAt,
      endAt,
      isAllDay: draft.isAllDay,
      scheduleType,
      remindAt,
    },
  };
}

/** 请求发出时的用户和当前用户不一致时，结果属于上一个账号。 */
export function sameScheduleOwner(requestUserId: string, currentUserId: string): boolean {
  return requestUserId !== '' && requestUserId === currentUserId;
}
