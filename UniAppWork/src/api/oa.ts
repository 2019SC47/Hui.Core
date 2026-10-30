import { API_PATHS } from '@/config';
import { del, get, post } from '@/utils/request';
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

export type OaRequest =
  | OaLeave
  | OaTrip
  | OaOvertime
  | OaExpense
  | OaVehicleRequest
  | OaSealRequest
  | OaSupplyRequest
  | OaVisitorRequest
  | OaCertificateLoan
  | OaAssetLoan;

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

export interface OaScheduleQuery {
  startAt?: string;
  endAt?: string;
}

export interface SaveOaScheduleInput {
  id?: string;
  title: string;
  description?: string | null;
  startAt: string;
  endAt: string;
  isAllDay: boolean;
  scheduleType: string;
  remindAt?: string | null;
}

export function listOaSchedules(query: OaScheduleQuery = {}): Promise<OaSchedule[]> {
  return get<OaSchedule[]>(API_PATHS.oa.schedules, { ...query });
}

export function saveOaSchedule(input: SaveOaScheduleInput): Promise<string> {
  const body: Record<string, unknown> = {
    title: input.title,
    description: input.description ?? null,
    startAt: input.startAt,
    endAt: input.endAt,
    isAllDay: input.isAllDay,
    scheduleType: input.scheduleType,
    remindAt: input.remindAt ?? null,
  };
  if (input.id) {
    body.id = input.id;
  }
  return post<string>(API_PATHS.oa.saveSchedule, body);
}

