import { API_PATHS } from '@/config';
import { get, post } from '@/utils/request';
import type { PageResult } from '@/api/types';

/** 对齐 Core OaRequestStatuses。 */
export const OA_REQUEST_STATUS = {
  draft: 0,
  pending: 1,
  approved: 2,
  rejected: 3,
  canceled: 4,
} as const;

export const OA_REQUEST_STATUS_TEXT: Record<number, string> = {
  [OA_REQUEST_STATUS.draft]: '草稿',
  [OA_REQUEST_STATUS.pending]: '审批中',
  [OA_REQUEST_STATUS.approved]: '已通过',
  [OA_REQUEST_STATUS.rejected]: '已驳回',
  [OA_REQUEST_STATUS.canceled]: '已撤销',
};

/** 草稿可编辑、可提交、可直接撤销；审批中只能走流程撤销。 */
export function oaStatusChip(status: number): string {
  switch (status) {
    case OA_REQUEST_STATUS.pending:
      return 'is-accent';
    case OA_REQUEST_STATUS.approved:
      return 'is-on';
    case OA_REQUEST_STATUS.rejected:
      return 'is-top';
    case OA_REQUEST_STATUS.draft:
      return 'is-outline';
    default:
      return '';
  }
}

export const OA_LEAVE_TYPES = {
  annual: 'ANNUAL',
  sick: 'SICK',
  personal: 'PERSONAL',
  marriage: 'MARRIAGE',
  maternity: 'MATERNITY',
  other: 'OTHER',
} as const;

export const OA_LEAVE_TYPE_TEXT: Record<string, string> = {
  [OA_LEAVE_TYPES.annual]: '年假',
  [OA_LEAVE_TYPES.sick]: '病假',
  [OA_LEAVE_TYPES.personal]: '事假',
  [OA_LEAVE_TYPES.marriage]: '婚假',
  [OA_LEAVE_TYPES.maternity]: '产假',
  [OA_LEAVE_TYPES.other]: '其他',
};

export const OA_OVERTIME_SETTLEMENT_TYPES = {
  timeOff: 'TIME_OFF',
  payment: 'PAYMENT',
} as const;

export const OA_OVERTIME_SETTLEMENT_TEXT: Record<string, string> = {
  [OA_OVERTIME_SETTLEMENT_TYPES.timeOff]: '调休',
  [OA_OVERTIME_SETTLEMENT_TYPES.payment]: '加班费',
};

/** 三类申请共用的分页查询：status 缺省为不过滤。 */
export interface OaRequestQuery {
  status?: number;
}

export interface OaLeave {
  id: string;
  requestNo: string;
  leaveType: string;
  startAt: string;
  endAt: string;
  durationHours: number;
  reason: string;
  status: number;
  workflowInstanceId?: string;
  createdAt: string;
  approvedAt?: string;
  canceledAt?: string;
}

export interface OaTrip {
  id: string;
  requestNo: string;
  destination: string;
  startAt: string;
  endAt: string;
  reason: string;
  estimatedAmount: number;
  status: number;
  workflowInstanceId?: string;
  createdAt: string;
  approvedAt?: string;
  canceledAt?: string;
}

export interface OaOvertime {
  id: string;
  requestNo: string;
  startAt: string;
  endAt: string;
  durationMinutes: number;
  settlementType: string;
  reason: string;
  status: number;
  workflowInstanceId?: string;
  submittedAt?: string;
  approvedAt?: string;
  canceledAt?: string;
  /** 乐观并发版本：提交时随 commandId 一起回传。 */
  revision: number;
  createdAt: string;
}

export interface OaExpenseItem {
  id: string;
  expenseDate: string;
  expenseType: string;
  amount: number;
  description?: string;
}

/** 服务端附件：ContentUrl 为站内相对地址，展示前需 toFileUrl 补全。 */
export interface OaAttachment {
  relationId: string;
  fileId: string;
  fileName: string;
  contentType?: string;
  fileSize: number;
  contentUrl: string;
}

export interface OaExpense {
  id: string;
  requestNo: string;
  expenseType: string;
  totalAmount: number;
  reason: string;
  status: number;
  workflowInstanceId?: string;
  createdAt: string;
  approvedAt?: string;
  canceledAt?: string;
  items: OaExpenseItem[];
  attachments: OaAttachment[];
}

export type OaRequest = OaLeave | OaTrip | OaOvertime | OaExpense;

/** 报销费用类型：服务端是 ≤30 字自由字符串，客户端收敛为固定选项。 */
export const OA_EXPENSE_TYPES = {
  general: 'GENERAL',
  travel: 'TRAVEL',
  meal: 'MEAL',
  transport: 'TRANSPORT',
  other: 'OTHER',
} as const;

export const OA_EXPENSE_TYPE_TEXT: Record<string, string> = {
  [OA_EXPENSE_TYPES.general]: '日常',
  [OA_EXPENSE_TYPES.travel]: '差旅',
  [OA_EXPENSE_TYPES.meal]: '餐费',
  [OA_EXPENSE_TYPES.transport]: '交通',
  [OA_EXPENSE_TYPES.other]: '其他',
};

export interface SaveOaLeaveInput {
  id?: string;
  leaveType: string;
  startAt: string;
  endAt: string;
  durationHours: number;
  reason: string;
}

export interface SaveOaTripInput {
  id?: string;
  destination: string;
  startAt: string;
  endAt: string;
  reason: string;
  estimatedAmount: number;
}

export interface SaveOaOvertimeInput {
  id?: string;
  startAt: string;
  endAt: string;
  durationMinutes: number;
  settlementType: string;
  reason: string;
  expectedRevision: number;
}

export interface SaveOaExpenseItemInput {
  expenseDate: string;
  expenseType: string;
  amount: number;
  description?: string;
}

export interface SaveOaExpenseInput {
  id?: string;
  expenseType: string;
  reason: string;
  items: SaveOaExpenseItemInput[];
  fileIds: string[];
}

/** GET /api/v1/oa/dashboard：工作台聚合（待办 / 我发起 / 我的申请待处理 + 今日日程 + 最新公告）。 */
export interface OaDashboardTask {
  id: string;
  instanceId: string;
  title: string;
  category: string;
  priority: string;
  currentStep: string;
  createdAt: string;
}

export interface OaSchedule {
  id: string;
  title: string;
  description?: string;
  startAt: string;
  endAt: string;
  isAllDay: boolean;
  scheduleType: string;
  remindAt?: string;
}

export interface OaNotice {
  id: string;
  title: string;
  noticeType: string;
  isTop: boolean;
  publishAt?: string;
  expireAt?: string;
  isRead: boolean;
  createdAt: string;
}

export interface OaDashboard {
  pendingTaskCount: number;
  initiatedCount: number;
  pendingRequestCount: number;
  pendingTasks: OaDashboardTask[];
  todaySchedules: OaSchedule[];
  latestNotices: OaNotice[];
}

export function listOaLeaves(
  query: OaRequestQuery,
  pageIndex: number,
  pageSize: number
): Promise<PageResult<OaLeave>> {
  return get<PageResult<OaLeave>>(API_PATHS.oa.leaves, { pageIndex, pageSize, ...query });
}

export function listOaTrips(
  query: OaRequestQuery,
  pageIndex: number,
  pageSize: number
): Promise<PageResult<OaTrip>> {
  return get<PageResult<OaTrip>>(API_PATHS.oa.trips, { pageIndex, pageSize, ...query });
}

export function listOaOvertimes(
  query: OaRequestQuery,
  pageIndex: number,
  pageSize: number
): Promise<PageResult<OaOvertime>> {
  return get<PageResult<OaOvertime>>(API_PATHS.oa.overtimes, { pageIndex, pageSize, ...query });
}

export function listOaExpenses(
  query: OaRequestQuery,
  pageIndex: number,
  pageSize: number
): Promise<PageResult<OaExpense>> {
  return get<PageResult<OaExpense>>(API_PATHS.oa.expenses, { pageIndex, pageSize, ...query });
}

export function getOaLeave(id: string): Promise<OaLeave> {
  return get<OaLeave>(API_PATHS.oa.leave(id));
}

export function getOaTrip(id: string): Promise<OaTrip> {
  return get<OaTrip>(API_PATHS.oa.trip(id));
}

export function getOaOvertime(id: string): Promise<OaOvertime> {
  return get<OaOvertime>(API_PATHS.oa.overtime(id));
}

export function getOaExpense(id: string): Promise<OaExpense> {
  return get<OaExpense>(API_PATHS.oa.expense(id));
}

export function getOaDashboard(): Promise<OaDashboard> {
  return get<OaDashboard>(API_PATHS.oa.dashboard);
}

export function saveOaLeave(input: SaveOaLeaveInput): Promise<string> {
  return post<string>(API_PATHS.oa.saveLeave, { ...input });
}

export function saveOaTrip(input: SaveOaTripInput): Promise<string> {
  return post<string>(API_PATHS.oa.saveTrip, { ...input });
}

export function saveOaOvertime(input: SaveOaOvertimeInput): Promise<string> {
  return post<string>(API_PATHS.oa.saveOvertime, { ...input });
}

export function saveOaExpense(input: SaveOaExpenseInput): Promise<string> {
  return post<string>(API_PATHS.oa.saveExpense, { ...input });
}

export function submitOaLeave(id: string): Promise<string> {
  return post<string>(API_PATHS.oa.submitLeave(id));
}

export function submitOaTrip(id: string): Promise<string> {
  return post<string>(API_PATHS.oa.submitTrip(id));
}

/** 加班提交带幂等 CommandId 与版本：服务端按版本拒并发修改。 */
export function submitOaOvertime(id: string, commandId: string, expectedRevision: number): Promise<string> {
  return post<string>(API_PATHS.oa.submitOvertime(id), { commandId, expectedRevision });
}

export function submitOaExpense(id: string): Promise<string> {
  return post<string>(API_PATHS.oa.submitExpense(id));
}

export function cancelOaLeave(id: string): Promise<void> {
  return post<void>(API_PATHS.oa.cancelLeave(id));
}

export function cancelOaTrip(id: string): Promise<void> {
  return post<void>(API_PATHS.oa.cancelTrip(id));
}

export function cancelOaOvertime(id: string): Promise<void> {
  return post<void>(API_PATHS.oa.cancelOvertime(id));
}

export function cancelOaExpense(id: string): Promise<void> {
  return post<void>(API_PATHS.oa.cancelExpense(id));
}