export function deleteOaSchedule(id: string): Promise<void> {
  return del<void>(API_PATHS.oa.schedule(id));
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

/* ===== UW2 第三批：用车 / 用印 / 物资 / 访客（四类申请，提交均为 commandId + expectedRevision）===== */

/** 通用执行状态：PENDING 待执行，其余值服务端按业务下发，展示时原样透出。 */
export const OA_EXECUTION_STATUS_TEXT: Record<string, string> = {
  PENDING: '待执行',
  USED: '已用印',
  ISSUED: '已发放',
  ARRIVED: '已到访',
  LEFT: '已离开',
};

export interface OaVehicleOption {
  id: string;
  plateNo: string;
  name: string;
  capacity: number;
}

export interface OaVehicleRequest {
  id: string;
  requestNo: string;
  vehicleId?: string;
  vehiclePlateNo?: string;
  vehicleName?: string;
  startAt: string;
  endAt: string;
  destination: string;
  passengerCount: number;
  purpose: string;
  bookingId?: string;
  status: number;
  workflowInstanceId?: string;
  revision: number;
  createdAt: string;
}

export interface SaveOaVehicleRequestInput {
  id?: string;
  vehicleId?: string;
  startAt: string;
  endAt: string;
  destination: string;
  passengerCount: number;
  purpose: string;
  expectedRevision: number;
}

export interface OaSealOption {
  id: string;
  code: string;
  name: string;
}

export interface OaSealRequest {
  id: string;
  requestNo: string;
  sealId: string;
  sealCode: string;
  sealName: string;
  documentTitle: string;
  copies: number;
  purpose: string;
  status: number;
  executionStatus: string;
  workflowInstanceId?: string;
  revision: number;
  createdAt: string;
}

export interface SaveOaSealRequestInput {
  id?: string;
  sealId: string;
  documentTitle: string;
  copies: number;
  purpose: string;
  expectedRevision: number;
}

export interface OaSupplyOption {
  id: string;
  code: string;
  name: string;
  unit: string;
  balanceQty: number;
}

export interface OaSupplyRequestItem {
  id: string;
  lineNo: number;
  supplyId: string;
  supplyCode: string;
  supplyName: string;
  unit: string;
  quantity: number;
  issuedQuantity: number;
}

export interface OaSupplyRequest {
  id: string;
  requestNo: string;
  purpose: string;
  status: number;
  executionStatus: string;
  workflowInstanceId?: string;
  revision: number;
  createdAt: string;
  items: OaSupplyRequestItem[];
}

export interface SaveOaSupplyRequestInput {
  id?: string;
  purpose: string;
  expectedRevision: number;
  items: Array<{ supplyId: string; quantity: number }>;
}

export interface OaVisitorHostOption {
  id: string;
  name: string;
}

export interface OaVisitorRequest {
  id: string;
  requestNo: string;
  visitorName: string;
  contact?: string;
  hostEmployeeId: string;
  hostEmployeeName: string;
  startAt: string;
  endAt: string;
  purpose: string;
  status: number;
  executionStatus: string;
  workflowInstanceId?: string;
  revision: number;
  createdAt: string;
}

export interface SaveOaVisitorRequestInput {
  id?: string;
  visitorName: string;
  contact?: string;
  hostEmployeeId: string;
  startAt: string;
  endAt: string;
  purpose: string;
  expectedRevision: number;
}

export function listOaVehicleRequests(
  query: OaRequestQuery,
  pageIndex: number,
  pageSize: number
): Promise<PageResult<OaVehicleRequest>> {
  return get<PageResult<OaVehicleRequest>>(API_PATHS.oa.vehicles, { pageIndex, pageSize, ...query });
}

export function listOaSealRequests(
  query: OaRequestQuery,
  pageIndex: number,
  pageSize: number
): Promise<PageResult<OaSealRequest>> {
  return get<PageResult<OaSealRequest>>(API_PATHS.oa.seals, { pageIndex, pageSize, ...query });
}

export function listOaSupplyRequests(
  query: OaRequestQuery,
  pageIndex: number,
  pageSize: number
): Promise<PageResult<OaSupplyRequest>> {
  return get<PageResult<OaSupplyRequest>>(API_PATHS.oa.supplies, { pageIndex, pageSize, ...query });
}

export function listOaVisitorRequests(
  query: OaRequestQuery,
  pageIndex: number,
  pageSize: number
): Promise<PageResult<OaVisitorRequest>> {
  return get<PageResult<OaVisitorRequest>>(API_PATHS.oa.visitors, { pageIndex, pageSize, ...query });
}

export function getVehicleOptions(): Promise<OaVehicleOption[]> {
  return get<OaVehicleOption[]>(API_PATHS.oa.vehicleOptions);
}

export function getSealOptions(): Promise<OaSealOption[]> {
  return get<OaSealOption[]>(API_PATHS.oa.sealOptions);
}

export function getSupplyOptions(): Promise<OaSupplyOption[]> {
  return get<OaSupplyOption[]>(API_PATHS.oa.supplyOptions);
}

export function getVisitorHosts(): Promise<OaVisitorHostOption[]> {
  return get<OaVisitorHostOption[]>(API_PATHS.oa.visitorHosts);
}

export function getOaVehicleRequest(id: string): Promise<OaVehicleRequest> {
  return get<OaVehicleRequest>(API_PATHS.oa.vehicle(id));
}

export function getOaSealRequest(id: string): Promise<OaSealRequest> {
  return get<OaSealRequest>(API_PATHS.oa.seal(id));
}

export function getOaSupplyRequest(id: string): Promise<OaSupplyRequest> {
  return get<OaSupplyRequest>(API_PATHS.oa.supply(id));
}

export function getOaVisitorRequest(id: string): Promise<OaVisitorRequest> {
  return get<OaVisitorRequest>(API_PATHS.oa.visitor(id));
}

export function saveOaVehicleRequest(input: SaveOaVehicleRequestInput): Promise<string> {
  return post<string>(API_PATHS.oa.saveVehicle, { ...input });
}

export function saveOaSealRequest(input: SaveOaSealRequestInput): Promise<string> {
  return post<string>(API_PATHS.oa.saveSeal, { ...input });
}

export function saveOaSupplyRequest(input: SaveOaSupplyRequestInput): Promise<string> {
  return post<string>(API_PATHS.oa.saveSupply, { ...input });
}

export function saveOaVisitorRequest(input: SaveOaVisitorRequestInput): Promise<string> {
  return post<string>(API_PATHS.oa.saveVisitor, { ...input });
}

/** 四类申请的提交统一带幂等 CommandId 与乐观版本。 */
export function submitOaCommandedRequest(type: 'vehicle' | 'seal' | 'supply' | 'visitor', id: string, commandId: string, expectedRevision: number): Promise<string> {
  const url = {
    vehicle: API_PATHS.oa.submitVehicle(id),
    seal: API_PATHS.oa.submitSeal(id),
    supply: API_PATHS.oa.submitSupply(id),
    visitor: API_PATHS.oa.submitVisitor(id),
  }[type];
  return post<string>(url, { commandId, expectedRevision });
}

export function cancelOaVehicleRequest(id: string): Promise<void> {
  return post<void>(API_PATHS.oa.cancelVehicle(id));
}

export function cancelOaSealRequest(id: string): Promise<void> {
  return post<void>(API_PATHS.oa.cancelSeal(id));
}

export function cancelOaSupplyRequest(id: string): Promise<void> {
  return post<void>(API_PATHS.oa.cancelSupply(id));
}

export function cancelOaVisitorRequest(id: string): Promise<void> {
  return post<void>(API_PATHS.oa.cancelVisitor(id));
}

/* ===== UW2 收尾批次：证照借用 / 资产借用（借出与归还是保管员动作，服务端按 KeeperEmployeeId 强校验）===== */

export const OA_LOAN_EXECUTION_STATUS_TEXT: Record<string, string> = {
  PENDING: '待借出',
  BORROWED: '已借出',
  RETURNED: '已归还',
};

export interface OaCertificateOption {
  id: string;
  code: string;
  name: string;
  expiresOn?: string;
}

export interface OaCertificateLoan {
  id: string;
  requestNo: string;
  certificateId: string;
  certificateCode: string;
  certificateName: string;
  expiresOn?: string;
  expectedReturnAt: string;
  status: number;
  executionStatus: string;
  workflowInstanceId?: string;
  revision: number;
  createdAt: string;
}

export interface SaveOaCertificateLoanInput {
  id?: string;
  certificateId: string;
  expectedReturnAt: string;
  expectedRevision: number;
}

export interface OaAssetOption {
  id: string;
  assetNo: string;
  name: string;
  specification?: string;
}

export interface OaAssetLoan {
  id: string;
  requestNo: string;
  assetId: string;
  assetNo: string;
  assetName: string;
  specification?: string;
  purpose: string;
  expectedReturnAt: string;
  status: number;
  executionStatus: string;
  workflowInstanceId?: string;
  revision: number;
  createdAt: string;
}

export interface SaveOaAssetLoanInput {
  id?: string;
  assetId: string;
  purpose: string;
  expectedReturnAt: string;
  expectedRevision: number;
}

export function listOaCertificateLoans(
  query: OaRequestQuery,
  pageIndex: number,
  pageSize: number
): Promise<PageResult<OaCertificateLoan>> {
  return get<PageResult<OaCertificateLoan>>(API_PATHS.oa.certificatesLoans, { pageIndex, pageSize, ...query });
}

export function listOaAssetLoans(
  query: OaRequestQuery,
  pageIndex: number,
  pageSize: number
): Promise<PageResult<OaAssetLoan>> {
  return get<PageResult<OaAssetLoan>>(API_PATHS.oa.assetsLoans, { pageIndex, pageSize, ...query });
}

export function getCertificateOptions(): Promise<OaCertificateOption[]> {
  return get<OaCertificateOption[]>(API_PATHS.oa.certificateOptions);
}

export function getAssetOptions(): Promise<OaAssetOption[]> {
  return get<OaAssetOption[]>(API_PATHS.oa.assetOptions);
}

export function getOaCertificateLoan(id: string): Promise<OaCertificateLoan> {
  return get<OaCertificateLoan>(API_PATHS.oa.certificateLoan(id));
}

export function getOaAssetLoan(id: string): Promise<OaAssetLoan> {
  return get<OaAssetLoan>(API_PATHS.oa.assetLoan(id));
}

export function saveOaCertificateLoan(input: SaveOaCertificateLoanInput): Promise<string> {
  return post<string>(API_PATHS.oa.saveCertificateLoan, { ...input });
}

export function saveOaAssetLoan(input: SaveOaAssetLoanInput): Promise<string> {
  return post<string>(API_PATHS.oa.saveAssetLoan, { ...input });
}

/** 借出 / 归还都是保管员动作；服务端按保管员身份与状态机强校验。 */
export function confirmOaLoanAction(
  type: 'certificate' | 'asset',
  action: 'borrow' | 'return',
  id: string,
  commandId: string,
  expectedRevision: number
): Promise<void> {
  const url =
    type === 'certificate'
      ? action === 'borrow'
        ? API_PATHS.oa.certificateBorrow(id)
        : API_PATHS.oa.certificateReturn(id)
      : action === 'borrow'
        ? API_PATHS.oa.assetBorrow(id)
        : API_PATHS.oa.assetReturn(id);
  return post<void>(url, { commandId, expectedRevision });
}

export function cancelOaCertificateLoan(id: string): Promise<void> {
  return post<void>(API_PATHS.oa.cancelCertificateLoan(id));
}

export function cancelOaAssetLoan(id: string): Promise<void> {
  return post<void>(API_PATHS.oa.cancelAssetLoan(id));
}

/** 证照 / 资产借用提交与其它行政申请一样带幂等 CommandId 与乐观版本。 */
export function submitOaLoanRequest(type: 'certificate' | 'asset', id: string, commandId: string, expectedRevision: number): Promise<string> {
  const url = type === 'certificate' ? API_PATHS.oa.submitCertificateLoan(id) : API_PATHS.oa.submitAssetLoan(id);
  return post<string>(url, { commandId, expectedRevision });
}

/* ===== OA 公告（员工端，服务端按广播目标范围过滤）===== */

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

export interface OaNoticeDetail extends OaNotice {
  content: string;
}

export function listOaNotices(pageIndex: number, pageSize: number): Promise<PageResult<OaNotice>> {
  return get<PageResult<OaNotice>>(API_PATHS.oa.notices, { pageIndex, pageSize });
}

export function getOaNotice(id: string): Promise<OaNoticeDetail> {
  return get<OaNoticeDetail>(API_PATHS.oa.notice(id));
}

/** 打开详情即标已读；幂等。 */
export function markOaNoticeRead(id: string): Promise<void> {
  return post<void>(API_PATHS.oa.noticeRead(id));
}

/** 对齐 Core OaMeetingStatuses（OaConstants.cs:17-22）。 */
export const OA_MEETING_STATUS = {
  scheduled: 0,
  canceled: 1,
  completed: 2,
} as const;

export const OA_MEETING_STATUS_TEXT: Record<number, string> = {
  [OA_MEETING_STATUS.scheduled]: '待召开',
  [OA_MEETING_STATUS.canceled]: '已取消',
  [OA_MEETING_STATUS.completed]: '已完成',
};

export function oaMeetingStatusChip(status: number): string {
  switch (status) {
    case OA_MEETING_STATUS.scheduled:
      return 'is-accent';
    case OA_MEETING_STATUS.completed:
      return 'is-on';
    default:
      return 'is-top';
  }
}

export interface OaMeeting {
  id: string;
  title: string;
  organizerUserId: string;
  organizerName?: string | null;
  roomId?: string | null;
  roomName?: string | null;
  roomLocation?: string | null;
  startAt: string;
  endAt: string;
  status: number;
  createdAt: string;
}

/** 成员只给 userId 与类型，姓名走 users store 批量解析；出席状态没有签到端点，本端不展示。 */
export interface OaMeetingMember {
  userId: string;
  userName?: string | null;
  memberType: string;
}

export interface OaMeetingDetail extends OaMeeting {
  description?: string | null;
  minutes?: string | null;
  members: OaMeetingMember[];
}

export function listOaMeetings(
  query: { startAt?: string; endAt?: string; status?: number },
  pageIndex: number,
  pageSize: number
): Promise<PageResult<OaMeeting>> {
  return get<PageResult<OaMeeting>>(API_PATHS.oa.meetings, { pageIndex, pageSize, ...query });
}

export function getOaMeeting(id: string): Promise<OaMeetingDetail> {
  return get<OaMeetingDetail>(API_PATHS.oa.meeting(id));
}

/** 取消与完成只对发起人的待召开会议开放；服务端条件更新，重复点击只生效一次。 */
export function cancelOaMeeting(id: string): Promise<void> {
  return post<void>(API_PATHS.oa.cancelMeeting(id));
}

export function completeOaMeeting(id: string): Promise<void> {
  return post<void>(API_PATHS.oa.completeMeeting(id));
}

/* ===== 会议发起：可选会议室 + 空闲查询 + 保存 ===== */

/** 对齐 Core SaveOaMeetingInput 的字段上限。 */
export const OA_MEETING_TITLE_MAX = 200;
export const OA_MEETING_DESCRIPTION_MAX = 2000;

export interface OaMeetingRoom {
  id: string;
  name: string;
  location: string;
  capacity: number;
  equipment?: string | null;
  description?: string | null;
}

export interface OaMeetingAvailabilityQuery {
  startAt: string;
  endAt: string;
  minCapacity?: number;
}

export interface SaveOaMeetingInput {
  id?: string;
  title: string;
  roomId?: string;
  startAt: string;
  endAt: string;
  description?: string;
  /** 服务端会自动把发起人写进成员并去重，这里只需传其他参会人。 */
  memberIds: string[];
}

/** 指定时段内未被占用的会议室；时段非法时服务端拒绝，调用方需先保证 endAt > startAt。 */
export function getAvailableMeetingRooms(query: OaMeetingAvailabilityQuery): Promise<OaMeetingRoom[]> {
  return get<OaMeetingRoom[]>(API_PATHS.oa.meetingRoomsAvailability, { ...query });
}

export function saveOaMeeting(input: SaveOaMeetingInput): Promise<string> {
  return post<string>(API_PATHS.oa.saveMeeting, { ...input });
}

/* ===== OA 公文传阅（员工端只看到自己作为接收人的传阅）===== */

/** 状态是 Core 直接存库的字符串，全员签收后由服务端条件更新为 CLOSED。 */
export const OA_CIRCULATION_STATUS = {
  open: 'OPEN',
  closed: 'CLOSED',
} as const;

export const OA_CIRCULATION_STATUS_TEXT: Record<string, string> = {
  [OA_CIRCULATION_STATUS.open]: '待签收',
  [OA_CIRCULATION_STATUS.closed]: '已关闭',
};

/** 方向属于公文而非传阅：Core 只接受 INCOMING / OUTGOING。 */
export const OA_DOCUMENT_DIRECTION_TEXT: Record<string, string> = {
  INCOMING: '收文',
  OUTGOING: '发文',
};

export function oaCirculationStatusChip(status: string): string {
  return status === OA_CIRCULATION_STATUS.open ? 'is-accent' : 'is-on';
}

/** 列表与详情返回同一个 DTO，正文与签收痕迹都在行内，没有第二套结构。 */
export interface OaCirculation {
  id: string;
  documentId: string;
  /** 传阅创建时冻结的版次，签收必须原样带回，服务端不符即拒。 */
  revisionId: string;
  title: string;
  documentNo?: string | null;
  direction: string;
  status: string;
  dueAt?: string | null;
  receivedAt?: string | null;
  /** 本端没有独立的已读接口：ReadAt 与 AcknowledgedAt 一起由签收写入，列表不单独展示已读。 */
  readAt?: string | null;
  acknowledgedAt?: string | null;
  comment?: string | null;
  content: string;
  versionNo: number;
  createdAt: string;
}

export function listOaCirculations(
  query: { status?: string },
  pageIndex: number,
  pageSize: number
): Promise<PageResult<OaCirculation>> {
  return get<PageResult<OaCirculation>>(API_PATHS.oa.circulations, { pageIndex, pageSize, ...query });
}

export function getOaCirculation(id: string): Promise<OaCirculation> {
  return get<OaCirculation>(API_PATHS.oa.circulation(id));
}

/** 对齐 Core AcknowledgeOaCirculationInput 的意见上限。 */
export const OA_CIRCULATION_COMMENT_MAX = 500;

export interface AcknowledgeOaCirculationInput {
  revisionId: string;
  commandId: string;
  comment?: string;
}

/** 签收幂等：服务端已签收或并发抢到时直接返回，不报错。 */
export function acknowledgeOaCirculation(id: string, input: AcknowledgeOaCirculationInput): Promise<void> {
  return post<void>(API_PATHS.oa.acknowledgeCirculation(id), { ...input });
}

/* ===== OA 知识文档（正文按版本追加，服务端只认 TEAM 可见范围）===== */

export const OA_KNOWLEDGE_VISIBILITY = {
  team: 'TEAM',
} as const;

export const OA_KNOWLEDGE_VISIBILITY_TEXT: Record<string, string> = {
  [OA_KNOWLEDGE_VISIBILITY.team]: '团队可见',
};

/** Core 目前只在创建时写 DRAFT，也没有发布/归档端点，取值不确定时原样显示。 */
export const OA_KNOWLEDGE_STATUS = {
  draft: 'DRAFT',
} as const;

export const OA_KNOWLEDGE_STATUS_TEXT: Record<string, string> = {
  [OA_KNOWLEDGE_STATUS.draft]: '草稿',
};

export function oaKnowledgeStatusChip(status: string): string {
  return status === OA_KNOWLEDGE_STATUS.draft ? 'is-accent' : 'is-on';
}

/** 对齐 Core CreateOaKnowledgeDocumentInput 与 CreateOaKnowledgeVersionInput 的字段上限。 */
export const OA_KNOWLEDGE_TITLE_MAX = 200;
export const OA_KNOWLEDGE_VERSION_NOTE_MAX = 500;

export interface OaKnowledgeVersion {
  id: string;
  documentId: string;
  versionNo: number;
  content: string;
  checksum: string;
  versionNote?: string | null;
  createdBy: string;
  createdAt: string;
}

export interface OaKnowledgeDocument {
  id: string;
  /** 项目文档要等项目成员校验，本端还没有项目上下文，创建时不带项目。 */
  projectId?: string | null;
  title: string;
  currentVersionId?: string | null;
  visibility: string;
  status: string;
  /** 追加版本的乐观并发版本，必须原样带回。 */
  revision: number;
  createdBy: string;
  createdAt: string;
  updatedBy?: string | null;
  updatedAt?: string | null;
  /** 列表不下发当前版正文，只有详情才带。 */
  currentVersion?: OaKnowledgeVersion | null;
}

export function listOaKnowledgeDocuments(
  query: { keyword?: string; status?: string },
  pageIndex: number,
  pageSize: number
): Promise<PageResult<OaKnowledgeDocument>> {
  return get<PageResult<OaKnowledgeDocument>>(API_PATHS.oa.knowledgeDocuments, { pageIndex, pageSize, ...query });
}

export function getOaKnowledgeDocument(id: string): Promise<OaKnowledgeDocument> {
  return get<OaKnowledgeDocument>(API_PATHS.oa.knowledgeDocument(id));
}

export function createOaKnowledgeDocument(input: { title: string }): Promise<string> {
  return post<string>(API_PATHS.oa.knowledgeDocuments, {
    title: input.title,
    visibility: OA_KNOWLEDGE_VISIBILITY.team
  });
}

export function listOaKnowledgeVersions(
  id: string,
  pageIndex: number,
  pageSize: number
): Promise<PageResult<OaKnowledgeVersion>> {
  return get<PageResult<OaKnowledgeVersion>>(API_PATHS.oa.knowledgeVersions(id), { pageIndex, pageSize });
}

/** 服务端按 expectedRevision 条件更新，撞车即拒，不静默覆盖别人的版本。 */
export function createOaKnowledgeVersion(
  id: string,
  input: { expectedRevision: number; content: string; versionNote?: string }
): Promise<OaKnowledgeVersion> {
  return post<OaKnowledgeVersion>(API_PATHS.oa.knowledgeVersions(id), { ...input });
}
